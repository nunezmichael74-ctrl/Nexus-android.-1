'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'muelles-')); process.env.ADMIN_PIN = '987654';
const { server } = require('../server');
const M = require('../lib/motor');
let url, token;
const pide = async (r, b) => { const x = await fetch(`${url}/api/panel/${r}`, { method: b ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}` }, body: b && JSON.stringify(b) }); return { s: x.status, d: await x.json() }; };
test.before(async () => { await new Promise((ok) => server.listen(0, ok)); url = `http://127.0.0.1:${server.address().port}`; token = (await pide('entrar', { pin: '987654' })).d.token; });
test.after(() => { server.closeAllConnections(); server.close(); });

const L = '2030-06-03', F = M.sumaDias(L, 4);
const pares = [['m5-6', 'M7'], ['m5-6', 'T12'], ['m7-8', 'M7'], ['m7-8', 'T12'], ['m9', 'M7'], ['m9', 'T13'], ['m12-13', 'M8'], ['m12-13', 'T12'], ['m14', 'M8'], ['m14', 'T12']];
const carga = () => ({ ajustes: { festivos: [F] }, volumenes: { [L]: 170 },
  empleados: [...pares.map(([puestoHabitual, tipoHabitual], i) => ({ nombre: `P${i}`, horasSemana: 40, puestoHabitual, tipoHabitual })), ...[1, 2, 3].map((i) => ({ nombre: `Apoyo ${i}`, horasSemana: 40 }))],
  ausencias: [{ empleado: 'Apoyo 1', tipo: 'libre', desde: L, hasta: F }],
  turnos: [{ empleado: 'P8', fecha: L, puestoId: 'm14', tipoId: 'M8', inicio: '09:00', fin: '17:00' }] });

test('plantilla de 14 muelles y carga de archivo, todo o nada', async () => {
  const s0 = (await pide(`estado?semana=${L}`)).d; assert.equal(s0.muelles, 14); assert.equal(s0.puestos.length, 5);
  const mala = carga(); mala.turnos.push({ empleado: 'Nadie', fecha: L, puestoId: 'm9', tipoId: 'M7' });
  assert.equal((await pide('importar', mala)).s, 400); assert.equal((await pide('estado')).d.empleados.length, 0);
  assert.deepEqual((await pide('importar', carga())).d, { empleados: 13, turnos: 1 });
  assert.equal((await pide('importar', carga())).s, 409);
  assert.equal((await pide('ajustes', { puestos: [{ nombre: 'X', muelles: [15] }] })).s, 400);
});
test('generar respeta festivo, horario especial y persona habitual de cada muelle', async () => {
  await pide('generar', { semana: L });
  let s = (await pide(`estado?semana=${L}`)).d; const n = (id) => s.empleados.find((e) => e.id === id).nombre;
  assert.equal(s.turnos.length, 40); assert.ok(!s.turnos.some((t) => t.fecha === F)); assert.equal(s.volumen, 170);
  for (const t of s.turnos) assert.equal(n(t.empleadoId), `P${pares.findIndex(([p, k]) => p === t.puestoId && k === t.tipoId)}`);
  assert.equal(s.turnos.filter((t) => t.fecha === L && t.puestoId === 'm14' && t.tipoId === 'M8').length, 1); // el de las 9:00 cubre la mañana
  // Si falta la persona habitual, entra otra
  const l2 = M.sumaDias(L, 7); await pide('ausencias', { empleadoId: s.empleados.find((e) => e.nombre === 'P0').id, tipo: 'vacaciones', desde: l2, hasta: M.sumaDias(l2, 6) });
  await pide('generar', { semana: l2 }); s = (await pide(`estado?semana=${l2}`)).d;
  assert.equal(s.resumen.faltan, 0);
  const nueve = s.turnos.filter((t) => t.puestoId !== 'm5-6' || t.tipoId !== 'M7').filter((t) => t.fecha >= l2);
  for (const t of nueve) assert.equal(n(t.empleadoId), `P${pares.findIndex(([p, k]) => p === t.puestoId && k === t.tipoId)}`);
});
