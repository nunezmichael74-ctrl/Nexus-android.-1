'use strict';
/*
 * Horas del mes según el cuadrante publicado. La app no registra entradas ni salidas:
 * son horas planificadas y no sustituyen al registro de jornada de la empresa (art. 34.9 ET).
 */
const M = require('./motor');

const pad = (n) => String(n).padStart(2, '0');
const fechaLocal = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/** Instante real de inicio y fin de un turno (tiene en cuenta el cambio de hora). */
function instantes(t) {
  const [y, m, d] = t.fecha.split('-').map(Number), i = M.aMin(t.inicio), f = M.aMin(t.fin);
  return { ini: +new Date(y, m - 1, d, 0, i), fin: +new Date(y, m - 1, d + (f <= i ? 1 : 0), 0, f) };
}

/**
 * Las extra se calculan por semana natural: lo planificado por encima del contrato (menos un día por
 * festivo) y todo lo planificado en festivo, asignado al día en que se supera (así las semanas partidas
 * entre dos meses cuadran). Un turno en un día de ausencia aprobada no suma y se señala para revisarlo.
 */
function resumenMes(estado, mes, publicada) {
  const r = { ...M.REGLAS, ...estado.reglas }, festivos = new Set(estado.festivos || []);
  const [y, m] = mes.split('-').map(Number), dias = new Date(y, m, 0).getDate();
  const filas = estado.empleados.map((e) => {
    const f = { empleado: e, horas: 0, ordinarias: 0, extra: 0, complementarias: 0, festivo: 0, noche: 0, turnos: 0, vacaciones: 0, bajas: 0, permisos: 0, faltas: 0, revisar: [] };
    const porSemana = {}, aus = estado.ausencias.filter((a) => a.empleadoId === e.id && a.estado === 'aprobada');
    const suyos = estado.turnos.filter((t) => t.empleadoId === e.id && publicada(t)).sort((a, b) => (a.fecha + a.inicio < b.fecha + b.inicio ? -1 : 1));
    for (const t of suyos) {
      const enMes = t.fecha.startsWith(mes);
      if (aus.some((a) => a.desde <= t.fecha && t.fecha <= a.hasta)) { if (enMes) f.revisar.push(`${t.fecha}: turno en día de ausencia, no suma`); continue; }
      const x = M.info(t, r), l = M.lunesDe(t.fecha), antes = porSemana[l] || 0, c = M.umbral(festivos, e, M.numDia(l)), enFestivo = festivos.has(t.fecha);
      if (!enFestivo) porSemana[l] = antes + x.min; // el festivo es todo extra y no gasta horas de contrato
      if (!enMes) continue;
      const exceso = enFestivo ? x.min : Math.max(0, antes + x.min - c) - Math.max(0, antes - c);
      if (enFestivo) f.festivo += x.min;
      f.horas += x.min; f.ordinarias += x.min - exceso; f.turnos++; f.noche += x.noche;
      if (e.horasSemana < r.jornadaCompleta) f.complementarias += exceso; else f.extra += exceso;
    }
    for (const a of aus) for (let d = 1; d <= dias; d++) {
      const k = { vacaciones: 'vacaciones', baja: 'bajas', permiso: 'permisos', falta: 'faltas' }[a.tipo], x = `${mes}-${pad(d)}`;
      if (k && a.desde <= x && x <= a.hasta) f[k]++;
    }
    return f;
  });
  return filas.filter((f) => f.empleado.activo !== false || f.horas);
}

// CSV para Excel en español: separador «;», coma decimal y BOM. Se neutralizan fórmulas.
const celda = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (filas) => '\ufeff' + filas.map((f) => f.map((v) => (typeof v === 'number' ? String(v).replace('.', ',') : celda(v))).join(';')).join('\r\n') + '\r\n';
const h2 = (m) => Math.round(m / 60 * 100) / 100;

function csvHoras(estado, mes, publicada) {
  return csv([['Mes', 'Código', 'Empleado', 'Contrato h/sem', 'Turnos', 'Horas planificadas', 'Ordinarias', 'Extra', 'Complementarias', 'De ellas en festivo', 'Nocturnas', 'Días vacaciones', 'Días baja', 'Días permiso', 'Días falta', 'Por revisar'],
    ...resumenMes(estado, mes, publicada).map((f) => [mes, f.empleado.numero || f.empleado.id, f.empleado.nombre, f.empleado.horasSemana, f.turnos, h2(f.horas), h2(f.ordinarias), h2(f.extra), h2(f.complementarias), h2(f.festivo), h2(f.noche), f.vacaciones, f.bajas, f.permisos, f.faltas, f.revisar.join(' | ')])]);
}

module.exports = { fechaLocal, instantes, resumenMes, csvHoras };
