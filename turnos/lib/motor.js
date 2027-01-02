'use strict';
/*
 * Motor de planificación: reglas legales, generación del cuadrante, ranking de candidatos
 * y detección de conflictos. Funciones puras (no tocan disco ni red), para poder probarlas.
 *
 * Es optimización con restricciones (búsqueda voraz + recocido simulado), no un modelo de
 * lenguaje: con los mismos datos da el mismo resultado (salvo que agote el tiempo límite) y cada
 * decisión se puede explicar.
 *
 * Tiempos: los turnos se guardan como fecha + hora de reloj. Internamente se usan minutos
 * absolutos (nº de día × 1440 + minuto), sin zona horaria.
 */
const DIA = 1440, SEMANA = 7 * DIA;
const R = require('./rotacion');
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

// Valores por defecto = mínimos del Estatuto de los Trabajadores. El convenio puede mejorarlos.
const REGLAS = {
  jornadaCompleta: 40,      // h/semana a tiempo completo (art. 34.1 ET: máx. 40 de promedio anual)
  maxSemana: 48,            // tope con horas extra incluidas (Directiva 2003/88/CE, promedio)
  maxDia: 9,                // h ordinarias al día (art. 34.3 ET)
  descansoJornadas: 12,     // h entre jornadas (art. 34.3 ET)
  descansoSemanal: 36,      // h seguidas a la semana (art. 37.1 ET: día y medio)
  descansoSemanalMenor: 48, // menores de 18: dos días (art. 37.1 ET)
  maxExtraAnual: 80,        // h extra al año (art. 35.2 ET)
  horasAnuales: 1826,       // cómputo anual; el convenio suele fijar menos
  nocheDesde: '22:00', nocheHasta: '06:00', // art. 36.1 ET
  semanasNoche: 2,          // semanas seguidas de noche salvo voluntariedad (art. 36.3 ET)
  pausaMin: 15,             // minutos de pausa si la jornada seguida pasa de 6 h (art. 34.4 ET)
  pausaPagada: true,        // si la pausa cuenta como trabajo efectivo (lo fija el convenio)
  recargoExtra: 1.25,       // multiplicador de coste de la hora extra (nunca < 1, art. 35.1 ET)
  vacaciones: 30,           // días naturales al año (art. 38 ET)
  candidatosOferta: 5,      // personas que reciben cada oferta a la vez
};

// ------------------------------------------------------------------ fechas
const numDia = (f) => { const [y, m, d] = f.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const fechaDe = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const diaSemana = (n) => (((n + 3) % 7) + 7) % 7; // 0 = lunes
const lunesDe = (f) => fechaDe(numDia(f) - diaSemana(numDia(f)));
const sumaDias = (f, n) => fechaDe(numDia(f) + n);
const aMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const horas = (min) => `${Math.floor(min / 60)} h${min % 60 ? ` ${Math.round(min % 60)} min` : ''}`;
const etiqueta = (t) => `${DIAS[diaSemana(numDia(t.fecha))]} ${Number(t.fecha.slice(8))} ${t.inicio}–${t.fin}`;

const solape = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

const cache = new Map();
/** Datos derivados de un turno: inicio y fin absolutos, minutos de trabajo y minutos nocturnos. */
function info(t, r) {
  const k = `${t.fecha}|${t.inicio}|${t.fin}|${t.pausa}|${r.pausaPagada}|${r.nocheDesde}|${r.nocheHasta}`;
  let x = cache.get(k);
  if (x) return x;
  const dia = numDia(t.fecha);
  const ini = dia * DIA + aMin(t.inicio);
  let fin = dia * DIA + aMin(t.fin);
  if (fin <= ini) fin += DIA; // termina al día siguiente
  const nd = aMin(r.nocheDesde), nh = aMin(r.nocheHasta);
  let noche = 0;
  for (let d = dia - 1; d <= dia + 1; d++) noche += solape(ini, fin, d * DIA + nd, d * DIA + nh + (nh <= nd ? DIA : 0));
  x = { dia, ini, fin, lunes: dia - diaSemana(dia), min: fin - ini - (r.pausaPagada ? 0 : t.pausa || 0),
    noche, esNoche: noche >= 180 }; // art. 36.1: trabajador nocturno = al menos 3 h en ese periodo
  if (cache.size > 20000) cache.clear();
  cache.set(k, x);
  return x;
}

// ------------------------------------------------------------------ contexto
/** Prepara los datos para consultarlos rápido. `estado` es el estado completo de la aplicación. */
function contexto(estado) {
  const ausencias = new Map();
  for (const a of estado.ausencias) {
    if (a.estado !== 'aprobada') continue;
    if (!ausencias.has(a.empleadoId)) ausencias.set(a.empleadoId, []);
    ausencias.get(a.empleadoId).push({ de: numDia(a.desde), a: numDia(a.hasta) });
  }
  const porEmpleado = new Map(estado.empleados.map((e) => [e.id, []]));
  for (const t of estado.turnos) if (t.empleadoId && porEmpleado.has(t.empleadoId)) porEmpleado.get(t.empleadoId).push(t);
  return {
    r: { ...REGLAS, ...estado.reglas },
    empleados: estado.empleados.filter((e) => e.activo !== false),
    puestos: new Map(estado.puestos.map((p) => [p.id, p])),
    tipos: estado.tipos, cobertura: estado.cobertura, turnos: estado.turnos,
    ausencias, porEmpleado, festivos: new Set(estado.festivos || []), rotacion: estado.rotacion || null, plazas: new Map(), horarios: estado.horarios || {},
  };
}
const ausente = (ctx, empId, dia) => (ctx.ausencias.get(empId) || []).some((a) => a.de <= dia && dia <= a.a);

/** Horas de contrato que tocan esa semana, descontando ausencias y festivos (sobre 5 laborables). */
function objetivo(ctx, e, lunes) {
  let d = 0;
  for (let i = 0; i < 7; i++) if (ausente(ctx, e.id, lunes + i) || (i < 5 && ctx.festivos.has(fechaDe(lunes + i)))) d++;
  return e.horasSemana * 60 * (5 - Math.min(5, d)) / 5;
}

/** Minutos ordinarios de la semana antes de contar extras: cada festivo entre semana resta un día de contrato. */
function umbral(festivos, e, lunes) {
  let n = 0;
  for (let i = 0; i < 5; i++) if (festivos.has(fechaDe(lunes + i))) n++;
  return e.horasSemana * 60 * (5 - n) / 5;
}
/** Extras de una semana: todo lo trabajado en festivo más lo que pasa del umbral el resto de días. */
function extras(ctx, e, lunes, turnos) {
  let festivo = 0, resto = 0;
  for (const t of turnos) { const m = info(t, ctx.r).min; if (ctx.festivos.has(t.fecha)) festivo += m; else resto += m; }
  return { festivo, resto, total: festivo + Math.max(0, resto - umbral(ctx.festivos, e, lunes)) };
}

// ------------------------------------------------------------------ reglas
/** Motivos que no dependen del resto de turnos de la persona. */
function impedimentosFijos(ctx, e, t) {
  const { r } = ctx, x = info(t, r), out = [];
  const puesto = ctx.puestos.get(t.puestoId);
  const faltan = ((puesto && puesto.habilidades) || []).filter((h) => !e.habilidades.includes(h));
  if (faltan.length) out.push({ code: 'habilidad', texto: `No tiene ${faltan.join(', ')} (puesto ${puesto.nombre})` });
  // Una noche que acaba el primer día de ausencia no cuenta como ausencia: manda la fecha del turno.
  if (ausente(ctx, e.id, x.dia)) out.push({ code: 'ausencia', texto: `Está ausente el ${DIAS[diaSemana(x.dia)]} ${Number(t.fecha.slice(8))}` });
  const nd = (e.noDisponible || {})[diaSemana(x.dia)] || [];
  if (nd.some((id) => { // se compara por franja horaria, no solo por tipo, para cubrir turnos a medida
    const tipo = ctx.tipos.find((k) => k.id === id);
    if (!tipo) return false;
    const y = info({ ...t, inicio: tipo.inicio, fin: tipo.fin }, r);
    return t.tipoId === id || solape(x.ini, x.fin, y.ini, y.fin) > 0;
  })) out.push({ code: 'disponibilidad', texto: `No está disponible los ${DIAS[diaSemana(x.dia)]} en esa franja` });
  if (e.menor && x.noche > 0) out.push({ code: 'menor', texto: 'Los menores de 18 no pueden trabajar de noche (art. 6.2 ET)' });
  return out;
}

/**
 * Revisa los turnos de una persona. `foco` limita las semanas (nº de día del lunes) que se comprueban.
 * nivel "bloqueo": incumple una regla, no se puede publicar. nivel "aviso": legal, pero conviene mirarlo.
 */
function revisar(ctx, e, turnos, foco, rapido) {
  const { r } = ctx, out = [];
  const add = (nivel, code, ref, texto, ids, extra) =>
    out.push({ key: `${code}:${e.id}:${ref}`, nivel, code, texto, turnos: ids, empleadoId: e.id, ...extra });
  const mirar = (l) => !foco || foco.includes(l);
  const L = turnos.map((t) => ({ t, x: info(t, r) })).sort((a, b) => a.x.ini - b.x.ini);
  const cerca = foco ? L.filter(({ x }) => x.lunes >= foco[0] - 14 && x.lunes <= foco[foco.length - 1] + 14) : L;

  for (const { t, x } of cerca) {
    if (!mirar(x.lunes)) continue;
    if (!rapido) for (const m of impedimentosFijos(ctx, e, t)) add('bloqueo', m.code, t.id, `${m.texto}, ${etiqueta(t)}`, [t.id]);
    const dur = x.fin - x.ini, pausa = t.pausa || 0;
    if (!rapido && ((dur > 360 && pausa < r.pausaMin) || (e.menor && dur > 270 && pausa < 30)))
      add('aviso', 'pausa', t.id, `Turno sin pausa suficiente (${e.menor ? 'menores: 30 min si pasa de 4 h 30' : `${r.pausaMin} min si pasa de 6 h`}, art. 34.4 ET), ${etiqueta(t)}`, [t.id]);
    if (!rapido && x.esNoche && x.min > 480) add('aviso', 'nocturno', t.id, `Noche de más de 8 h: vigile el promedio de 15 días (art. 36.1 ET), ${etiqueta(t)}`, [t.id]);
  }

  // Solapamientos y descanso entre jornadas. Dos turnos con la misma fecha son jornada partida.
  let prev = null;
  for (const cur of cerca) {
    if (prev) {
      const ids = [prev.t.id, cur.t.id], ver = mirar(prev.x.lunes) || mirar(cur.x.lunes);
      const hueco = cur.x.ini - prev.x.fin;
      if (ver && hueco < 0) add('bloqueo', 'solape', ids.join('+'), `Dos turnos a la vez: ${etiqueta(prev.t)} y ${etiqueta(cur.t)}`, ids);
      else if (ver && prev.x.dia !== cur.x.dia && hueco < r.descansoJornadas * 60)
        add('bloqueo', 'descanso', ids.join('+'), `Solo ${horas(hueco)} de descanso entre ${etiqueta(prev.t)} y ${etiqueta(cur.t)} (mínimo ${r.descansoJornadas} h, art. 34.3 ET)`, ids);
    }
    if (!prev || cur.x.fin > prev.x.fin) prev = cur;
  }

  // Jornada diaria
  const porDia = new Map(), porSemana = new Map();
  for (const it of cerca) {
    if (!porDia.has(it.x.dia)) porDia.set(it.x.dia, []);
    porDia.get(it.x.dia).push(it);
    if (!porSemana.has(it.x.lunes)) porSemana.set(it.x.lunes, []);
    porSemana.get(it.x.lunes).push(it);
  }
  const maxDia = (e.menor ? Math.min(8, r.maxDia) : r.maxDia) * 60;
  for (const [d, its] of porDia) {
    const m = its.reduce((s, i) => s + i.x.min, 0);
    if (mirar(its[0].x.lunes) && m > maxDia)
      add('bloqueo', 'jornada', d, `${horas(m)} en un día, ${etiqueta(its[0].t)} (máximo ${horas(maxDia)}${e.menor ? ', menor de 18' : ''})`, its.map((i) => i.t.id));
  }

  const parcial = e.horasSemana < r.jornadaCompleta;
  let hayExtra = false;
  for (const [l, its] of porSemana) {
    if (!mirar(l)) continue;
    const ids = its.map((i) => i.t.id), m = its.reduce((s, i) => s + i.x.min, 0), ex = extras(ctx, e, l, its.map((i) => i.t)), exceso = ex.total;
    const sem = `semana del ${Number(fechaDe(l).slice(8))}/${fechaDe(l).slice(5, 7)}`;
    if (exceso > 0) {
      const tope = (e.complementarias || 0) * 60;
      if (e.menor) add('bloqueo', 'horas', l, `${horas(exceso)} por encima del contrato: los menores no pueden hacer horas extra (art. 6.3 ET)`, ids, { semana: true });
      else if (parcial && exceso > tope) add('bloqueo', 'horas', l, `${horas(m)} en la ${sem} con contrato parcial de ${e.horasSemana} h: ${tope ? `supera las ${e.complementarias} h complementarias pactadas` : 'no tiene horas complementarias pactadas'} (art. 12 ET)`, ids, { semana: true });
      else if (!parcial && m > r.maxSemana * 60) add('bloqueo', 'horas', l, `${horas(m)} en la ${sem} (máximo ${r.maxSemana} h con extras)`, ids, { semana: true });
      else if (!parcial && its.some((i) => i.x.esNoche)) add('bloqueo', 'horas', l, `${horas(exceso)} extra en una semana con noches: el trabajo nocturno no admite horas extra (art. 36.1 ET)`, ids, { semana: true });
      else {
        hayExtra = hayExtra || !parcial;
        add('aviso', 'extra', l, `${horas(exceso)} ${parcial ? 'complementarias' : 'extra'} en la ${sem}${ex.festivo ? `, ${horas(ex.festivo)} de ellas en festivo` : ''}`, ids, { semana: true, soloFestivo: ex.festivo === exceso });
      }
    }
    // Descanso semanal: hueco seguido suficiente. Si cruza el domingo, cuenta para la semana donde cae su mitad.
    const min = (e.menor ? r.descansoSemanalMenor : r.descansoSemanal) * 60, w0 = l * DIA, w1 = w0 + SEMANA;
    const todos = cerca.filter((i) => i.x.fin > w0 - SEMANA && i.x.ini < w1 + SEMANA);
    let ok = false, fin = Math.min(w0, todos[0].x.ini - min);
    const vale = (a, b) => b - a >= min && (solape(a, b, w0, w1) >= min || ((a + b) / 2 >= w0 && (a + b) / 2 < w1));
    for (const i of todos) { if (vale(fin, i.x.ini)) { ok = true; break; } fin = Math.max(fin, i.x.fin); }
    if (!ok && !vale(fin, Math.max(w1, fin + min)))
      add('bloqueo', 'descansoSemanal', l, `Sin ${min / 60} h seguidas de descanso en la ${sem} (art. 37.1 ET)`, ids, { semana: true });

    if (!e.nocheVoluntaria && its.some((i) => i.x.esNoche)) {
      const noche = (k) => (porSemana.get(k) || []).some((i) => i.x.esNoche);
      let n = 1;
      for (let k = l - 7; noche(k); k -= 7) n++;
      for (let k = l + 7; noche(k); k += 7) n++;
      if (n > r.semanasNoche) add('bloqueo', 'noches', l, `${n} semanas seguidas con noches (máximo ${r.semanasNoche} salvo voluntariedad, art. 36.3 ET)`, its.filter((i) => i.x.esNoche).map((i) => i.t.id), { semana: true });
    }
  }

  // Topes anuales (solo recorren todo el año cuando hace falta)
  if (cerca.length && (hayExtra || !rapido)) {
    const anios = new Set(cerca.filter((i) => mirar(i.x.lunes)).map((i) => i.t.fecha.slice(0, 4)));
    for (const a of anios) {
      const sem = new Map(); let total = 0;
      for (const { t, x } of L) if (t.fecha.startsWith(a)) { if (!sem.has(x.lunes)) sem.set(x.lunes, []); sem.get(x.lunes).push(t); total += x.min; }
      let extra = 0;
      for (const [k, ts] of sem) extra += extras(ctx, e, k, ts).total;
      if (!parcial && extra > r.maxExtraAnual * 60) add('bloqueo', 'extraAnual', a, `${horas(extra)} extra planificadas en ${a} (máximo ${r.maxExtraAnual} h, art. 35.2 ET)`, cerca.filter((i) => mirar(i.x.lunes)).map((i) => i.t.id), { semana: true });
      const tope = r.horasAnuales * 60 * Math.min(1, e.horasSemana / r.jornadaCompleta);
      if (!rapido && total > tope) add('aviso', 'anual', a, `${horas(total)} planificadas en ${a}: supera su cómputo anual de ${horas(Math.round(tope))}`, [], { semana: true });
    }
  }
  return out;
}

const focoDe = (l) => [l - 7, l, l + 7];
/** Problemas nuevos que aparecerían si la persona hiciera `nuevos` y dejara de hacer `quita`. */
function alAsignar(ctx, e, nuevos, quita = [], base = ctx.porEmpleado.get(e.id) || []) {
  const fuera = new Set([...quita, ...nuevos].map((t) => t.id));
  const resto = base.filter((t) => !fuera.has(t.id));
  const foco = [...new Set(nuevos.flatMap((t) => focoDe(info(t, ctx.r).lunes)))].sort((a, b) => a - b);
  const antes = new Set(revisar(ctx, e, resto, foco).map((v) => v.key));
  const ids = new Set(nuevos.map((t) => t.id));
  return revisar(ctx, e, [...resto, ...nuevos], foco).filter((v) => !antes.has(v.key) || v.turnos.some((id) => ids.has(id)));
}
const bloqueos = (vs) => vs.filter((v) => v.nivel === 'bloqueo');

const deSemana = (ctx, empId, lunes, sin) => (ctx.porEmpleado.get(empId) || []).filter((t) => t.id !== sin && info(t, ctx.r).lunes === lunes);

/** Puesto y turno que le tocan esa semana: por rotación si está activa; si no, los habituales. */
function plazaDe(ctx, e, lunes) {
  if (!ctx.rotacion) return [e.puestoHabitual, e.tipoHabitual];
  if (!ctx.plazas.has(lunes)) ctx.plazas.set(lunes, R.plazas(ctx.rotacion, lunes));
  const [p, t] = (ctx.plazas.get(lunes).get(e.id) || 'reserva|').split('|');
  return p === 'reserva' ? [null, null] : [p, t];
}
const habitual = (ctx, e, t) => { const [p, k] = plazaDe(ctx, e, info(t, ctx.r).lunes); return !!p && p === t.puestoId && (!k || k === t.tipoId); };

// ------------------------------------------------------------------ candidatos
/** Ordena a quienes pueden hacer un turno y explica por qué se descarta al resto. */
function candidatos(ctx, turno, excluir = []) {
  const x = info(turno, ctx.r), aptos = [], descartados = [];
  for (const e of ctx.empleados) {
    if (e.id === turno.empleadoId || excluir.includes(e.id)) continue;
    const b = bloqueos(alAsignar(ctx, e, [turno]));
    if (b.length) { descartados.push({ empleadoId: e.id, motivo: b[0].texto, code: b[0].code }); continue; }
    const suyos = deSemana(ctx, e.id, x.lunes, turno.id), antesEx = extras(ctx, e, x.lunes, suyos), motivos = [];
    const falta = objetivo(ctx, e, x.lunes) - antesEx.resto;
    const extra = extras(ctx, e, x.lunes, [...suyos, turno]).total - antesEx.total, festivo = ctx.festivos.has(turno.fecha);
    let puntos = 100;
    puntos += (festivo ? 0 : Math.min(16, Math.max(0, falta) / 60) * 2) - (extra / 60) * 8;
    if (extra) motivos.push(`${horas(extra)} ${e.horasSemana < ctx.r.jornadaCompleta ? 'complementarias' : 'extra'}${festivo ? ' en festivo' : ''}`);
    else motivos.push(falta > 0 ? `Faltan ${horas(falta)} para completar contrato` : 'Sin horas extra');
    let antes = Infinity, despues = Infinity;
    for (const t of ctx.porEmpleado.get(e.id) || []) {
      if (t.id === turno.id) continue;
      const y = info(t, ctx.r);
      if (y.fin <= x.ini) antes = Math.min(antes, x.ini - y.fin);
      if (y.ini >= x.fin) despues = Math.min(despues, y.ini - x.fin);
    }
    const desc = Math.min(antes, despues);
    if (desc < 16 * 60) puntos -= 6;
    motivos.push(desc > 48 * 60 ? 'Más de 48 h de descanso' : `${horas(desc)} de descanso`);
    if (habitual(ctx, e, turno)) { puntos += 15; motivos.push(ctx.rotacion ? 'Es su puesto de esa semana' : 'Es su puesto habitual'); }
    puntos -= (e.costeHora || 0) * 0.3; // a igualdad de lo demás, el turno más barato
    aptos.push({ empleadoId: e.id, puntos: Math.round(puntos), motivos, extra });
  }
  aptos.sort((a, b) => b.puntos - a.puntos || String(a.empleadoId).localeCompare(String(b.empleadoId)));
  return { aptos, descartados };
}

const TEXTO_CODE = { habilidad: 'sin la habilidad', ausencia: 'de ausencia', disponibilidad: 'no disponibles', solape: 'ya trabajan a esa hora',
  descanso: 'sin 12 h de descanso', descansoSemanal: 'sin descanso semanal', horas: 'con las horas completas', jornada: 'con la jornada diaria completa',
  noches: 'con demasiadas noches', menor: 'menores de edad', extraAnual: 'con el tope anual de extras' };
function resumenDescartes(ds) {
  const n = {};
  for (const d of ds) n[d.code] = (n[d.code] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([c, k]) => `${k} ${TEXTO_CODE[c] || c}`).join(', ');
}

// ------------------------------------------------------------------ generación
function azar(semilla) { let a = semilla >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Horas de entrada admitidas en cada turno. Con jornadas de 8 h salen de 14:00 a 18:00 y de 19:00 a 22:00
const ENTRADAS = { manana: ['06:00', '10:00'], tarde: ['11:00', '14:00'] };
const entradasDe = (tipo) => ENTRADAS[R.deManana(tipo) ? 'manana' : 'tarde'];
/** Entrada y salida de un turno si esa semana entra a otra hora: conserva su duración. */
function horarioDe(tipo, entrada) {
  if (!entrada) return [tipo.inicio, tipo.fin];
  const m = (aMin(tipo.fin) + aMin(entrada) - aMin(tipo.inicio) + 2 * DIA) % DIA;
  return [entrada, `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`];
}

/** Turnos que faltan para llegar a la cobertura mínima de la semana. */
function faltantes(ctx, lunes, existentes, desde) {
  const l = numDia(lunes), out = [], propio = ctx.horarios[lunes] || {};
  for (const c of ctx.cobertura) {
    const tipo = ctx.tipos.find((t) => t.id === c.tipoId);
    if (!tipo || !ctx.puestos.has(c.puestoId)) continue;
    const [inicio, fin] = horarioDe(tipo, propio[`${c.puestoId}|${c.tipoId}`]);
    for (let d = 0; d < 7; d++) {
      const fecha = fechaDe(l + d);
      if ((desde && fecha < desde) || ctx.festivos.has(fecha)) continue;
      const hay = existentes.filter((t) => t.fecha === fecha && t.puestoId === c.puestoId && t.tipoId === c.tipoId).length;
      for (let k = hay; k < (c.minimo[d] || 0); k++)
        out.push({ fecha, tipoId: c.tipoId, puestoId: c.puestoId, inicio, fin, pausa: tipo.pausa, empleadoId: null });
    }
  }
  return out;
}

/**
 * Propone el cuadrante de una semana.
 * Se respetan los turnos fijos (`fijos`) y los de otras semanas; el resto se decide aquí.
 * Prioridades: 1) reglas legales, siempre; 2) cobertura; 3) menos extras y coste; 4) reparto equilibrado.
 */
function generar(ctx, lunes, fijos, { desde, semilla = 7, iteraciones = 45000, maxMs = 2500 } = {}) {
  const t0 = Date.now(), rnd = azar(semilla), r = ctx.r, l = numDia(lunes), foco = focoDe(l);
  const idsFijos = new Set(fijos.map((t) => t.id));
  // Las horas extra son voluntarias: los turnos en festivo los asigna u ofrece el responsable, no el generador
  const libres = fijos.filter((t) => !t.empleadoId && !ctx.festivos.has(t.fecha) && (!desde || t.fecha >= desde));
  const huecos = [...libres.map((t) => ({ ...t })), ...faltantes(ctx, lunes, fijos, desde).map((t, i) => ({ ...t, id: `n${i}` }))];
  // Turnos inamovibles de cada persona: otras semanas + fijos de esta
  const suyos = new Map(ctx.empleados.map((e) => [e.id, (ctx.porEmpleado.get(e.id) || []).filter((t) => info(t, r).lunes !== l || idsFijos.has(t.id))]));
  const emp = new Map(ctx.empleados.map((e) => [e.id, e]));
  const pueden = huecos.map((h) => ctx.empleados.filter((e) => !impedimentosFijos(ctx, e, h).length).map((e) => e.id));
  // Quien tiene un hueco como puesto habitual va antes que el resto, aunque a otros les falten horas
  const titulares = huecos.map((h, i) => new Set(pueden[i].filter((id) => habitual(ctx, emp.get(id), h))));
  const fijoSemana = new Map(ctx.empleados.map((e) => [e.id, suyos.get(e.id).filter((t) => info(t, r).lunes === l)]));
  const metas = new Map(ctx.empleados.map((e) => [e.id, objetivo(ctx, e, l)]));
  const umbrales = new Map(ctx.empleados.map((e) => [e.id, umbral(ctx.festivos, e, l) / 60]));
  const asig = new Map(ctx.empleados.map((e) => [e.id, []])); // empleado -> índices de hueco
  const quien = huecos.map(() => null), dias = huecos.map((h) => numDia(h.fecha)), ids = ctx.empleados.map((e) => e.id);
  const basePrevia = new Map(ctx.empleados.map((e) => [e.id, new Set(revisar(ctx, e, suyos.get(e.id), foco, true).map((v) => v.key))]));

  // Con rotación, a quien cubre otro puesto se le mantiene el turno (mañana o tarde) de esa semana
  const manana = new Map(ctx.tipos.map((t) => [t.id, R.deManana(t)]));
  const franja = new Map(ctx.empleados.map((e) => [e.id, ctx.rotacion ? manana.get(plazaDe(ctx, e, l)[1]) : undefined]));

  const cabe = (id, idx) => {
    const v = revisar(ctx, emp.get(id), [...suyos.get(id), ...idx.map((i) => huecos[i])], foco, true);
    const nuevos = new Set(idx.map((i) => huecos[i].id));
    return !v.some((p) => p.nivel === 'bloqueo' && (!basePrevia.get(id).has(p.key) || p.turnos.some((t) => nuevos.has(t))));
  };
  // Un puesto de refuerzo solo se cubre cuando los demás ya lo están
  const refuerzos = new Set((ctx.puestos instanceof Map ? [...ctx.puestos.values()] : ctx.puestos).filter((p) => p.refuerzo).map((p) => p.id));
  const coste = (id) => {
    const e = emp.get(id), ts = [...fijoSemana.get(id), ...asig.get(id).map((i) => huecos[i])];
    let m = 0, noches = 0, finde = 0; const porDia = {};
    for (const t of ts) { const x = info(t, r); if (!ctx.festivos.has(t.fecha)) m += x.min; if (x.esNoche) noches++; if (diaSemana(x.dia) > 4) finde++; porDia[diaSemana(x.dia)] = t; }
    const h = m / 60, extra = Math.max(0, h - umbrales.get(id)), falta = Math.max(0, metas.get(id) / 60 - h);
    let ajenos = 0;
    for (const i of asig.get(id)) if (titulares[i].size && !titulares[i].has(id)) ajenos += refuerzos.has(huecos[i].puestoId) ? 0.05 : 1; // el refuerzo es flexible
    const f = franja.get(id), contra = f === undefined ? 0 : asig.get(id).filter((i) => manana.get(huecos[i].tipoId) !== f).length;
    let cambios = 0, sueltos = 0;
    for (let d = 0; d < 6; d++) if (porDia[d] && porDia[d + 1] && porDia[d].inicio !== porDia[d + 1].inicio) cambios++;
    for (let d = 1; d < 6; d++) if (!porDia[d] && porDia[d - 1] && porDia[d + 1]) sueltos++; // libranzas de un solo día
    return extra * (e.costeHora || 12) * r.recargoExtra + falta * falta * 0.35 + noches * noches * 0.4 + finde * finde * 1.2 + cambios * 3 + sueltos * 2 + ajenos * 300 + contra * 150;
  };
  const poner = (i, id) => { quien[i] = id; asig.get(id).push(i); };
  const quitar = (i) => { const a = asig.get(quien[i]); a.splice(a.indexOf(i), 1); quien[i] = null; };
  const mejorPara = (i, no, solo) => {
    let mejor = null, min = Infinity;
    for (const id of pueden[i]) {
      if (id === no || (solo && !solo.has(id)) || !cabe(id, [...asig.get(id), i])) continue;
      const a = coste(id); asig.get(id).push(i); const d = coste(id) - a + rnd() * 0.5; asig.get(id).pop();
      if (d < min) { min = d; mejor = id; }
    }
    return mejor;
  };

  const peso = huecos.map((h) => (refuerzos.has(h.puestoId) ? 4e3 : 1e4));
  // 1) Voraz: primero cada titular en su puesto, después los huecos con menos gente posible
  const fijo = huecos.map((h, i) => titulares[i].size > 0 && !refuerzos.has(h.puestoId)); // al de refuerzo se le puede mover a un muelle sin cubrir
  const orden = huecos.map((_, i) => i).sort((a, b) => !fijo[a] - !fijo[b] || peso[b] - peso[a] || pueden[a].length - pueden[b].length || (huecos[a].fecha < huecos[b].fecha ? -1 : huecos[a].fecha > huecos[b].fecha ? 1 : 0));
  // En refuerzo, primero quien lo tiene esa semana; así no se saca a nadie de su turno sin necesidad
  for (const i of orden) { const id = mejorPara(i, null, refuerzos.has(huecos[i].puestoId) && titulares[i].size ? titulares[i] : null); if (id) poner(i, id); }
  for (const i of orden) if (!quien[i]) { const id = mejorPara(i); if (id) poner(i, id); }
  // Quien ya está en su puesto habitual no se mueve: hacerlo no crea capacidad y complica la búsqueda
  quien.forEach((id, i) => { if (id && fijo[i] && titulares[i].has(id)) pueden[i] = [id]; });

  // 2) Mejora: mover, intercambiar y encadenar para tapar huecos (recocido simulado)
  const total = () => quien.reduce((s, q, i) => s + (q ? 0 : peso[i]), 0) + ctx.empleados.reduce((s, e) => s + coste(e.id), 0);
  let act = total(), mejor = act, copia = quien.slice();
  const restaura = (q) => { for (const a of asig.values()) a.length = 0; q.forEach((id, i) => { quien[i] = id; if (id) asig.get(id).push(i); }); };
  for (let n = 0; n < iteraciones && huecos.length && Date.now() - t0 < maxMs; n++) {
    // Rondas de 9000 pasos; si la mejor propuesta ya no tiene huecos, no hace falta otra
    if (n && n % 9000 === 0 && copia.every(Boolean)) break;
    const temp = 6 * (1 - (n % 9000) / 9000) + 0.01;
    const vacios = []; quien.forEach((q, i) => { if (!q && pueden[i].length) vacios.push(i); });
    if (vacios.length && n % 3 === 0) {
      const i = vacios[Math.floor(rnd() * vacios.length)], id = pueden[i][Math.floor(rnd() * pueden[i].length)];
      if (cabe(id, [...asig.get(id), i])) { poner(i, id); act = total(); }
      else for (const j of [...asig.get(id)]) {
        quitar(j);
        if (cabe(id, [...asig.get(id), i])) {
          poner(i, id);
          const otro = mejorPara(j, id);
          if (otro) { poner(j, otro); act = total(); break; }
          if (rnd() < 0.3) { act = total(); break; } // mueve el hueco a otro sitio: allí quizá tenga arreglo
          quitar(i);
        }
        poner(j, id);
      }
    } else if (n % 3 === 1) {
      // Cruce de tramos: dos personas intercambian todos sus turnos entre dos días
      const a = ids[Math.floor(rnd() * ids.length)], b = ids[Math.floor(rnd() * ids.length)];
      if (a === b) continue;
      const d1 = l + Math.floor(rnd() * 7), d2 = rnd() < 0.5 ? l + 6 : d1 + Math.floor(rnd() * (l + 7 - d1));
      const en = (i) => dias[i] >= d1 && dias[i] <= d2;
      const pa = asig.get(a), pb = asig.get(b), ta = pa.filter(en), tb = pb.filter(en);
      if ((!ta.length && !tb.length) || !ta.every((i) => pueden[i].includes(b)) || !tb.every((i) => pueden[i].includes(a))) continue;
      const antes = coste(a) + coste(b);
      asig.set(a, pa.filter((i) => !en(i)).concat(tb)); asig.set(b, pb.filter((i) => !en(i)).concat(ta));
      const delta = coste(a) + coste(b) - antes;
      if ((delta < 0 || rnd() < Math.exp(-delta / temp)) && cabe(a, asig.get(a)) && cabe(b, asig.get(b))) {
        for (const i of ta) quien[i] = b;
        for (const i of tb) quien[i] = a;
        act += delta;
      } else { asig.set(a, pa); asig.set(b, pb); }
    } else {
      const i = Math.floor(rnd() * huecos.length), a = quien[i];
      if (!a) continue;
      const b = pueden[i][Math.floor(rnd() * pueden[i].length)];
      if (b === a) continue;
      const deB = asig.get(b).filter((j) => pueden[j].includes(a));
      const j = deB.length && rnd() < 0.5 ? deB[Math.floor(rnd() * deB.length)] : -1;
      const antes = coste(a) + coste(b);
      const listaA = asig.get(a).filter((k) => k !== i).concat(j >= 0 ? [j] : []);
      const listaB = asig.get(b).filter((k) => k !== j).concat([i]);
      const pa = asig.get(a), pb = asig.get(b);
      asig.set(a, listaA); asig.set(b, listaB);
      const delta = coste(a) + coste(b) - antes;
      if ((delta < 0 || rnd() < Math.exp(-delta / temp)) && cabe(b, listaB) && (j < 0 || cabe(a, listaA))) {
        quien[i] = b; if (j >= 0) quien[j] = a; act += delta;
      } else { asig.set(a, pa); asig.set(b, pb); }
    }
    if (act < mejor - 1e-6) { mejor = act; copia = quien.slice(); }
  }
  restaura(copia);
  return huecos.map((h, i) => ({ ...h, empleadoId: quien[i] }));
}

// ------------------------------------------------------------------ conflictos y soluciones
/** Recorre la semana entera y propone una solución para cada problema. */
function conflictos(ctx, lunes, { desde, soluciones = true } = {}) {
  const l = numDia(lunes), out = [];
  const semana = ctx.turnos.filter((t) => info(t, ctx.r).lunes === l);
  const porId = new Map(ctx.turnos.map((t) => [t.id, t]));
  const tocable = (t) => t && info(t, ctx.r).lunes === l && (!desde || t.fecha >= desde);
  for (const e of ctx.empleados) {
    const suyos = ctx.porEmpleado.get(e.id) || [];
    for (const v of revisar(ctx, e, suyos, [l])) {
      const c = { ...v, id: v.key, solucion: null };
      if (soluciones && v.code !== 'pausa' && v.code !== 'nocturno' && v.code !== 'anual' && !v.soloFestivo) {
        let suelto = null;
        for (const id of [...v.turnos].reverse()) {
          const t = porId.get(id);
          if (!tocable(t)) continue;
          const queda = revisar(ctx, e, suyos.filter((s) => s.id !== id), [l]).find((w) => w.key === v.key);
          if (queda && !(v.code === 'horas' || v.code === 'extra')) continue;
          const [mejor] = candidatos(ctx, t).aptos.filter((a) => v.code !== 'extra' || !a.extra);
          if (mejor) { c.solucion = { accion: 'asignar', turnoId: t.id, empleadoId: mejor.empleadoId, motivo: mejor.motivos.join(', ') }; break; }
          if (!queda) suelto = suelto || t;
        }
        if (!c.solucion && suelto && v.nivel === 'bloqueo') c.solucion = { accion: 'liberar', turnoId: suelto.id };
      }
      out.push(c);
    }
  }
  const huecos = [...semana.filter((t) => !t.empleadoId), ...faltantes(ctx, lunes, semana).map((t, i) => ({ ...t, id: `falta${i}`, virtual: true }))]
    .filter((t) => !desde || t.fecha >= desde).sort((a, b) => info(a, ctx.r).ini - info(b, ctx.r).ini);
  for (const t of huecos) {
    const c = { id: `hueco:${t.id}`, key: `hueco:${t.id}`, nivel: 'hueco', code: 'cobertura', festivo: ctx.festivos.has(t.fecha), turnos: t.virtual ? [] : [t.id],
      texto: `Falta ${ctx.puestos.get(t.puestoId)?.nombre || 'una persona'}, ${etiqueta(t)}`, solucion: null,
      hueco: t.virtual ? { ...t, id: undefined, virtual: undefined } : null };
    if (soluciones) {
      const { aptos, descartados } = candidatos(ctx, t);
      if (aptos[0]) c.solucion = { accion: 'asignar', turnoId: t.virtual ? null : t.id, empleadoId: aptos[0].empleadoId, motivo: aptos[0].motivos.join(', ') };
      else c.detalle = `Nadie puede cubrirlo: ${resumenDescartes(descartados)}`;
    }
    out.push(c);
  }
  const peso = { bloqueo: 0, hueco: 1, aviso: 2 };
  return out.sort((a, b) => peso[a.nivel] - peso[b.nivel]);
}

/** Cifras de la semana: cobertura, horas, extras y coste estimado. */
function resumen(ctx, lunes) {
  const l = numDia(lunes), semana = ctx.turnos.filter((t) => info(t, ctx.r).lunes === l);
  const faltan = semana.filter((t) => !t.empleadoId).length + faltantes(ctx, lunes, semana).length;
  let min = 0, extra = 0, coste = 0; const personas = {};
  for (const e of ctx.empleados) {
    const ex = extras(ctx, e, l, deSemana(ctx, e.id, l)), m = ex.festivo + ex.resto, x = ex.total, c = e.costeHora || 0;
    const esExtra = e.horasSemana >= ctx.r.jornadaCompleta; // las complementarias se pagan como ordinarias
    personas[e.id] = { min: m, objetivo: objetivo(ctx, e, l), extra: x };
    min += m; extra += x; coste += (m / 60) * c + (esExtra ? (x / 60) * c * (ctx.r.recargoExtra - 1) : 0);
  }
  const cubiertos = semana.filter((t) => t.empleadoId).length;
  return { min, extra, coste: Math.round(coste), cubiertos, faltan, personas };
}

module.exports = { entradasDe, horarioDe, REGLAS, DIAS, numDia, fechaDe, diaSemana, lunesDe, sumaDias, aMin, horas, etiqueta, info, contexto, ausente, objetivo,
  impedimentosFijos, revisar, alAsignar, bloqueos, candidatos, resumenDescartes, generar, faltantes, conflictos, resumen, umbral, plazaDe };
