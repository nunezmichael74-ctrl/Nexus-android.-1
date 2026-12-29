'use strict';
/*
 * Registro de jornada (art. 34.9 ET). Cada fichaje o corrección es una línea nueva en
 * fichajes.jsonl: nunca se modifica ni se borra lo ya registrado.
 */
const fs = require('fs');
const path = require('path');
const M = require('./motor');

const pad = (n) => String(n).padStart(2, '0');
const fechaLocal = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const horaLocal = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** Instante real de inicio y fin de un turno (tiene en cuenta el cambio de hora). */
function instantes(t) {
  const [y, m, d] = t.fecha.split('-').map(Number), i = M.aMin(t.inicio), f = M.aMin(t.fin);
  return { ini: +new Date(y, m - 1, d, 0, i), fin: +new Date(y, m - 1, d + (f <= i ? 1 : 0), 0, f) };
}

class Registro {
  constructor(fichero) {
    this.fichero = fichero; this.sesiones = new Map();
    fs.mkdirSync(path.dirname(fichero), { recursive: true });
    if (fs.existsSync(fichero)) {
      fs.readFileSync(fichero, 'utf8').split('\n').forEach((l, i) => {
        if (!l) return;
        let ev;
        try { ev = JSON.parse(l); } catch { console.error(`Línea ${i + 1} ilegible en ${fichero}: se ignora`); return; }
        this.aplicar(ev);
      });
      // Si un corte de luz dejó la última línea a medias, la siguiente debe empezar aparte.
      if (fs.statSync(fichero).size && !fs.readFileSync(fichero, 'utf8').endsWith('\n')) fs.appendFileSync(fichero, '\n');
    }
  }
  anotar(ev) { fs.appendFileSync(this.fichero, JSON.stringify(ev) + '\n'); this.aplicar(ev); }
  aplicar(ev) {
    if (ev.t === 'entrada') this.sesiones.set(ev.id, { id: ev.id, emp: ev.emp, turno: ev.turno || null, entrada: ev.ts, salida: null, pausas: [], correcciones: [] });
    else if (ev.t === 'correccion') {
      const s = this.sesiones.get(ev.id) || { id: ev.id, emp: ev.emp, turno: ev.turno || null, entrada: null, salida: null, pausas: [], correcciones: [] };
      s.correcciones.push({ ts: ev.ts, motivo: ev.motivo, entradaAntes: s.entrada, salidaAntes: s.salida });
      s.entrada = ev.entrada; s.salida = ev.salida;
      s.pausas = s.pausas.map(([a, b]) => [a, b || ev.salida]).filter(([a, b]) => b && a >= ev.entrada && b <= ev.salida);
      this.sesiones.set(ev.id, s);
    } else {
      const s = this.sesiones.get(ev.id);
      if (!s) return;
      if (ev.t === 'pausa') s.pausas.push([ev.ts, null]);
      if (ev.t === 'reanudar' && s.pausas.length) s.pausas[s.pausas.length - 1][1] = ev.ts;
      if (ev.t === 'salida') { s.salida = ev.ts; const p = s.pausas[s.pausas.length - 1]; if (p && !p[1]) p[1] = ev.ts; }
    }
  }
  abierta(emp) { return [...this.sesiones.values()].filter((s) => s.emp === emp && !s.salida).pop() || null; }
  deTurno(id, emp) { return [...this.sesiones.values()].filter((s) => s.turno === id && s.emp === emp).pop() || null; }
  /** Elimina lo que supera el plazo legal de conservación (4 años, art. 34.9 ET). */
  purgar(limite) {
    const viejas = [...this.sesiones.values()].filter((s) => s.salida && s.salida < limite).map((s) => s.id);
    if (!viejas.length) return;
    const fuera = new Set(viejas);
    const lineas = fs.readFileSync(this.fichero, 'utf8').split('\n').filter((l) => { try { return l && !fuera.has(JSON.parse(l).id); } catch { return false; } });
    fs.writeFileSync(this.fichero + '.tmp', lineas.length ? lineas.join('\n') + '\n' : '');
    fs.renameSync(this.fichero + '.tmp', this.fichero);
    viejas.forEach((id) => this.sesiones.delete(id));
  }
}

const estadoSesion = (s) => (!s ? 'fuera' : s.salida ? 'fuera' : s.pausas.length && !s.pausas[s.pausas.length - 1][1] ? 'pausa' : 'trabajando');
const minPausas = (s, hasta) => s.pausas.reduce((n, [a, b]) => n + ((b || hasta) - a), 0) / 60000;
function minTrabajados(s, r, hasta = Date.now()) {
  return Math.max(0, Math.round(((s.salida || hasta) - s.entrada) / 60000 - (r.pausaPagada ? 0 : minPausas(s, hasta))));
}
function minNocturnos(s, r) {
  const d = new Date(s.entrada), nd = M.aMin(r.nocheDesde), nh = M.aMin(r.nocheHasta); let n = 0;
  for (let k = -1; k <= 1; k++) {
    const a = +new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, 0, nd), b = +new Date(d.getFullYear(), d.getMonth(), d.getDate() + k + (nh <= nd ? 1 : 0), 0, nh);
    n += Math.max(0, Math.min(b, s.salida) - Math.max(a, s.entrada));
  }
  return Math.round(n / 60000);
}

/** Planificado frente a real de los turnos en curso o de hoy. */
function panelHoy(estado, registro, publicada, ahora = Date.now()) {
  const r = { ...M.REGLAS, ...estado.reglas }, hoy = fechaLocal(ahora), margen = r.margenFichaje * 60000;
  return estado.turnos.filter((t) => t.empleadoId && publicada(t)).map((t) => ({ t, i: instantes(t) }))
    .filter(({ t, i }) => t.fecha === hoy || (i.ini < ahora && i.fin > ahora - 2 * 3600000 && t.fecha === M.sumaDias(hoy, -1)))
    .sort((a, b) => a.i.ini - b.i.ini).map(({ t, i }) => {
      const s = registro.deTurno(t.id, t.empleadoId);
      let situacion = 'pendiente';
      if (s) situacion = s.salida ? 'terminado' : estadoSesion(s);
      else if (ahora > i.fin) situacion = 'sinfichar';
      else if (ahora > i.ini + margen) situacion = 'retraso';
      if (s && !s.salida && ahora > i.fin + 60 * 60000) situacion = 'sinsalida';
      return { turnoId: t.id, empleadoId: t.empleadoId, puestoId: t.puestoId, plan: [i.ini, i.fin], entrada: s && s.entrada, salida: s && s.salida, sesionId: s && s.id,
        situacion, retraso: s && s.entrada > i.ini + margen ? Math.round((s.entrada - i.ini) / 60000) : 0 };
    });
}

/**
 * Horas de un mes para nómina. Las extra se calculan por semana natural: lo trabajado por encima
 * del contrato (menos un día por festivo) y todo lo trabajado en festivo, asignado al día en que se supera (así las semanas partidas entre dos meses cuadran).
 */
function nomina(estado, registro, mes, publicada) {
  const r = { ...M.REGLAS, ...estado.reglas }, festivos = new Set(estado.festivos || []);
  const filas = estado.empleados.map((e) => {
    const f = { empleado: e, plan: 0, real: 0, ordinarias: 0, extra: 0, complementarias: 0, festivo: 0, noche: 0, jornadas: 0, vacaciones: 0, bajas: 0, permisos: 0, faltas: 0, incidencias: [] };
    const porSemana = {};
    const ses = [...registro.sesiones.values()].filter((s) => s.emp === e.id).sort((a, b) => a.entrada - b.entrada);
    for (const s of ses) {
      const fecha = fechaLocal(s.entrada), enMes = fecha.startsWith(mes);
      if (!s.salida) { if (enMes) f.incidencias.push(`${fecha}: falta la salida`); continue; }
      const m = minTrabajados(s, r), l = M.lunesDe(fecha), antes = porSemana[l] || 0, c = M.umbral(festivos, e, M.numDia(l)), enFestivo = festivos.has(fecha);
      if (!enFestivo) porSemana[l] = antes + m; // lo trabajado en festivo es todo extra y no gasta horas de contrato
      if (!enMes) continue;
      const exceso = enFestivo ? m : Math.max(0, antes + m - c) - Math.max(0, antes - c);
      if (enFestivo) f.festivo += m;
      f.real += m; f.ordinarias += m - exceso; f.jornadas++; f.noche += minNocturnos(s, r);
      if (e.horasSemana < r.jornadaCompleta) f.complementarias += exceso; else f.extra += exceso;
    }
    for (const t of estado.turnos) if (t.empleadoId === e.id && t.fecha.startsWith(mes) && publicada(t)) {
      f.plan += M.info(t, r).min;
      if (instantes(t).fin < Date.now() && !registro.deTurno(t.id, e.id)) f.incidencias.push(`${t.fecha}: turno sin fichar`);
    }
    const [y, m] = mes.split('-').map(Number), dias = new Date(y, m, 0).getDate();
    for (const a of estado.ausencias) if (a.empleadoId === e.id && a.estado === 'aprobada')
      for (let d = 1; d <= dias; d++) { const x = `${mes}-${pad(d)}`; const k = { vacaciones: 'vacaciones', baja: 'bajas', permiso: 'permisos', falta: 'faltas' }[a.tipo]; if (k && a.desde <= x && x <= a.hasta) f[k]++; }
    return f;
  });
  return filas.filter((f) => f.empleado.activo !== false || f.real || f.plan);
}

// CSV para Excel en español: separador «;», coma decimal y BOM. Se neutralizan fórmulas.
const celda = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (filas) => '\ufeff' + filas.map((f) => f.map((v) => (typeof v === 'number' ? String(v).replace('.', ',') : celda(v))).join(';')).join('\r\n') + '\r\n';
const h2 = (m) => Math.round(m / 60 * 100) / 100;

function csvNomina(estado, registro, mes, publicada) {
  return csv([['Mes', 'Código', 'Empleado', 'Contrato h/sem', 'Jornadas', 'Horas planificadas', 'Horas trabajadas', 'Horas ordinarias', 'Horas extra', 'Horas complementarias', 'De ellas en festivo', 'Horas nocturnas', 'Días vacaciones', 'Días baja', 'Días permiso', 'Días falta', 'Incidencias'],
    ...nomina(estado, registro, mes, publicada).map((f) => [mes, f.empleado.numero || f.empleado.id, f.empleado.nombre, f.empleado.horasSemana, f.jornadas, h2(f.plan), h2(f.real), h2(f.ordinarias), h2(f.extra), h2(f.complementarias), h2(f.festivo), h2(f.noche), f.vacaciones, f.bajas, f.permisos, f.faltas, f.incidencias.join(' | ')])]);
}
function csvRegistro(estado, registro, mes) {
  const r = { ...M.REGLAS, ...estado.reglas }, nom = new Map(estado.empleados.map((e) => [e.id, e.nombre]));
  const ss = [...registro.sesiones.values()].filter((s) => fechaLocal(s.entrada).startsWith(mes)).sort((a, b) => String(nom.get(a.emp)).localeCompare(String(nom.get(b.emp))) || a.entrada - b.entrada);
  const fh = (ts) => (ts ? `${fechaLocal(ts)} ${horaLocal(ts)}` : '');
  return csv([['Empleado', 'Entrada', 'Salida', 'Pausas (min)', 'Horas', 'Correcciones'],
    ...ss.map((s) => [nom.get(s.emp) || s.emp, fh(s.entrada), fh(s.salida), Math.round(minPausas(s, s.salida || s.entrada)), s.salida ? h2(minTrabajados(s, r)) : '',
      s.correcciones.map((c) => `${fh(c.ts)}: ${c.motivo} (antes ${fh(c.entradaAntes) || 'sin entrada'} a ${fh(c.salidaAntes) || 'sin salida'})`).join(' | ')])]);
}

module.exports = { Registro, instantes, fechaLocal, horaLocal, estadoSesion, minTrabajados, minPausas, panelHoy, nomina, csvNomina, csvRegistro };
