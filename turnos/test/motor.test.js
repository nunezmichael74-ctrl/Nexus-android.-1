'use strict';
const test = require('node:test');
const assert = require('node:assert');
const M = require('../lib/motor');
const demo = require('../lib/demo');

const L = '2027-01-04'; // lunes
const base = (e = {}) => ({ reglas: {}, ausencias: [], turnos: [], cobertura: [], habilidades: ['C'], tipos: [{ id: 'M', inicio: '06:00', fin: '14:00', pausa: 15 }, { id: 'T', inicio: '14:00', fin: '22:00', pausa: 15 }, { id: 'N', inicio: '22:00', fin: '06:00', pausa: 15 }],
  puestos: [{ id: 'p', nombre: 'Picking', habilidades: [] }, { id: 'c', nombre: 'Carretilla', habilidades: ['C'] }], empleados: [{ id: 'a', nombre: 'A', horasSemana: 40, habilidades: [], noDisponible: {}, costeHora: 10, ...e }] });
const H = { M: ['06:00', '14:00'], T: ['14:00', '22:00'], N: ['22:00', '06:00'] };
let n = 0;
const t = (d, tipo, extra = {}) => ({ id: `t${n++}`, fecha: M.sumaDias(L, d), tipoId: tipo, inicio: (H[tipo] || [])[0], fin: (H[tipo] || [])[1], pausa: 15, puestoId: 'p', empleadoId: 'a', ...extra });
const codigos = (est, turnos, foco) => { est.turnos = turnos; return M.revisar(M.contexto(est), est.empleados[0], turnos, foco).filter((v) => v.nivel === 'bloqueo').map((v) => v.code); };

test('descanso de 12 h entre jornadas, también al cruzar la medianoche', () => {
  assert.deepEqual(codigos(base(), [t(0, 'T'), t(1, 'M')]), ['descanso']);       // 8 h
  assert.deepEqual(codigos(base(), [t(0, 'N'), t(1, 'T')]), ['descanso']);       // sale 6:00, entra 14:00
  assert.deepEqual(codigos(base(), [t(0, 'M'), t(1, 'M')]), []);
  assert.deepEqual(codigos(base(), [t(0, 'M', { inicio: '10:00', fin: '18:00' }), t(1, 'M')]), []); // justo 12 h
  assert.deepEqual(codigos(base(), [t(6, 'N'), t(7, 'M')]), ['solape', 'descanso'].slice(1));  // domingo noche y lunes 6:00: 0 h
});
test('solapamientos y jornada partida', () => {
  assert.deepEqual(codigos(base(), [t(0, 'M'), t(0, 'M', { inicio: '13:00', fin: '15:00' })]), ['solape', 'jornada']);
  assert.deepEqual(codigos(base(), [t(0, 'M', { inicio: '09:00', fin: '13:00' }), t(0, 'M', { inicio: '15:00', fin: '19:00' })]), []);
  assert.deepEqual(codigos(base(), [t(0, 'M', { inicio: '06:00', fin: '16:00' })]), ['jornada']);
});
test('descanso semanal de día y medio, aunque cruce el domingo', () => {
  assert.ok(!codigos(base(), [0, 1, 2, 3, 4, 5, 7].map((d) => t(d, 'M'))).includes('descansoSemanal')); // L-S y lunes: 40 h
  assert.ok(codigos(base(), [0, 1, 2, 3, 4, 5, 6, 7].map((d) => t(d, 'M'))).includes('descansoSemanal'));
  // Domingo trabajado con libranza lunes y martes siguientes: esa libranza no vale para las dos semanas
  assert.ok(codigos(base(), [0, 1, 2, 3, 4, 5, 6, 9].map((d) => t(d, 'M', { fin: '09:00' })), [M.numDia(L)]).includes('descansoSemanal'));
  assert.ok(!codigos(base(), [6, 9, 10, 11, 12, 13].map((d) => t(d, 'M', { fin: '09:00' })), [M.numDia(L) + 7]).includes('descansoSemanal'));
});
test('horas: tiempo completo, parcial, noche y menores', () => {
  const seis = (x) => [0, 1, 2, 3, 4, 5].map((d) => t(d, x));
  assert.deepEqual(codigos(base(), seis('M')), []); // 48 h: extra legal, solo aviso
  assert.deepEqual(codigos(base(), seis('N')), ['horas']); // nocturnos sin extras
  assert.deepEqual(codigos(base({ horasSemana: 20 }), [t(0, 'M'), t(1, 'M'), t(2, 'M')]), ['horas']);
  assert.deepEqual(codigos(base({ horasSemana: 20, complementarias: 4 }), [t(0, 'M'), t(1, 'M'), t(2, 'M')]), []);
  assert.deepEqual(codigos(base({ menor: true }), [t(0, 'N')]), ['menor']);
  assert.ok(codigos(base({ menor: true }), seis('M')).includes('horas'));
});
test('máximo dos semanas seguidas de noche salvo voluntarios, y 80 h extra al año', () => {
  const noches = [0, 7, 14].map((d) => t(d, 'N'));
  assert.ok(codigos(base(), noches).includes('noches'));
  assert.ok(!codigos(base({ nocheVoluntaria: true }), noches).includes('noches'));
  assert.ok(!codigos(base(), noches.slice(0, 2)).includes('noches'));
  const extra = [...Array(11)].flatMap((_, s) => [0, 1, 2, 3, 4, 5].map((d) => t(s * 7 + d, 'M')));
  assert.ok(codigos(base(), extra).includes('extraAnual')); // 11 × 8 = 88 h
  assert.ok(!codigos(base(), extra.slice(0, 60)).includes('extraAnual')); // justo 80 h
});
test('habilidades, ausencias y disponibilidad', () => {
  assert.deepEqual(codigos(base(), [t(0, 'M', { puestoId: 'c' })]), ['habilidad']);
  const e = base(); e.ausencias = [{ empleadoId: 'a', estado: 'aprobada', desde: L, hasta: L }, { empleadoId: 'a', estado: 'pendiente', desde: M.sumaDias(L, 1), hasta: M.sumaDias(L, 1) }];
  assert.deepEqual(codigos(e, [t(0, 'M'), t(1, 'M')]), ['ausencia']);
  assert.deepEqual(codigos(base({ noDisponible: { 0: ['T'] } }), [t(0, 'X', { inicio: '16:00', fin: '20:00' })]), ['disponibilidad']); // turno a medida en franja vetada
});

test('el cuadrante generado cubre todo sin incumplir nada, semana tras semana, y es reproducible', () => {
  let k = 0; const e = { ...demo(() => `c${k++}`), reglas: {}, ausencias: [], turnos: [] };
  const x = e.empleados[3]; e.ausencias.push({ empleadoId: x.id, estado: 'aprobada', desde: M.sumaDias(L, 7), hasta: M.sumaDias(L, 13) });
  for (let s = 0; s < 6; s++) {
    const l = M.sumaDias(L, s * 7), g = M.generar(M.contexto(e), l, []);
    assert.deepEqual(M.generar(M.contexto(e), l, []).map((q) => q.empleadoId), g.map((q) => q.empleadoId));
    e.turnos.push(...g.map((q, i) => ({ ...q, id: `${s}-${i}` })));
    const c = M.contexto(e), malos = M.conflictos(c, l).filter((q) => q.nivel !== 'aviso');
    assert.deepEqual(malos.map((q) => q.texto), []);
    assert.equal(M.resumen(c, l).faltan, 0);
    assert.equal(M.resumen(c, l).extra, s === 1 ? 24 * 60 : 0); // con una persona de vacaciones hay 83 turnos para 80 de capacidad: 3 extra es el mínimo
  }
  assert.ok(!e.turnos.some((q) => q.empleadoId === x.id && q.fecha >= M.sumaDias(L, 7) && q.fecha <= M.sumaDias(L, 13)));
  // Reparto: ninguna jornada completa queda a menos de 24 h en una semana normal
  const p = M.resumen(M.contexto(e), L).personas;
  for (const q of e.empleados.filter((z) => z.horasSemana === 40)) assert.ok(p[q.id].min >= 24 * 60, `${q.nombre}: ${p[q.id].min / 60} h`);
});
test('si falta gente, deja huecos explicados antes que incumplir', () => {
  const e = base({ habilidades: ['C'] }); e.cobertura = [{ puestoId: 'c', tipoId: 'M', minimo: [1, 1, 1, 1, 1, 1, 1] }];
  e.turnos = M.generar(M.contexto(e), L, []).map((q, i) => ({ ...q, id: `g${i}` }));
  assert.equal(e.turnos.filter((q) => !q.empleadoId).length, 1);
  const c = M.conflictos(M.contexto(e), L);
  assert.equal(c.filter((q) => q.nivel === 'bloqueo').length, 0);
  assert.match(c.find((q) => q.nivel === 'hueco').detalle, /horas completas/);
});
test('cada conflicto trae una solución que lo resuelve', () => {
  const e = base(); e.empleados.push({ ...e.empleados[0], id: 'b', nombre: 'B' });
  e.turnos = [t(0, 'T'), t(1, 'M')];
  const [c] = M.conflictos(M.contexto(e), L);
  assert.equal(c.code, 'descanso'); assert.equal(c.solucion.empleadoId, 'b');
  e.turnos.find((q) => q.id === c.solucion.turnoId).empleadoId = 'b';
  assert.equal(M.conflictos(M.contexto(e), L).length, 0);
});
test('ranking: primero a quien le faltan horas; descarta con motivo', () => {
  const e = base(); e.empleados.push({ ...e.empleados[0], id: 'b', nombre: 'B' }, { ...e.empleados[0], id: 'c', nombre: 'C' });
  e.turnos = [...[0, 1, 2, 3, 4].map((d) => t(d, 'M', { empleadoId: 'a' })), t(4, 'T', { empleadoId: 'c' })];
  const r = M.candidatos(M.contexto(e), t(5, 'M', { empleadoId: null }));
  assert.deepEqual(r.aptos.map((q) => q.empleadoId), ['b', 'a']);
  assert.match(r.aptos[1].motivos[0], /8 h extra/);
  assert.equal(r.descartados[0].code, 'descanso');
});
