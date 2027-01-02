'use strict';
/*
 * Nexus Turnos · servidor
 *   /panel  responsable (PIN): cuadrante, bajas, cambios, horas, equipo y ajustes
 *   /       empleado (código personal): su horario, ofertas, cambios y ausencias
 * Datos en DATA_DIR: estado.json (escritura atómica) y vapid.json.
 */
process.env.TZ = process.env.TZ || 'Europe/Madrid';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const M = require('./lib/motor');
const H = require('./lib/horas');
const R = require('./lib/rotacion');
const crearCanales = require('./lib/avisos');
const { suscripcionValida } = crearCanales;

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FICHERO = path.join(DATA_DIR, 'estado.json');
const PUBLICO = path.join(__dirname, 'public');
const ADMIN_PIN = process.env.ADMIN_PIN ? String(process.env.ADMIN_PIN) : String(crypto.randomInt(1e7, 1e8));
if (!process.env.ADMIN_PIN) console.log(`ADMIN_PIN no definido. PIN del panel solo para esta ejecución: ${ADMIN_PIN}`);

const ahora = () => Date.now();
const hoy = () => H.fechaLocal(ahora());
const nuevoId = () => crypto.randomBytes(6).toString('hex');
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const nuevoCodigo = () => Array.from({ length: 10 }, () => ALFABETO[crypto.randomInt(ALFABETO.length)]).join('');

// ---------------------------------------------------------------- estado
const VACIO = { empresa: 'Mi empresa', reglas: {}, habilidades: [], tipos: [], puestos: [], cobertura: [], empleados: [], turnos: [], semanas: {}, ausencias: [], ofertas: [], cambios: [], avisos: [], muelles: 14, muellesCerrados: [], festivos: [], volumenes: {}, horarios: {}, rotacion: null, responsable: null };
let estado;
if (fs.existsSync(FICHERO)) estado = { ...structuredClone(VACIO), ...JSON.parse(fs.readFileSync(FICHERO, 'utf8')) }; // si está dañado, mejor no arrancar que perder datos
else estado = { ...structuredClone(VACIO), ...(process.env.DEMO ? require('./lib/demo')(nuevoCodigo) : {
...(process.env.PLANTILLA === 'vacia' ? {} : require('./plantillas/almacen-14-muelles.json')),
}) };
const canales = crearCanales(DATA_DIR);
let version = ahora();

function guardar() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FICHERO + '.tmp', JSON.stringify(estado), { mode: 0o600 });
  fs.renameSync(FICHERO + '.tmp', FICHERO);
}
const clientes = new Set();
function emitir() { version++; for (const res of clientes) res.write(`data: ${version}\n\n`); }
function confirmar() { guardar(); emitir(); }
setInterval(() => { for (const res of clientes) res.write(': ping\n\n'); }, 25000).unref();

const ctx = () => M.contexto(estado);
const reglas = () => ({ ...M.REGLAS, ...estado.reglas });
const emp = (id) => estado.empleados.find((e) => e.id === id);
const nombre = (id) => (emp(id) || { nombre: 'Persona eliminada' }).nombre;
const publicada = (t) => !!estado.semanas[M.lunesDe(t.fecha)];
const puesto = (id) => (estado.puestos.find((p) => p.id === id) || { nombre: 'Puesto eliminado' }).nombre;
const describe = (t) => `${M.etiqueta(t)}, ${puesto(t.puestoId)}`;
const terminado = (t) => H.instantes(t).fin <= ahora();
const empezado = (t) => H.instantes(t).ini <= ahora();

function limpiar() {
  const viejo = M.sumaDias(hoy(), -1461), corte = ahora() - 90 * 86400000;
  estado.turnos = estado.turnos.filter((t) => t.fecha >= viejo);
  estado.ausencias = estado.ausencias.filter((a) => a.hasta >= viejo);
  estado.ofertas = estado.ofertas.filter((o) => o.creada > corte);
  estado.cambios = estado.cambios.filter((c) => c.creado > corte);
  for (const s of Object.keys(estado.horarios)) if (s < viejo) delete estado.horarios[s];
  estado.avisos = estado.avisos.filter((a) => a.ts > corte);
}
/** Cierra ofertas y cambios cuyo turno ya pasó. */
function caducar() {
  let n = 0;
  for (const o of estado.ofertas) if (['abierta', 'aceptada', 'sincandidatos'].includes(o.estado)) {
    const t = estado.turnos.find((x) => x.id === o.turnoId);
    if (!t || terminado(t)) { o.estado = 'caducada'; n++; }
  }
  for (const c of estado.cambios) if (['companero', 'responsable'].includes(c.estado)) {
    const ts = [c.turnoId, c.porTurnoId].filter(Boolean).map((id) => estado.turnos.find((x) => x.id === id));
    if (ts.some((t) => !t || empezado(t))) { c.estado = 'caducado'; n++; }
  }
  if (n) confirmar();
}
limpiar(); guardar();
setInterval(caducar, 60000).unref();
setInterval(() => { limpiar(); guardar(); }, 86400000).unref();

// ---------------------------------------------------------------- errores y avisos
class Fallo extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }
const exigir = (cond, msg, status = 400, extra) => { if (!cond) throw new Fallo(status, msg, extra); };

const porEnviar = [];
function avisar(empId, titulo, texto, url = '/') {
  const e = emp(empId);
  if (!e || e.activo === false) return;
  const a = { id: nuevoId(), empleadoId: empId, titulo, texto, url, ts: ahora(), leido: false, canales: {} };
  estado.avisos.push(a);
  porEnviar.push([e, a]);
}
/** Al responsable, solo por email y WhatsApp y si los ha activado. En el panel ya ve todo lo pendiente. */
function avisarResponsable(titulo, texto) {
  const r = estado.responsable;
  if (!r || !(r.canales.email || r.canales.whatsapp)) return;
  const a = { id: nuevoId(), empleadoId: 'responsable', titulo, texto, url: '/panel', ts: ahora(), leido: true, canales: {} };
  estado.avisos.push(a); porEnviar.push([r, a]);
}
/** Envío externo, siempre después de guardar: si un canal falla, el aviso sigue visible en la app. */
function enviarAvisos() {
  for (const [e, a] of porEnviar.splice(0))
    canales.enviar(e, a, estado.empresa).then((r) => { a.canales = r; confirmar(); }).catch((err) => console.warn('aviso:', err.message));
}

// ---------------------------------------------------------------- ofertas (huecos y bajas)
const VIVAS = ['abierta', 'aceptada', 'sincandidatos'];
const ofertaDe = (turnoId) => estado.ofertas.find((o) => o.turnoId === turnoId && VIVAS.includes(o.estado));
function ampliarOferta(o) {
  const t = estado.turnos.find((x) => x.id === o.turnoId);
  const { aptos, descartados } = M.candidatos(ctx(), t, [...o.excluidos, ...o.candidatos.map((c) => c.empleadoId)]);
  const nuevos = aptos.slice(0, reglas().candidatosOferta);
  for (const c of nuevos) {
    o.candidatos.push({ empleadoId: c.empleadoId, puntos: c.puntos, motivos: c.motivos, estado: 'enviada' });
    avisar(c.empleadoId, 'Turno disponible', `¿Puedes cubrir ${describe(t)}? Se lo queda quien acepte primero.`, '/#avisos');
  }
  o.estado = o.candidatos.some((c) => c.estado === 'enviada') ? 'abierta' : 'sincandidatos';
  o.detalle = o.estado === 'sincandidatos' ? M.resumenDescartes(descartados) : '';
}
function crearOferta(t, motivo, excluidos = []) {
  exigir(publicada(t), 'Publica la semana antes de ofrecer turnos', 409);
  exigir(!t.empleadoId, 'Ese turno ya está cubierto', 409);
  exigir(!terminado(t), 'Ese turno ya ha terminado', 409);
  exigir(!ofertaDe(t.id), 'Ese turno ya tiene una oferta en marcha', 409);
  const o = { id: nuevoId(), turnoId: t.id, motivo, creada: ahora(), estado: 'abierta', excluidos, candidatos: [], aceptadaPor: null };
  estado.ofertas.push(o); ampliarOferta(o);
  return o;
}
function cerrarOferta(turnoId, est = 'cancelada') {
  const o = ofertaDe(turnoId);
  if (!o) return;
  o.estado = est;
  for (const c of o.candidatos) if (c.estado === 'enviada') c.estado = 'cerrada';
}
const anularCambios = (turnoId) => { for (const c of estado.cambios) if (['companero', 'responsable'].includes(c.estado) && (c.turnoId === turnoId || c.porTurnoId === turnoId)) c.estado = 'anulado'; };

/** Al hacerse efectiva una ausencia, deja sin asignar los turnos afectados. No busca sustituto: eso lo decide el responsable. */
function aplicarAusencia(a) {
  let libres = 0;
  for (const t of estado.turnos) {
    if (t.empleadoId !== a.empleadoId || t.fecha < a.desde || t.fecha > a.hasta || terminado(t)) continue;
    cerrarOferta(t.id); anularCambios(t.id);
    t.empleadoId = null; libres++;
  }
  // También deja de ser candidata a turnos de esos días
  for (const o of estado.ofertas) if (o.estado === 'abierta') {
    const t = estado.turnos.find((x) => x.id === o.turnoId);
    const c = o.candidatos.find((x) => x.empleadoId === a.empleadoId && x.estado === 'enviada');
    if (c && t.fecha >= a.desde && t.fecha <= a.hasta) { c.estado = 'cerrada'; if (!o.candidatos.some((x) => x.estado === 'enviada')) ampliarOferta(o); }
  }
  return libres;
}

// ---------------------------------------------------------------- asignación
/** Asigna un turno. En una semana publicada no se admite nada que incumpla las reglas. */
function asignar(t, empId) {
  if (t.empleadoId === empId) return;
  const e = empId && emp(empId), pub = publicada(t), antes = t.empleadoId;
  exigir(!empId || (e && e.activo !== false), 'No existe esa persona', 404);
  if (e && pub) {
    const b = M.bloqueos(M.alAsignar(ctx(), e, [t]));
    exigir(!b.length, b.length ? `No se puede asignar a ${e.nombre}: ${b[0].texto}` : '', 409);
  }
  cerrarOferta(t.id); anularCambios(t.id);
  t.empleadoId = empId || null;
  if (pub && !terminado(t)) {
    if (antes) avisar(antes, 'Cambio en tu cuadrante', `Ya no tienes el turno del ${describe(t)}.`);
    if (e) avisar(e.id, 'Cambio en tu cuadrante', `Tienes un turno nuevo: ${describe(t)}.`);
  }
}

function comprobarCambio(c) {
  const t = estado.turnos.find((x) => x.id === c.turnoId), p = c.porTurnoId && estado.turnos.find((x) => x.id === c.porTurnoId);
  const a = emp(c.deId), b = emp(c.conId);
  if (!t || !a || !b || a.activo === false || b.activo === false || (c.porTurnoId && !p)) return 'El turno o la persona ya no existe';
  if (t.empleadoId !== a.id || (p && p.empleadoId !== b.id)) return 'El turno ya no es de la misma persona';
  if (!publicada(t) || (p && !publicada(p))) return 'El turno no está publicado';
  if (empezado(t) || (p && empezado(p))) return 'El turno ya ha empezado';
  const x = ctx();
  const vb = M.bloqueos(M.alAsignar(x, b, [t], p ? [p] : []));
  if (vb.length) return `${b.nombre}: ${vb[0].texto}`;
  if (p) { const va = M.bloqueos(M.alAsignar(x, a, [p], [t])); if (va.length) return `${a.nombre}: ${va[0].texto}`; }
  return null;
}

// ---------------------------------------------------------------- validación de entradas
const texto = (s, max = 80) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const numero = (v, min, max, campo) => { const n = Number(v); exigir(Number.isFinite(n) && n >= min && n <= max, `${campo}: debe estar entre ${min} y ${max}`); return n; };
const fecha = (s) => { exigir(typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) && !Number.isNaN(M.numDia(s)) && M.fechaDe(M.numDia(s)) === s, 'Fecha no válida'); return s; };
const lunes = (s) => M.lunesDe(fecha(s));
const hora = (s) => { exigir(/^([01]\d|2[0-3]):[0-5]\d$/.test(s), 'Hora no válida (use HH:MM)'); return s; };
const mes = (s) => { exigir(/^20\d\d-(0[1-9]|1[0-2])$/.test(s || ''), 'Mes no válido'); return s; };
const buscar = (lista, id, que) => { const x = lista.find((y) => y.id === id); exigir(x, `No existe ${que}`, 404); return x; };

function contacto(b) {
  const email = texto(b.email, 120), telefono = texto(b.telefono, 20);
  exigir(!email || /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email), 'El email no es válido');
  exigir(!telefono || (/^\+?[\d ]{9,18}$/.test(telefono) && telefono.replace(/\D/g, '').length >= 9), 'El teléfono no es válido');
  return { email, telefono };
}
/** Contacto y canales que elige la propia persona. Devuelve los canales que acaba de activar. */
function elegirCanales(e, b) {
  const c = contacto(b), previos = e.canales, quiere = { email: !!b.porEmail, whatsapp: !!b.porWhatsapp };
  exigir(!quiere.email || c.email, 'Escribe tu correo para recibir los avisos por email'); exigir(!quiere.whatsapp || c.telefono, 'Escribe tu móvil para recibir los avisos por WhatsApp');
  for (const k of ['email', 'whatsapp']) exigir(!quiere[k] || previos[k] || canales.disponibles[k], 'Ese medio todavía no está configurado en el servidor', 409);
  const nuevos = (quiere.email && (!previos.email || c.email !== e.email)) || (quiere.whatsapp && (!previos.whatsapp || c.telefono !== e.telefono));
  Object.assign(e, c, { canales: { ...quiere, desde: ahora() } });
  return nuevos;
}
function datosEmpleado(b, previo = {}) {
  const e = { ...previo };
  e.nombre = texto(b.nombre); exigir(e.nombre, 'Escribe el nombre');
  e.numero = texto(b.numero, 20);
  Object.assign(e, contacto(b));
  e.horasSemana = numero(b.horasSemana, 1, reglas().jornadaCompleta, 'Horas de contrato');
  e.complementarias = numero(b.complementarias || 0, 0, 30, 'Horas complementarias');
  e.costeHora = numero(b.costeHora || 0, 0, 500, 'Coste por hora');
  e.habilidades = (Array.isArray(b.habilidades) ? b.habilidades : []).filter((h) => estado.habilidades.includes(h));
  e.menor = !!b.menor; e.nocheVoluntaria = !!b.nocheVoluntaria;
  e.puestoHabitual = estado.puestos.some((p) => p.id === b.puestoHabitual) ? b.puestoHabitual : null;
  e.tipoHabitual = estado.tipos.some((t) => t.id === b.tipoHabitual) ? b.tipoHabitual : null;
  e.fijo = !!b.fijo; exigir(!e.fijo || e.puestoHabitual, 'Para dejar a alguien fuera de la rotación, elige su puesto habitual');
  e.noDisponible = {};
  for (let d = 0; d < 7; d++) { const v = b.noDisponible && b.noDisponible[d]; if (Array.isArray(v)) { const ok = v.filter((x) => estado.tipos.some((t) => t.id === x)); if (ok.length) e.noDisponible[d] = ok; } }
  return e;
}
/** Los días de la ausencia nueva dejan de contar en la anterior, que conserva los de antes y los de después. */
function recortar(x, a) {
  const antes = x.desde < a.desde, despues = x.hasta > a.hasta;
  if (antes && despues) estado.ausencias.push({ ...x, id: nuevoId(), desde: M.sumaDias(a.hasta, 1) });
  if (antes) x.hasta = M.sumaDias(a.desde, -1);
  else if (despues) x.desde = M.sumaDias(a.hasta, 1);
  else x.estado = 'anulada';
}
/** Con `prevalece`, si coincide en algún día con otra ausencia de la misma persona manda la nueva (p. ej. una baja en vacaciones). */
function nuevaAusencia(empId, b, est, prevalece = false) {
  exigir(emp(empId), 'No existe esa persona', 404);
  exigir(['vacaciones', 'baja', 'permiso', 'falta', 'libre'].includes(b.tipo), 'Tipo de ausencia no válido');
  const a = { id: nuevoId(), empleadoId: empId, tipo: b.tipo, desde: fecha(b.desde), hasta: fecha(b.hasta), nota: texto(b.nota, 200), estado: est, creada: ahora() };
  exigir(a.desde <= a.hasta, 'La fecha final es anterior a la inicial');
  exigir(M.numDia(a.hasta) - M.numDia(a.desde) <= 550, 'El periodo es demasiado largo');
  const pisa = estado.ausencias.filter((x) => x.empleadoId === empId && ['pendiente', 'aprobada'].includes(x.estado) && x.desde <= a.hasta && a.desde <= x.hasta);
  exigir(prevalece || !pisa.length, 'Ya hay una ausencia en esas fechas', 409);
  for (const x of pisa) recortar(x, a);
  estado.ausencias.push(a);
  return a;
}
const diasVacaciones = (empId, anio) => estado.ausencias.filter((a) => a.empleadoId === empId && a.tipo === 'vacaciones' && a.estado === 'aprobada')
  .reduce((n, a) => n + Math.max(0, M.numDia(a.hasta < `${anio}-12-31` ? a.hasta : `${anio}-12-31`) - M.numDia(a.desde > `${anio}-01-01` ? a.desde : `${anio}-01-01`) + 1), 0);

// ---------------------------------------------------------------- rotación semanal
/** Punto de partida: lo que hizo cada persona en la última semana publicada; si no hay, su puesto habitual. */
function activarRotacion(sem) {
  const base = Object.keys(estado.semanas).sort().pop() || sem;
  estado.rotacion = R.crear(estado, M.numDia(base), (e) => {
    const n = {};
    for (const t of estado.turnos) if (t.empleadoId === e.id && t.tipoId && M.lunesDe(t.fecha) === base) { const k = `${t.puestoId}|${t.tipoId}|0`; n[k] = (n[k] || 0) + 1; }
    const hechos = Object.keys(n).sort((a, b) => n[b] - n[a]);
    return e.puestoHabitual && e.tipoHabitual ? [...hechos, `${e.puestoHabitual}|${e.tipoHabitual}|0`] : hechos;
  });
}
/** Si cambian el equipo o los puestos, se rehace el anillo sin mover de su plaza (en la última semana publicada, o en la actual) a nadie que pueda conservarla. */
function rehacerRotacion() {
  if (!estado.rotacion) return;
  const l = M.numDia([M.lunesDe(hoy()), ...Object.keys(estado.semanas)].sort().pop()), antes = R.plazas(estado.rotacion, l);
  const n = R.crear(estado, l, (e) => (antes.has(e.id) ? [antes.get(e.id)] : []));
  if (R.forma(n) !== R.forma(estado.rotacion)) { estado.rotacion = n; rehacerBorradores(); }
}
/** Personas que esa semana trabajan (desde mañana) en una plaza distinta de la que les da la rotación. */
function fueraDeRotacion(c, sem) {
  if (!estado.rotacion) return 0;
  const l = M.numDia(sem), fuera = new Set();
  for (const e of c.empleados) {
    const [p, k] = M.plazaDe(c, e, l); if (!p) continue;
    for (const t of c.porEmpleado.get(e.id)) if (t.fecha > hoy() && M.lunesDe(t.fecha) === sem && !c.festivos.has(t.fecha) && (t.puestoId !== p || t.tipoId !== k)) fuera.add(e.id);
  }
  return fuera.size;
}
function rehacerSemana(sem, maxMs) {
  const enSemana = (t) => M.lunesDe(t.fecha) === sem, manana = M.sumaDias(hoy(), 1);
  const fijos = estado.turnos.filter((t) => enSemana(t) && (t.fecha < manana || estado.festivos.includes(t.fecha))), quedan = new Set(fijos.map((t) => t.id));
  for (const t of estado.turnos) if (enSemana(t) && !quedan.has(t.id)) { cerrarOferta(t.id); anularCambios(t.id); }
  estado.turnos = estado.turnos.filter((t) => !enSemana(t) || quedan.has(t.id));
  delete estado.semanas[sem];
  const nuevos = M.generar(ctx(), sem, fijos, { desde: manana, maxMs });
  estado.turnos = estado.turnos.concat(nuevos.filter((t) => !quedan.has(t.id)).map((t) => ({ ...t, id: nuevoId(), origen: 'auto' })));
}
/** Los borradores de semanas futuras que nadie ha tocado a mano siguen siempre la rotación. */
function rehacerBorradores() {
  if (!estado.rotacion) return;
  const semanas = new Map();
  for (const t of estado.turnos) { const s = M.lunesDe(t.fecha); if (s > hoy() && !estado.semanas[s]) semanas.set(s, semanas.get(s) !== false && t.origen === 'auto'); }
  for (const [s, auto] of [...semanas].sort().slice(0, 12)) if (auto && fueraDeRotacion(ctx(), s)) rehacerSemana(s, 1000);
}
function vistaRotacion(sem) {
  if (!estado.rotacion) return null;
  const semanas = [0, 1, 2, 3].map((i) => M.sumaDias(sem, i * 7)), ps = semanas.map((s) => R.plazas(estado.rotacion, M.numDia(s)));
  return { semanas, horas: semanas.map((s) => estado.horarios[s] || {}), anillo: R.anilloDe(estado.rotacion, M.numDia(sem)), filas: [...ps[0].keys()].map((id) => ({ empleadoId: id, fijo: !(id in estado.rotacion.quien), plazas: ps.map((p) => p.get(id)) })) };
}

function guardarAjustes(b) {
  const lista = (v, max) => { exigir(Array.isArray(v) && v.length <= max, 'Datos no válidos'); return v; };
  if (b.empresa !== undefined) estado.empresa = texto(b.empresa, 60) || estado.empresa;
  if (b.muelles !== undefined) estado.muelles = Math.round(numero(b.muelles, 0, 200, 'Número de muelles'));
  if (b.muellesCerrados) estado.muellesCerrados = [...new Set(lista(b.muellesCerrados, 200).map((m) => Math.round(numero(m, 1, estado.muelles, 'Muelle deshabilitado'))))].sort((x, y) => x - y);
  if (b.festivos) estado.festivos = [...new Set(lista(b.festivos, 400).map(fecha))].sort();
  if (b.habilidades) {
    estado.habilidades = [...new Set(lista(b.habilidades, 60).map((h) => texto(h, 40)).filter(Boolean))];
    for (const x of [...estado.empleados, ...estado.puestos]) x.habilidades = x.habilidades.filter((h) => estado.habilidades.includes(h));
  }
  if (b.tipos) {
    const n = lista(b.tipos, 20).map((t) => ({ id: texto(t.id, 12) || nuevoId(), nombre: texto(t.nombre, 30), inicio: hora(t.inicio), fin: hora(t.fin), pausa: numero(t.pausa || 0, 0, 240, 'Pausa'), color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#5b6b75' }));
    exigir(n.every((t) => t.nombre), 'Cada turno necesita un nombre');
    exigir(new Set(n.map((t) => t.id)).size === n.length, 'Turnos repetidos');
    estado.tipos = n;
  }
  if (b.puestos) {
    const n = lista(b.puestos, 60).map((p) => ({ id: texto(p.id, 12) || nuevoId(), nombre: texto(p.nombre, 40), refuerzo: !!p.refuerzo, muelles: [...new Set((Array.isArray(p.muelles) ? p.muelles : []).map((m) => Math.round(numero(m, 1, estado.muelles, 'Muelle'))))].sort((x, y) => x - y), habilidades: (p.habilidades || []).filter((h) => estado.habilidades.includes(h)) }));
    exigir(n.every((p) => p.nombre), 'Cada puesto necesita un nombre');
    exigir(new Set(n.map((p) => p.id)).size === n.length, 'Puestos repetidos');
    estado.puestos = n;
  }
  for (const p of estado.puestos) { const c = (p.muelles || []).find((m) => estado.muellesCerrados.includes(m)); exigir(!c, `El muelle ${c} está deshabilitado: quítalo del puesto ${p.nombre}`); }
  if (b.cobertura) estado.cobertura = lista(b.cobertura, 600).map((c) => ({ puestoId: String(c.puestoId), tipoId: String(c.tipoId), minimo: Array.from({ length: 7 }, (_, d) => Math.round(numero((c.minimo || [])[d] || 0, 0, 50, 'Cobertura'))) }));
  estado.cobertura = estado.cobertura.filter((c) => estado.puestos.some((p) => p.id === c.puestoId) && estado.tipos.some((t) => t.id === c.tipoId));
  if (b.reglas) {
    // Los límites impiden configurar menos protección que el mínimo legal
    const L = { jornadaCompleta: [1, 40], maxSemana: [1, 60], maxDia: [1, 12], descansoJornadas: [12, 24], descansoSemanal: [36, 96], maxExtraAnual: [0, 80], horasAnuales: [1, 1826], semanasNoche: [1, 2], pausaMin: [15, 120], recargoExtra: [1, 5], vacaciones: [30, 60], candidatosOferta: [1, 20] };
    const n = { ...estado.reglas };
    for (const [k, [a, z]] of Object.entries(L)) if (b.reglas[k] !== undefined) n[k] = numero(b.reglas[k], a, z, k);
    if (b.reglas.pausaPagada !== undefined) n.pausaPagada = !!b.reglas.pausaPagada;
    estado.reglas = n;
  }
}

// ---------------------------------------------------------------- vistas
const sinSecretos = ({ push, ...e }) => ({ ...e, pushActivo: !!push });
function vistaPanel(sem) {
  const c = ctx(), l = M.numDia(sem), dentro = (t, a, b) => M.numDia(t.fecha) >= a && M.numDia(t.fecha) <= b;
  const anio = sem.slice(0, 4);
  return {
    version, hoy: hoy(), ahora: ahora(), semana: sem, publicada: estado.semanas[sem] || null, empresa: estado.empresa, reglas: reglas(),
    muelles: estado.muelles, muellesCerrados: estado.muellesCerrados, festivos: estado.festivos, volumen: estado.volumenes[sem] ?? null, horario: estado.horarios[sem] || {}, rotacion: vistaRotacion(sem), fueraDeRotacion: fueraDeRotacion(c, sem),
    habilidades: estado.habilidades, tipos: estado.tipos.map((t) => ({ ...t, entradas: M.entradasDe(t) })), puestos: estado.puestos, cobertura: estado.cobertura,
    empleados: estado.empleados.map((e) => ({ ...sinSecretos(e), vacaciones: diasVacaciones(e.id, anio) })),
    turnos: estado.turnos.filter((t) => dentro(t, l - 1, l + 7)),
    ausencias: estado.ausencias.filter((a) => a.hasta >= M.sumaDias(hoy() < sem ? hoy() : sem, -30)),
    conflictos: M.conflictos(c, sem, { desde: hoy() }), resumen: M.resumen(c, sem),
    ofertas: estado.ofertas.filter((o) => VIVAS.includes(o.estado) || o.creada > ahora() - 7 * 86400000).map((o) => ({ ...o, turno: estado.turnos.find((t) => t.id === o.turnoId) || null })).reverse(),
    cambios: estado.cambios.filter((x) => ['companero', 'responsable'].includes(x.estado) || x.creado > ahora() - 14 * 86400000)
      .map((x) => ({ ...x, turno: estado.turnos.find((t) => t.id === x.turnoId) || null, porTurno: estado.turnos.find((t) => t.id === x.porTurnoId) || null, problema: x.estado === 'responsable' ? comprobarCambio(x) : null })).reverse(),
    canales: canales.disponibles, cuentas: canales.cuentas, responsable: estado.responsable,
    envios: estado.avisos.slice(-40).reverse().map(({ empleadoId, titulo, ts, leido, canales: k }) => ({ empleadoId, titulo, ts, leido, canales: k })),
  };
}
function vistaEmpleado(e) {
  const r = reglas(), desde = M.sumaDias(hoy(), -8), hasta = M.sumaDias(hoy(), 42);
  const visibles = estado.turnos.filter((t) => t.fecha >= desde && t.fecha <= hasta && publicada(t));
  // De los compañeros solo se ve nombre, puesto y horario; nunca el motivo de una ausencia.
  const limpio = (t) => ({ id: t.id, fecha: t.fecha, inicio: t.inicio, fin: t.fin, pausa: t.pausa, puesto: puesto(t.puestoId), tipoId: t.tipoId });
  return {
    version, hoy: hoy(), ahora: ahora(), empresa: estado.empresa, clavePush: canales.clavePublica, canalesServidor: canales.disponibles,
    yo: { id: e.id, nombre: e.nombre, email: e.email, telefono: e.telefono, horasSemana: e.horasSemana, canales: e.canales, pushActivo: !!e.push, vacaciones: diasVacaciones(e.id, hoy().slice(0, 4)), vacacionesTotal: r.vacaciones },
    festivos: estado.festivos, tipos: estado.tipos.map(({ id, nombre: n, color }) => ({ id, nombre: n, color })),
    camiones: [0, 7].map((n) => M.sumaDias(M.lunesDe(hoy()), n)).map((l) => ({ semana: l, cantidad: estado.volumenes[l] ?? null })),
    semanas: Object.keys(estado.semanas).filter((x) => x >= M.sumaDias(desde, -6) && x <= hasta),
    turnos: visibles.filter((t) => t.empleadoId === e.id).map(limpio).sort((a, b) => (a.fecha + a.inicio < b.fecha + b.inicio ? -1 : 1)),
    equipo: visibles.filter((t) => t.empleadoId && t.empleadoId !== e.id).map((t) => ({ ...limpio(t), nombre: nombre(t.empleadoId) })),
    ofertas: estado.ofertas.filter((o) => VIVAS.includes(o.estado)).flatMap((o) => {
      const c = o.candidatos.find((x) => x.empleadoId === e.id), t = estado.turnos.find((x) => x.id === o.turnoId);
      return c && t && ['enviada', 'aceptada'].includes(c.estado) ? [{ id: o.id, estado: c.estado, turno: limpio(t), motivos: c.motivos }] : [];
    }),
    cambios: estado.cambios.filter((c) => (c.deId === e.id || c.conId === e.id) && c.creado > ahora() - 30 * 86400000).map((c) => {
      const t = estado.turnos.find((x) => x.id === c.turnoId), p = estado.turnos.find((x) => x.id === c.porTurnoId);
      return { id: c.id, estado: c.estado, mio: c.deId === e.id, de: nombre(c.deId), con: nombre(c.conId), turno: t && limpio(t), porTurno: p ? limpio(p) : null, motivo: c.motivo || '' };
    }).reverse(),
    ausencias: estado.ausencias.filter((a) => a.empleadoId === e.id && a.hasta >= M.sumaDias(hoy(), -90)).map(({ id, tipo, desde: d, hasta: h, estado: x }) => ({ id, tipo, desde: d, hasta: h, estado: x })).reverse(),
    avisos: estado.avisos.filter((a) => a.empleadoId === e.id).slice(-30).reverse().map(({ id, titulo, texto: x, ts, leido }) => ({ id, titulo, texto: x, ts, leido })),
  };
}

// ---------------------------------------------------------------- acciones del responsable
function aplicarSolucion(sem, s) {
  let t = s.turnoId && buscar(estado.turnos, s.turnoId, 'el turno');
  if (!t && s.hueco) { t = { ...s.hueco, id: nuevoId(), empleadoId: null, origen: 'auto' }; delete t.virtual; estado.turnos.push(t); }
  exigir(t, 'No hay turno que corregir');
  asignar(t, s.accion === 'liberar' ? null : s.empleadoId);
  if (s.accion === 'liberar' && publicada(t) && !terminado(t)) crearOferta(t, 'Turno liberado por un conflicto');
}
const panel = {
  'GET estado': (q) => vistaPanel(q.get('semana') ? lunes(q.get('semana')) : M.lunesDe(hoy())),
  'POST generar': (_, b) => {
    const sem = lunes(b.semana);
    exigir(M.sumaDias(sem, 6) >= hoy(), 'Esa semana ya ha pasado', 409);
    exigir(!estado.semanas[sem], 'La semana ya está publicada: usa «Resolver todo» para cubrir los huecos', 409);
    exigir(estado.empleados.some((e) => e.activo !== false), 'Añade primero a tu equipo', 409);
    exigir(estado.cobertura.some((c) => c.minimo.some(Boolean)), 'Indica en Ajustes cuántas personas necesitas en cada turno', 409);
    const enSemana = (t) => M.lunesDe(t.fecha) === sem;
    // Lo que el responsable ha tocado a mano y los días ya pasados no se cambian
    const fijos = estado.turnos.filter((t) => enSemana(t) && (t.origen === 'manual' || t.fecha < hoy()));
    const idsFijos = new Set(fijos.map((t) => t.id)), n = estado.intentos = (estado.intentos || 0) + 1;
    const nuevos = M.generar(ctx(), sem, fijos, { desde: hoy(), semilla: b.otra ? n : 7 });
    const asignados = new Map(nuevos.filter((t) => idsFijos.has(t.id)).map((t) => [t.id, t.empleadoId]));
    for (const t of fijos) if (asignados.has(t.id)) t.empleadoId = asignados.get(t.id);
    estado.turnos = estado.turnos.filter((t) => !enSemana(t) || idsFijos.has(t.id))
      .concat(nuevos.filter((t) => !idsFijos.has(t.id)).map((t) => ({ ...t, id: nuevoId(), origen: 'auto' })));
  },
  // Aplica la rotación a una semana ya hecha. Si estaba publicada, vuelve a borrador: el equipo la verá al publicarla de nuevo.
  'POST rehacer': (_, b) => {
    const sem = lunes(b.semana); exigir(estado.rotacion, 'Activa antes la rotación en Equipo', 409);
    exigir(M.sumaDias(sem, 6) > hoy(), 'Esa semana ya ha pasado', 409);
    rehacerSemana(sem);
  },
  'POST vaciar': (_, b) => {
    const sem = lunes(b.semana); exigir(!estado.semanas[sem], 'La semana ya está publicada', 409);
    estado.turnos = estado.turnos.filter((t) => M.lunesDe(t.fecha) !== sem || t.fecha < hoy());
  },
  'POST publicar': (_, b) => {
    const sem = lunes(b.semana); exigir(!estado.semanas[sem], 'La semana ya está publicada', 409);
    const suyos = estado.turnos.filter((t) => M.lunesDe(t.fecha) === sem); exigir(suyos.length, 'La semana está vacía', 409);
    const cs = M.conflictos(ctx(), sem, { desde: hoy(), soluciones: false }), malos = cs.filter((c) => c.nivel === 'bloqueo'), huecos = cs.filter((c) => c.nivel === 'hueco');
    exigir(!malos.length, `Hay ${malos.length} ${malos.length === 1 ? 'conflicto' : 'conflictos'} por resolver antes de publicar`, 409);
    exigir(!huecos.length || b.conHuecos, `Quedan ${huecos.length} turnos sin cubrir`, 409, { huecos: huecos.length });
    for (const c of huecos) if (c.hueco) { const t = { ...c.hueco, id: nuevoId(), origen: 'auto', empleadoId: null }; delete t.virtual; estado.turnos.push(t); suyos.push(t); }
    estado.semanas[sem] = ahora();
    for (const e of estado.empleados) {
      const ts = suyos.filter((t) => t.empleadoId === e.id && !terminado(t)).sort((a, z) => (a.fecha < z.fecha ? -1 : 1));
      if (ts.length) avisar(e.id, `Cuadrante de la semana del ${Number(sem.slice(8))}/${sem.slice(5, 7)}`, ts.map(describe).join('; ') + '.');
    }
  },
  'POST resolver': (_, b) => {
    const sem = lunes(b.semana), lista = () => M.conflictos(ctx(), sem, { desde: hoy() });
    const dar = (c) => aplicarSolucion(sem, { ...c.solucion, hueco: c.hueco });
    if (!b.todo) { const c = lista().find((x) => x.id === b.id); exigir(c && c.solucion, 'Ese conflicto ya no existe o no tiene solución automática', 409); dar(c); return; }
    let n = 0; const vistos = new Set();
    for (; n < 200; n++) {
      const c = lista().find((x) => x.nivel !== 'aviso' && !x.festivo && x.solucion && !vistos.has(x.nivel + x.texto));
      if (!c) break;
      vistos.add(c.nivel + c.texto);
      try { dar(c); } catch (err) { if (!(err instanceof Fallo)) throw err; } // si no se puede, se deja como está
    }
    return { resueltos: n };
  },
  'POST turnos': (_, b) => {
    let t = b.id && buscar(estado.turnos, b.id, 'el turno');
    if (b.borrar) {
      exigir(t, 'No existe ese turno', 404);
      if (publicada(t)) asignar(t, null);
      cerrarOferta(t.id); estado.turnos = estado.turnos.filter((x) => x !== t); return;
    }
    const n = { fecha: fecha(b.fecha), inicio: hora(b.inicio), fin: hora(b.fin), pausa: numero(b.pausa || 0, 0, 240, 'Pausa'), puestoId: buscar(estado.puestos, b.puestoId, 'el puesto').id };
    const tipo = estado.tipos.find((x) => x.id === b.tipoId) || estado.tipos.find((x) => x.inicio === n.inicio && x.fin === n.fin);
    n.tipoId = tipo ? tipo.id : null;
    if (!t) { t = { id: nuevoId(), ...n, empleadoId: null, origen: 'manual' }; exigir(!terminado(t), 'Ese turno ya ha terminado', 409); estado.turnos.push(t); asignar(t, b.empleadoId || null); return; }
    const distinto = ['fecha', 'inicio', 'fin', 'pausa', 'puestoId'].some((k) => t[k] !== n[k]), dest = b.empleadoId || null;
    t.origen = 'manual';
    if (distinto) {
      const quien = t.empleadoId; const previo = describe(t);
      if (publicada(t) || estado.semanas[M.lunesDe(n.fecha)]) {
        const e = dest && emp(dest), v = e ? M.bloqueos(M.alAsignar(ctx(), e, [{ ...t, ...n }])) : [];
        exigir(!v.length, v.length ? `No se puede: ${v[0].texto}` : '', 409);
      }
      cerrarOferta(t.id); anularCambios(t.id); Object.assign(t, n);
      if (quien === dest && quien && publicada(t)) avisar(quien, 'Cambio en tu cuadrante', `Tu turno del ${previo} pasa a ser ${describe(t)}.`);
    }
    asignar(t, dest);
  },
  'GET candidatos': (q) => {
    const id = q.get('turno'), t = id ? buscar(estado.turnos, id, 'el turno') : { id: 'nuevo', fecha: fecha(q.get('fecha')), inicio: hora(q.get('inicio')), fin: hora(q.get('fin')), pausa: Number(q.get('pausa')) || 0, puestoId: q.get('puesto'), tipoId: null, empleadoId: null };
    return M.candidatos(ctx(), t);
  },
  'POST ofertas': (_, b) => { crearOferta(buscar(estado.turnos, b.turnoId, 'el turno'), 'Turno sin cubrir'); },
  'POST ofertas/:id': (_, b, id) => {
    const o = buscar(estado.ofertas, id, 'la oferta'), t = estado.turnos.find((x) => x.id === o.turnoId), quien = o.aceptadaPor;
    exigir(VIVAS.includes(o.estado), 'Esa oferta ya está cerrada', 409);
    if (b.accion === 'cancelar') {
      cerrarOferta(o.turnoId);
      if (quien) { t.empleadoId = null; avisar(quien, 'Oferta cancelada', `Al final no hace falta cubrir ${describe(t)}.`); }
      return;
    }
    exigir(o.estado === 'aceptada', 'Todavía no la ha aceptado nadie', 409);
    const c = o.candidatos.find((x) => x.empleadoId === quien);
    if (b.accion === 'aprobar') {
      const v = M.bloqueos(M.alAsignar(ctx(), emp(quien), [t]));
      exigir(!v.length, v.length ? `Ya no cumple: ${v[0].texto}` : '', 409);
      o.estado = 'aprobada'; avisar(quien, 'Turno confirmado', `Cubres ${describe(t)}. Gracias.`);
    } else if (b.accion === 'rechazar') {
      c.estado = 'rechazada'; o.aceptadaPor = null; t.empleadoId = null;
      for (const x of o.candidatos) if (x.estado === 'cerrada') x.estado = 'enviada';
      avisar(quien, 'Turno no confirmado', `No se te asigna ${describe(t)}.`);
      o.estado = 'abierta'; if (!o.candidatos.some((x) => x.estado === 'enviada')) ampliarOferta(o);
    } else exigir(false, 'Acción no válida');
  },
  'POST cambios/:id': (_, b, id) => {
    const c = buscar(estado.cambios, id, 'el cambio'); exigir(c.estado === 'responsable', 'Ese cambio ya no está pendiente', 409);
    const t = estado.turnos.find((x) => x.id === c.turnoId), p = estado.turnos.find((x) => x.id === c.porTurnoId);
    if (b.accion === 'aprobar') {
      const mal = comprobarCambio(c); exigir(!mal, `No se puede aprobar. ${mal}`, 409);
      c.estado = 'aprobado';
      for (const x of [t, p].filter(Boolean)) anularCambios(x.id);
      t.empleadoId = c.conId; t.origen = 'manual'; if (p) { p.empleadoId = c.deId; p.origen = 'manual'; }
      avisar(c.deId, 'Cambio aprobado', p ? `Haces ${describe(p)} en lugar de ${describe(t)}.` : `${nombre(c.conId)} hace tu turno del ${describe(t)}.`);
      avisar(c.conId, 'Cambio aprobado', p ? `Haces ${describe(t)} en lugar de ${describe(p)}.` : `Haces el turno del ${describe(t)}.`);
    } else {
      c.estado = 'rechazado'; c.motivo = texto(b.motivo, 200);
      for (const x of [c.deId, c.conId]) avisar(x, 'Cambio no aprobado', `Se mantiene ${describe(t)} como estaba.${c.motivo ? ` Motivo: ${c.motivo}` : ''}`);
    }
  },
  'POST ausencias': (_, b) => {
    const previas = estado.ausencias.filter((x) => x.empleadoId === b.empleadoId && ['pendiente', 'aprobada'].includes(x.estado)).map((x) => ({ ...x }));
    const a = nuevaAusencia(b.empleadoId, b, 'aprobada', true);
    return { liberados: aplicarAusencia(a), ajustadas: previas.filter((x) => x.desde <= a.hasta && a.desde <= x.hasta).map(({ tipo, desde: d, hasta: h }) => ({ tipo, desde: d, hasta: h })) };
  },
  // Concretar el motivo de una ausencia sin rehacerla: no cambia las fechas ni los turnos
  'POST motivo/:id': (_, b, id) => { const a = buscar(estado.ausencias, id, 'la ausencia'); exigir(a.tipo === 'libre' && a.estado === 'aprobada', 'Esa ausencia ya tiene motivo', 409); exigir(['vacaciones', 'baja', 'permiso', 'falta'].includes(b.tipo), 'Tipo de ausencia no válido'); a.tipo = b.tipo; },
  'POST ausencias/:id': (_, b, id) => {
    const a = buscar(estado.ausencias, id, 'la ausencia'), dias = `del ${a.desde.split('-').reverse().join('/')} al ${a.hasta.split('-').reverse().join('/')}`;
    if (b.accion === 'anular') { a.estado = 'anulada'; return; }
    if (b.accion === 'vista') { delete a.nueva; return; }
    exigir(a.estado === 'pendiente', 'Esa solicitud ya está resuelta', 409);
    if (b.accion === 'aprobar') { a.estado = 'aprobada'; avisar(a.empleadoId, 'Ausencia aprobada', `Aprobada: ${a.tipo}, ${dias}.`); return { liberados: aplicarAusencia(a) }; }
    a.estado = 'rechazada'; avisar(a.empleadoId, 'Ausencia no aprobada', `No aprobada: ${a.tipo}, ${dias}.`);
  },
  'POST responsable': (_, b) => {
    const r = { push: null, canales: { email: false, whatsapp: false }, ...estado.responsable, nombre: texto(b.nombre) || 'Responsable' };
    const nuevos = elegirCanales(r, b); estado.responsable = r;
    if (nuevos) avisarResponsable('Avisos activados', 'Aquí recibirás las ausencias, los cambios y los turnos que esperan tu respuesta.');
  },
  // Cuenta que envía los avisos: se prueba con un envío real y solo se guarda si funciona
  'POST cuentas/:id': async (_, b, id) => {
    exigir(['email', 'whatsapp'].includes(id), 'No existe ese medio', 404);
    if (b.quitar) { await canales.configurar(id, null); return; }
    const r = estado.responsable || {}, destino = { nombre: r.nombre || 'Responsable', canales: {} };
    let cuenta;
    if (id === 'email') {
      const { email } = contacto({ email: b.cuenta }); exigir(email, 'Escribe la cuenta de correo');
      const gmail = /@(gmail|googlemail)\.com$/i.test(email), servidor = texto(b.servidor, 120) || (gmail ? 'smtp.gmail.com' : '');
      exigir(/^[A-Za-z0-9.-]+$/.test(servidor), 'Escribe el servidor de salida (SMTP) de ese correo');
      cuenta = { cuenta: email, servidor, puerto: numero(b.puerto || 587, 1, 65535, 'Puerto'), clave: gmail ? texto(b.clave, 200).replace(/\s/g, '') : texto(b.clave, 200) };
      exigir(cuenta.clave, 'Escribe la contraseña'); destino.email = r.email || email;
    } else {
      cuenta = { numero: texto(b.numero, 30), token: texto(b.token, 1000), plantilla: texto(b.plantilla, 120), idioma: texto(b.idioma, 10) || 'es' };
      exigir(/^\d{5,}$/.test(cuenta.numero), 'El identificador del número solo lleva cifras'); exigir(cuenta.token && /^[\x21-\x7e]+$/.test(cuenta.token), 'Escribe la clave de acceso'); exigir(/^[a-z0-9_]+$/.test(cuenta.plantilla), 'El nombre de la plantilla solo lleva minúsculas, cifras y guion bajo');
      destino.telefono = contacto({ telefono: b.prueba || r.telefono }).telefono; exigir(destino.telefono, 'Escribe el móvil que recibirá la prueba');
    }
    const mal = await canales.configurar(id, cuenta, destino, estado.empresa); exigir(!mal, mal, 409);
    return { destino: destino.email || destino.telefono };
  },
  'POST empleados': (_, b) => { exigir(estado.empleados.length < 500, 'Límite de 500 personas'); estado.empleados.push(datosEmpleado(b, { id: nuevoId(), codigo: nuevoCodigo(), activo: true, canales: { email: false, whatsapp: false }, push: null })); rehacerRotacion(); },
  'POST empleados/:id': (_, b, id) => {
    const e = buscar(estado.empleados, id, 'esa persona');
    if (b.accion === 'codigo') { e.codigo = nuevoCodigo(); e.push = null; return; }
    if (b.accion === 'desactivar') { // se conservan sus turnos pasados, se borra el contacto
      Object.assign(e, { activo: false, push: null, email: '', telefono: '', codigo: nuevoCodigo(), canales: { email: false, whatsapp: false } });
      for (const o of estado.ofertas) if (o.estado === 'aceptada' && o.aceptadaPor === id) cerrarOferta(o.turnoId);
      for (const t of estado.turnos) if (t.empleadoId === id && !empezado(t)) { t.empleadoId = null; anularCambios(t.id); if (publicada(t)) crearOferta(t, `${e.nombre} ya no está en el equipo`); }
      rehacerRotacion(); return;
    }
    Object.assign(e, datosEmpleado(b, e));
    rehacerRotacion();
  },
  'POST ajustes': (_, b) => { guardarAjustes(b); rehacerRotacion(); },
  'POST rotacion': (_, b) => {
    const sem = lunes(b.semana);
    if (b.accion === 'desactivar') { estado.rotacion = null; estado.sinRotacion = true; return; }
    if (b.accion === 'activar') {
      exigir(estado.empleados.some((e) => e.activo !== false), 'Añade primero a tu equipo', 409);
      exigir(estado.cobertura.some((c) => c.minimo.some(Boolean)), 'Indica en Ajustes cuántas personas necesitas en cada turno', 409);
      activarRotacion(sem); estado.sinRotacion = false; rehacerBorradores(); return;
    }
    exigir(estado.rotacion && R.mover(estado.rotacion, b.empleadoId, b.plaza, M.numDia(sem)), 'No existe esa plaza en la rotación', 404);
    rehacerBorradores();
  },
  // Hora de entrada de cada puesto en una semana concreta. Los turnos que alguien ajustó a otra hora no se tocan.
  'POST horario': (_, b) => {
    const sem = lunes(b.semana), horas = b.horas || {}, antes = estado.horarios[sem] || {}, nuevo = {};
    exigir(M.sumaDias(sem, 6) > hoy(), 'Esa semana ya ha pasado', 409);
    if (b.cantidad !== undefined) panel['POST volumen'](_, b);
    let cambiados = 0;
    for (const c of estado.cobertura) {
      const k = `${c.puestoId}|${c.tipoId}`, t = estado.tipos.find((x) => x.id === c.tipoId), [de, a] = M.entradasDe(t);
      const e = horas[k] ? hora(horas[k]) : antes[k] || t.inicio;
      exigir(e === t.inicio || (e >= de && e <= a), `${puesto(c.puestoId)}: la entrada debe estar entre las ${de} y las ${a}`);
      if (e !== t.inicio) nuevo[k] = e;
      const [i0, f0] = M.horarioDe(t, antes[k]), [i1, f1] = M.horarioDe(t, nuevo[k]);
      if (i0 === i1) continue;
      for (const x of estado.turnos) if (x.puestoId === c.puestoId && x.tipoId === c.tipoId && x.fecha > hoy() && M.lunesDe(x.fecha) === sem && !estado.festivos.includes(x.fecha) && x.inicio === i0 && x.fin === f0) {
        cerrarOferta(x.id); anularCambios(x.id); Object.assign(x, { inicio: i1, fin: f1 }); cambiados++;
      }
    }
    if (Object.keys(nuevo).length) estado.horarios[sem] = nuevo; else delete estado.horarios[sem];
    const retirada = !!(cambiados && estado.semanas[sem]);
    if (retirada) delete estado.semanas[sem]; // se revisa y se vuelve a publicar: así cada persona recibe sus horas nuevas
    return { cambiados, retirada };
  },
  'POST volumen': (_, b) => { const sem = lunes(b.semana); if (b.cantidad === '' || b.cantidad == null) delete estado.volumenes[sem]; else estado.volumenes[sem] = Math.round(numero(b.cantidad, 0, 100000, 'Camiones previstos')); },
  // Carga inicial: ajustes, equipo y turnos de una vez. Las semanas quedan en borrador para revisarlas.
  'POST importar': (_, b) => {
    exigir(!estado.empleados.length && !estado.turnos.length, 'Solo se puede cargar un archivo cuando todavía no hay equipo ni turnos', 409);
    const lista = (v) => { exigir(v === undefined || (Array.isArray(v) && v.length <= 5000), 'El archivo no tiene el formato esperado'); return v || []; };
    exigir(lista(b.empleados).length && b.empleados.length <= 500, 'El archivo no contiene ningún equipo');
    if (b.ajustes) guardarAjustes(b.ajustes);
    const ids = new Map();
    for (const e of b.empleados) {
      const n = datosEmpleado(e, { id: nuevoId(), codigo: nuevoCodigo(), activo: true, canales: { email: false, whatsapp: false }, push: null });
      exigir(!ids.has(n.nombre), `Nombre repetido: ${n.nombre}`); ids.set(n.nombre, n.id); estado.empleados.push(n);
    }
    const quien = (n) => { exigir(ids.has(n), `No está en el equipo: ${texto(n)}`); return ids.get(n); };
    for (const a of lista(b.ausencias)) nuevaAusencia(quien(a.empleado), a, 'aprobada');
    for (const t of lista(b.turnos)) {
      const k = buscar(estado.tipos, t.tipoId, 'el tipo de turno');
      estado.turnos.push({ id: nuevoId(), fecha: fecha(t.fecha), tipoId: k.id, inicio: hora(t.inicio || k.inicio), fin: hora(t.fin || k.fin), pausa: k.pausa, puestoId: buscar(estado.puestos, t.puestoId, 'el puesto').id, empleadoId: quien(t.empleado), origen: 'manual' });
    }
    for (const [s, n] of Object.entries(b.volumenes || {})) estado.volumenes[lunes(s)] = Math.round(numero(n, 0, 100000, 'Camiones previstos'));
    return { empleados: ids.size, turnos: estado.turnos.length };
  },
  'GET horas': (q) => H.resumenMes(estado, mes(q.get('mes')), publicada).map((f) => ({ ...f, empleado: undefined, empleadoId: f.empleado.id })),
};

// ---------------------------------------------------------------- acciones del empleado
const yo = {
  'GET estado': (e) => vistaEmpleado(e),
  'POST ofertas/:id': (e, b, id) => {
    const o = buscar(estado.ofertas, id, 'la oferta'), c = o.candidatos.find((x) => x.empleadoId === e.id);
    exigir(c, 'Esa oferta no es para ti', 404);
    const t = estado.turnos.find((x) => x.id === o.turnoId);
    exigir(o.estado === 'abierta' && c.estado === 'enviada' && t && !terminado(t), 'Ese turno ya está cubierto', 409);
    if (b.respuesta === 'aceptar') {
      const v = M.bloqueos(M.alAsignar(ctx(), e, [t])); exigir(!v.length, v.length ? `Ya no puedes cubrirlo: ${v[0].texto}` : '', 409);
      for (const x of o.candidatos) if (x.estado === 'enviada') x.estado = 'cerrada';
      c.estado = 'aceptada'; o.estado = 'aceptada'; o.aceptadaPor = e.id; o.aceptada = ahora(); t.empleadoId = e.id;
      avisarResponsable('Turno aceptado, falta tu aprobación', `${e.nombre} acepta cubrir ${describe(t)}.`);
    } else {
      c.estado = 'rechazada'; if (!o.candidatos.some((x) => x.estado === 'enviada')) ampliarOferta(o);
      if (o.estado === 'sincandidatos') avisarResponsable('Turno sin candidatos', `Nadie más puede cubrir ${describe(t)}.`);
    }
  },
  'GET cambios': (e, _, __, q) => {
    const t = buscar(estado.turnos, q.get('turno'), 'el turno'); exigir(t.empleadoId === e.id && publicada(t) && !empezado(t), 'Ese turno no se puede cambiar', 409);
    const limpio = (x) => ({ id: x.id, fecha: x.fecha, inicio: x.inicio, fin: x.fin, puesto: puesto(x.puestoId), tipoId: x.tipoId });
    const opciones = [];
    for (const o of estado.empleados) {
      if (o.id === e.id || o.activo === false) continue;
      const base = { deId: e.id, conId: o.id, turnoId: t.id };
      const cede = !comprobarCambio({ ...base, porTurnoId: null });
      const por = estado.turnos.filter((x) => x.empleadoId === o.id && publicada(x) && !empezado(x) && Math.abs(M.numDia(x.fecha) - M.numDia(t.fecha)) <= 14
        && (x.fecha !== t.fecha || x.inicio !== t.inicio) && !comprobarCambio({ ...base, porTurnoId: x.id })).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map(limpio);
      if (cede || por.length) opciones.push({ empleadoId: o.id, nombre: o.nombre, cede, por });
    }
    return { opciones };
  },
  'POST cambios': (e, b) => {
    const c = { id: nuevoId(), deId: e.id, conId: String(b.conId), turnoId: String(b.turnoId), porTurnoId: b.porTurnoId ? String(b.porTurnoId) : null, estado: 'companero', creado: ahora() };
    exigir(c.conId !== e.id, 'Elige a otra persona');
    const mal = comprobarCambio(c); exigir(!mal, `No se puede. ${mal}`, 409);
    exigir(!estado.cambios.some((x) => ['companero', 'responsable'].includes(x.estado) && x.turnoId === c.turnoId), 'Ya has pedido un cambio para ese turno', 409);
    exigir(!ofertaDe(c.turnoId) && !ofertaDe(c.porTurnoId), 'Ese turno está pendiente de aprobación', 409);
    estado.cambios.push(c);
    const t = estado.turnos.find((x) => x.id === c.turnoId), p = estado.turnos.find((x) => x.id === c.porTurnoId);
    avisar(c.conId, `${e.nombre} te propone un cambio`, p ? `Tú harías ${describe(t)} y ${e.nombre} haría ${describe(p)}.` : `Te cede el turno del ${describe(t)}.`, '/#avisos');
  },
  'POST cambios/:id': (e, b, id) => {
    const c = buscar(estado.cambios, id, 'el cambio');
    exigir(c.deId === e.id || c.conId === e.id, 'No existe el cambio', 404);
    if (b.accion === 'retirar') { exigir(c.deId === e.id && ['companero', 'responsable'].includes(c.estado), 'Ese cambio ya está cerrado', 409); c.estado = 'anulado'; return; }
    exigir(c.conId === e.id && c.estado === 'companero', 'Ese cambio ya no está pendiente', 409);
    if (b.accion === 'aceptar') {
      const mal = comprobarCambio(c); exigir(!mal, `Ya no se puede. ${mal}`, 409);
      c.estado = 'responsable'; avisar(c.deId, 'Cambio aceptado', `${e.nombre} acepta. Falta que lo apruebe tu responsable.`);
      const t = estado.turnos.find((x) => x.id === c.turnoId), p = estado.turnos.find((x) => x.id === c.porTurnoId);
      avisarResponsable('Cambio de turno, falta tu aprobación', p ? `${nombre(c.deId)} cambia ${describe(t)} por ${describe(p)}, de ${e.nombre}.` : `${nombre(c.deId)} cede a ${e.nombre} el turno del ${describe(t)}.`);
    } else { c.estado = 'rechazado'; avisar(c.deId, 'Cambio rechazado', `${e.nombre} no puede hacer el cambio.`); }
  },
  'POST ausencias': (e, b) => {
    exigir(['vacaciones', 'permiso', 'baja'].includes(b.tipo), 'Tipo no válido');
    if (b.tipo !== 'baja') exigir(fecha(b.desde) >= hoy(), 'La fecha ya ha pasado');
    // Una baja se comunica, no se pide: libera los turnos al momento. Vacaciones y permisos esperan aprobación.
    const a = nuevaAusencia(e.id, { ...b, nota: b.tipo === 'baja' ? '' : b.nota }, b.tipo === 'baja' ? 'aprobada' : 'pendiente', b.tipo === 'baja');
    const dm = (f) => f.split('-').reverse().slice(0, 2).join('/'), dias = a.desde === a.hasta ? `el ${dm(a.desde)}` : `del ${dm(a.desde)} al ${dm(a.hasta)}`;
    if (b.tipo === 'baja') { // el responsable la ve marcada hasta que pulse «Visto». Fuera de la app no se dice el motivo
      a.nueva = true; const n = aplicarAusencia(a);
      avisarResponsable('Ausencia comunicada', `${e.nombre} no puede trabajar ${dias}.${n ? ` Turnos sin asignar: ${n}.` : ''}`);
    } else avisarResponsable('Solicitud de días, falta tu respuesta', `${e.nombre} pide días libres: ${dias}.`);
  },
  'POST ausencias/:id': (e, b, id) => { const a = buscar(estado.ausencias.filter((x) => x.empleadoId === e.id), id, 'la solicitud'); exigir(a.estado === 'pendiente', 'Ya está resuelta: habla con tu responsable', 409); a.estado = 'anulada'; },
  'POST push': (e, b) => { exigir(!b.suscripcion || suscripcionValida(b.suscripcion), 'Este navegador no admite avisos'); e.push = b.suscripcion || null; if (e.push) avisar(e.id, 'Avisos activados', 'Aquí recibirás tu cuadrante, los cambios y los turnos disponibles.'); },
  'POST canales': (e, b) => { if (elegirCanales(e, b)) avisar(e.id, 'Avisos activados', 'Aquí recibirás tu cuadrante, los cambios y los turnos disponibles.'); },
  'POST leido': (e) => { for (const a of estado.avisos) if (a.empleadoId === e.id) a.leido = true; },
};

// ---------------------------------------------------------------- HTTP
const sesiones = new Map(), fallos = new Map();
const igual = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const ipDe = (req) => (process.env.TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress;
const portador = (req) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
const CABECERAS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
function responder(res, status, cuerpo, tipo = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(status, { ...CABECERAS, 'Content-Type': tipo, 'Cache-Control': 'no-store', ...extra });
  res.end(tipo.startsWith('application/json') ? JSON.stringify(cuerpo) : cuerpo);
}
function leer(req) {
  return new Promise((ok, mal) => {
    let n = 0; const trozos = [];
    req.on('data', (c) => { n += c.length; if (n > 3e5) { mal(new Fallo(413, 'Datos demasiado grandes')); req.destroy(); } else trozos.push(c); });
    req.on('end', () => { try { const v = trozos.length ? JSON.parse(Buffer.concat(trozos).toString('utf8')) : {}; if (!v || typeof v !== 'object' || Array.isArray(v)) throw 0; ok(v); } catch { mal(new Fallo(400, 'Datos no válidos')); } });
    req.on('error', mal);
  });
}
function entrar(req, b) {
  const ip = ipDe(req), f = fallos.get(ip) || { n: 0, hasta: 0 };
  exigir(f.hasta < ahora(), 'Demasiados intentos. Espera 15 minutos', 429);
  if (!igual(b.pin || '', ADMIN_PIN)) {
    f.n++; if (f.n >= 6) { f.hasta = ahora() + 900000; f.n = 0; }
    if (fallos.size > 5000) fallos.clear();
    fallos.set(ip, f); throw new Fallo(401, 'PIN incorrecto');
  }
  fallos.delete(ip);
  for (const [t, exp] of sesiones) if (exp < ahora()) sesiones.delete(t);
  const token = crypto.randomBytes(24).toString('base64url'); sesiones.set(token, ahora() + 12 * 3600000);
  return { token };
}
function resolverRuta(tabla, metodo, ruta) {
  const exacta = `${metodo} ${ruta}`;
  if (Object.hasOwn(tabla, exacta) && !exacta.includes(':')) return [tabla[exacta], null];
  const m = /^([a-z]+)\/([A-Za-z0-9_-]+)$/.exec(ruta), k = m && `${metodo} ${m[1]}/:id`;
  return k && Object.hasOwn(tabla, k) ? [tabla[k], m[2]] : [null];
}
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const PAGINAS = { '/': 'index.html', '/panel': 'panel.html' };

async function api(req, res, u, op) {
  const ruta = u.pathname.slice(5);
  if (ruta === 'salud') return responder(res, 200, { ok: true });
  if (ruta === 'eventos') { // solo avisa de que hay cambios; no lleva datos
    if (clientes.size > 2000) return responder(res, 503, { error: 'Demasiadas conexiones' });
    res.writeHead(200, { ...CABECERAS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    res.write(`data: ${version}\n\n`); clientes.add(res); req.on('close', () => clientes.delete(res)); return;
  }
  if (ruta === 'panel/entrar' && req.method === 'POST') return responder(res, 200, entrar(req, await leer(req)));
  const cuerpo = req.method === 'POST' ? await leer(req) : {};
  let r;
  if (ruta.startsWith('panel/')) {
    exigir((sesiones.get(portador(req)) || 0) > ahora(), 'Sesión caducada', 401);
    const csv = ruta === 'panel/horas.csv';
    if (csv && req.method === 'GET') {
      const m = mes(u.searchParams.get('mes'));
      return responder(res, 200, H.csvHoras(estado, m, publicada), 'text/csv; charset=utf-8', { 'Content-Disposition': `attachment; filename="horas-${m}.csv"` });
    }
    const [fn, id] = resolverRuta(panel, req.method, ruta.slice(6)); exigir(fn, 'No existe', 404);
    op.tocado = true; r = fn(u.searchParams, cuerpo, id);
  } else if (ruta.startsWith('yo/')) {
    const cod = portador(req).toUpperCase(), e = cod.length === 10 && estado.empleados.find((x) => x.activo !== false && x.codigo === cod);
    exigir(e, 'Código no válido', 401);
    const [fn, id] = resolverRuta(yo, req.method, ruta.slice(3)); exigir(fn, 'No existe', 404);
    op.tocado = true; r = fn(e, cuerpo, id, u.searchParams);
  } else throw new Fallo(404, 'No existe');
  if (r && r.then) { op.tocado = false; r = await r; } // las acciones que esperan no cambian el estado
  if (req.method === 'POST') { confirmar(); enviarAvisos(); }
  responder(res, 200, r || { ok: true });
}
const server = http.createServer(async (req, res) => {
  const op = { tocado: false };
  try {
    const u = new URL(req.url, 'http://x');
    if (u.pathname.startsWith('/api/')) return await api(req, res, u, op);
    if (req.method !== 'GET' && req.method !== 'HEAD') return responder(res, 405, { error: 'Método no permitido' });
    const f = path.join(PUBLICO, PAGINAS[u.pathname] || path.normalize(decodeURIComponent(u.pathname)));
    if (!f.startsWith(PUBLICO + path.sep) || !TIPOS[path.extname(f)] || !fs.existsSync(f)) return responder(res, 404, 'No existe esta página', 'text/plain; charset=utf-8');
    responder(res, 200, fs.readFileSync(f), TIPOS[path.extname(f)], { 'Cache-Control': f.endsWith('.woff2') ? 'max-age=31536000' : 'no-cache' });
  } catch (err) {
    // Una acción fallida no deja cambios a medias: se vuelve a lo último guardado.
    if (req.method === 'POST') { porEnviar.length = 0; if (op.tocado) estado = JSON.parse(fs.readFileSync(FICHERO, 'utf8')); }
    if (res.headersSent) return res.end();
    if (err instanceof Fallo) return responder(res, err.status, { error: err.message, ...err.extra });
    if (err instanceof URIError || err.code === 'ERR_INVALID_URL') return responder(res, 400, { error: 'Dirección no válida' });
    console.error(err); responder(res, 500, { error: 'Error interno del servidor' });
  }
});

// La rotación está activa salvo que el responsable la haya desactivado
if (!process.env.DEMO && !estado.rotacion && !estado.sinRotacion && estado.empleados.some((e) => e.activo !== false) && estado.cobertura.some((c) => c.minimo.some(Boolean))) {
  activarRotacion(M.lunesDe(hoy())); rehacerBorradores(); guardar();
}
if (require.main === module || process.env.DEMO) server.listen(PORT, () => console.log(`Nexus Turnos en http://localhost:${PORT}  ·  panel: http://localhost:${PORT}/panel`));
module.exports = { server, estado: () => estado };
