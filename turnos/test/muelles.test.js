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
  empleados: [...pares.map(([puestoHabitual, tipoHabitual], i) => ({ nombre: `P${i}`, horasSemana: 40, habilidades: ['Carretilla'], puestoHabitual, tipoHabitual })), ...[1, 2, 3, 4, 5, 6, 7].map((i) => ({ nombre: `Apoyo ${i}`, horasSemana: 40, habilidades: ['Carretilla'] }))],
  ausencias: [{ empleado: 'Apoyo 1', tipo: 'libre', desde: L, hasta: F }],
  turnos: [{ empleado: 'P8', fecha: L, puestoId: 'm14', tipoId: 'M8', inicio: '09:00', fin: '17:00' }] });

test('plantilla de 14 muelles y carga de archivo, todo o nada', async () => {
  const s0 = (await pide(`estado?semana=${L}`)).d; assert.equal(s0.muelles, 14); assert.equal(s0.puestos.length, 8); assert.deepEqual(s0.muellesCerrados, [10, 11]);
  assert.equal((await pide('ajustes', { puestos: [{ nombre: 'X', muelles: [10] }] })).s, 400);
  const mala = carga(); mala.turnos.push({ empleado: 'Nadie', fecha: L, puestoId: 'm9', tipoId: 'M7' });
  assert.equal((await pide('importar', mala)).s, 400); assert.equal((await pide('estado')).d.empleados.length, 0);
  assert.deepEqual((await pide('importar', carga())).d, { empleados: 17, turnos: 1 });
  assert.equal((await pide('importar', carga())).s, 409);
  assert.equal((await pide('ajustes', { puestos: [{ nombre: 'X', muelles: [15] }] })).s, 400);
});
test('generar respeta festivo, horario especial y persona habitual de cada muelle', async () => {
  await pide('generar', { semana: L });
  let s = (await pide(`estado?semana=${L}`)).d; const n = (id) => s.empleados.find((e) => e.id === id).nombre;
  assert.equal(s.turnos.length, 68); // un Apoyo ausente: 6 personas para 7 plazas al día
  assert.ok(s.turnos.filter((t) => !t.empleadoId).every((t) => t.puestoId === 'refuerzo')); assert.equal(s.turnos.filter((t) => !t.empleadoId).length, 4); assert.ok(!s.turnos.some((t) => t.fecha === F)); assert.equal(s.volumen, 170);
  const fijo = (t) => !['m1-2', 'm3-4', 'refuerzo'].includes(t.puestoId);
  for (const t of s.turnos.filter((x) => !fijo(x) && x.empleadoId)) assert.match(n(t.empleadoId), /^Apoyo [2-7]$/);
  for (const t of s.turnos.filter(fijo)) assert.equal(n(t.empleadoId), `P${pares.findIndex(([p, k]) => p === t.puestoId && k === t.tipoId)}`);
  assert.equal(s.turnos.filter((t) => t.fecha === L && t.puestoId === 'm14' && t.tipoId === 'M8').length, 1); // el de las 9:00 cubre la mañana
  // Si falta la persona habitual, entra otra
  const l2 = M.sumaDias(L, 7); await pide('ausencias', { empleadoId: s.empleados.find((e) => e.nombre === 'P0').id, tipo: 'vacaciones', desde: l2, hasta: M.sumaDias(l2, 6) });
  await pide('generar', { semana: l2 }); s = (await pide(`estado?semana=${l2}`)).d;
  assert.equal(s.resumen.faltan, 5); // 16 personas para 17 plazas al día: los huecos, en refuerzo
  assert.ok(s.turnos.filter((t) => t.fecha >= l2 && !t.empleadoId).every((t) => t.puestoId === 'refuerzo'));
  const nueve = s.turnos.filter((t) => t.puestoId !== 'm5-6' || t.tipoId !== 'M7').filter((t) => t.fecha >= l2 && fijo(t));
  for (const t of nueve) assert.equal(n(t.empleadoId), `P${pares.findIndex(([p, k]) => p === t.puestoId && k === t.tipoId)}`);
});
test('horas extra, muelles 1-4 y motivo de ausencia', async () => {
  const l3 = M.sumaDias(L, 14); await pide('generar', { semana: l3 });
  let s = (await pide(`estado?semana=${l3}`)).d; const id = s.empleados.find((e) => e.nombre === 'P2').id;
  const suyos = s.turnos.filter((t) => t.empleadoId === id && t.fecha >= l3 && t.fecha < M.sumaDias(l3, 7)); assert.equal(suyos.length, 5);
  assert.equal((await pide('turnos', { ...suyos[0], fin: '16:00' })).s, 200);
  s = (await pide(`estado?semana=${l3}`)).d; assert.equal(s.resumen.extra, 60);
  const sab = { fecha: M.sumaDias(l3, 5), tipoId: 'M7', inicio: '07:00', fin: '15:00', pausa: 15, puestoId: 'm1-2', empleadoId: id };
  await pide('turnos', sab); // 49 h: el borrador lo admite, pero avisa y no deja publicar
  s = (await pide(`estado?semana=${l3}`)).d; assert.ok(s.conflictos.some((c) => c.nivel === 'bloqueo' && c.empleadoId === id));
  assert.equal((await pide('publicar', { semana: l3 })).s, 409);
  await pide('turnos', { id: s.turnos.find((t) => t.puestoId === 'm1-2' && t.fecha === sab.fecha).id, borrar: true });
  assert.equal((await pide('turnos', { ...sab, empleadoId: s.empleados.find((e) => e.nombre === 'P4').id })).s, 200);
  assert.equal((await pide('publicar', { semana: l3 })).s, 200);
  const a = s.ausencias.find((x) => x.tipo === 'libre'); assert.equal((await pide(`motivo/${a.id}`, { tipo: 'vacaciones' })).s, 200);
  assert.equal((await pide(`motivo/${a.id}`, { tipo: 'baja' })).s, 409);
  s = (await pide(`estado?semana=${L}`)).d; assert.equal(s.empleados.find((e) => e.id === a.empleadoId).vacaciones, 5);
});
test('sin la habilidad Carretilla no se asigna a nadie', async () => {
  await pide('empleados', { nombre: 'Nueva', horasSemana: 40 });
  const l4 = M.sumaDias(L, 21); await pide('generar', { semana: l4 });
  const s = (await pide(`estado?semana=${l4}`)).d, id = s.empleados.find((e) => e.nombre === 'Nueva').id;
  assert.ok(s.turnos.some((t) => t.fecha >= l4 && t.empleadoId)); assert.ok(!s.turnos.some((t) => t.empleadoId === id));
});
test('un festivo solo se trabaja a mano y cuenta entero como horas extra', async () => {
  const l5 = '2030-07-01', fes = '2030-07-03'; await pide('ajustes', { festivos: [F, fes] });
  const t = { fecha: fes, tipoId: 'M7', inicio: '07:00', fin: '15:00', pausa: 15, puestoId: 'refuerzo' };
  let s = (await pide('estado')).d; const p0 = s.empleados.find((e) => e.nombre === 'P0').id;
  await pide('turnos', { ...t, empleadoId: p0 }); await pide('turnos', { ...t, empleadoId: null });
  await pide('generar', { semana: l5 }); s = (await pide(`estado?semana=${l5}`)).d;
  const dia = s.turnos.filter((x) => x.fecha === fes); assert.deepEqual(dia.map((x) => x.empleadoId).sort(), [null, p0].sort());
  assert.equal(s.resumen.personas[p0].min, 2400); assert.equal(s.resumen.personas[p0].extra, 480); assert.equal(s.resumen.extra, 480);
  const libre = dia.find((x) => !x.empleadoId), c = (await pide(`candidatos?turno=${libre.id}`)).d;
  assert.ok(c.aptos.length); assert.ok(c.aptos.every((a) => a.extra === 480 && /en festivo/.test(a.motivos.join())));
  await pide('resolver', { semana: l5, todo: true }); s = (await pide(`estado?semana=${l5}`)).d;
  assert.equal(s.turnos.find((x) => x.id === libre.id).empleadoId, null); // extra voluntaria: no se asigna sola
  assert.equal((await pide('publicar', { semana: l5, conHuecos: true })).s, 200);
  assert.equal((await pide('ofertas', { turnoId: libre.id })).s, 200);
});
test('horas del mes: festivo todo extra, exceso semanal, y no suman ausencias ni borradores', () => {
  const H = require('../lib/horas'), e = { id: 'a', nombre: 'A', horasSemana: 40 };
  const t = (d, fin = '15:00') => ({ id: d, fecha: `2030-07-${d}`, inicio: '07:00', fin, pausa: 15, empleadoId: 'a' });
  const turnos = [t('01'), t('02'), t('03'), t('04'), t('05', '16:00'), t('08'), t('15')];
  const ausencias = [{ empleadoId: 'a', tipo: 'falta', desde: '2030-07-08', hasta: '2030-07-08', estado: 'aprobada' }];
  const [f] = H.resumenMes({ reglas: {}, festivos: ['2030-07-03'], empleados: [e], turnos, ausencias }, '2030-07', (x) => x.fecha < '2030-07-15');
  assert.deepEqual([f.turnos, f.horas, f.ordinarias, f.extra, f.festivo, f.faltas, f.revisar.length], [5, 2460, 1920, 540, 480, 1, 1]);
});
test('rotación semanal: todos cambian de puesto y de turno, y el cuadrante la sigue', async () => {
  const e0 = (await pide(`estado?semana=${L}`)).d; assert.equal(e0.rotacion, null);
  const R = require('../lib/rotacion'), est = (n) => ({ cobertura: e0.cobertura, puestos: e0.puestos, tipos: e0.tipos, empleados: Array.from({ length: n }, (_, i) => ({ id: `e${i}`, habilidades: ['Carretilla'] })) });
  const rot = R.crear(est(17), 700, () => []), man = (k) => /M\d/.test(k.split('|')[1]), vistas = new Set();
  for (let w = 0; w < 17; w++) {
    const a = R.plazas(rot, 700 + w * 7), b = R.plazas(rot, 707 + w * 7); let repiten = 0;
    assert.equal(new Set(a.values()).size, 17); vistas.add(a.get('e0'));
    for (const [id, k] of a) { assert.ok(k.split('|')[0] !== b.get(id).split('|')[0], `${k} -> ${b.get(id)}`); if (man(k) === man(b.get(id))) repiten++; }
    assert.equal(repiten, 1);
  }
  assert.equal(vistas.size, 17); assert.deepEqual([...R.plazas(rot, 700 + 17 * 7)], [...R.plazas(rot, 700)]);
  assert.equal(R.crear(est(20), 700, () => []).anillo.length, 20);

  const s1 = M.sumaDias(L, 70);
  assert.equal((await pide('rotacion', { semana: s1, accion: 'activar' })).s, 200);
  for (const s of [s1, M.sumaDias(s1, 7)]) {
    assert.equal((await pide('generar', { semana: s })).s, 200);
    const d = (await pide(`estado?semana=${s}`)).d, plaza = new Map(d.rotacion.filas.map((f) => [f.empleadoId, f.plazas[0]]));
    const ts = d.turnos.filter((t) => M.lunesDe(t.fecha) === s); assert.equal(ts.length, 85);
    for (const t of ts) assert.ok(plaza.get(t.empleadoId).startsWith(`${t.puestoId}|${t.tipoId}|`));
  }
  // Intercambio manual y cambios de equipo: el resto conserva su plaza de esta semana
  const v = (await pide(`estado?semana=${s1}`)).d.rotacion, [a, b] = v.filas;
  assert.equal((await pide('rotacion', { semana: s1, empleadoId: a.empleadoId, plaza: b.plazas[0] })).s, 200);
  const v2 = (await pide(`estado?semana=${s1}`)).d.rotacion.filas; assert.deepEqual([v2[0].plazas[0], v2[1].plazas[0]], [b.plazas[0], a.plazas[0]]);
  const hoyL = '2030-07-01' /* última publicada */, antes = (await pide(`estado?semana=${hoyL}`)).d.rotacion.filas;
  for (let i = 0; i < 2; i++) assert.equal((await pide('empleados', { nombre: `Nueva ${i}`, horasSemana: 40, habilidades: ['Carretilla'] })).s, 200);
  const desp = (await pide(`estado?semana=${hoyL}`)).d.rotacion; assert.equal(desp.filas.length, 19);
  for (const f of antes) assert.equal(desp.filas.find((x) => x.empleadoId === f.empleadoId).plazas[0], f.plazas[0]);
  assert.equal((await pide('rotacion', { semana: s1, empleadoId: a.empleadoId, plaza: 'nada' })).s, 404);
  assert.equal((await pide('rotacion', { semana: s1, accion: 'desactivar' })).s, 200); assert.equal((await pide('estado')).d.rotacion, null);
});
test('muelle fijo: no rota, alterna turno si no lo tiene fijado y el resto cubre lo que deja', async () => {
  const R = require('../lib/rotacion'), e0 = (await pide('estado')).d, man = (k) => /M\d/.test(k.split('|')[1]);
  const est = (fijos) => ({ cobertura: e0.cobertura, puestos: e0.puestos, tipos: e0.tipos, empleados: Array.from({ length: 17 }, (_, i) => ({ id: `e${i}`, habilidades: ['Carretilla'], ...(fijos[i] ? { fijo: true, puestoHabitual: 'm14', tipoHabitual: fijos[i] === 'alterna' ? null : fijos[i] } : {}) })) });
  for (const fijos of [{ 4: 'alterna' }, { 4: 'M8' }, { 4: 'alterna', 7: 'alterna' }, { 4: 'M8', 7: 'T12' }]) {
    const rot = R.crear(est(fijos), 700, () => []), nf = Object.keys(fijos).length;
    for (let w = -3; w < 34; w++) {
      const a = R.plazas(rot, 700 + w * 7), b = R.plazas(rot, 707 + w * 7); assert.equal(new Set(a.values()).size, 17);
      for (const [i, f] of Object.entries(fijos)) { const k = a.get(`e${i}`); assert.match(k, /^m14\|/); if (f === 'alterna') assert.notEqual(man(k), man(b.get(`e${i}`))); else assert.equal(k, `m14|${f}|0`); }
      for (const [id, k] of a) if (id in rot.quien) assert.notEqual(k.split('|')[0], b.get(id).split('|')[0]);
    }
    assert.equal(Object.keys(rot.quien).length, 17 - nf);
  }
  // Por la API, con la rotación ya activa: solo se mueve quien estorba
  const s1 = M.sumaDias(L, 70), hoyL = '2030-07-01' /* última publicada */; await pide('rotacion', { semana: s1, accion: 'activar' });
  const antes = (await pide(`estado?semana=${hoyL}`)).d, p = antes.empleados.find((e) => e.nombre === 'Apoyo 4');
  assert.equal((await pide(`empleados/${p.id}`, { ...p, fijo: true, puestoHabitual: null })).s, 400);
  assert.equal((await pide(`empleados/${p.id}`, { ...p, fijo: true, puestoHabitual: 'm14' })).s, 200);
  const d = (await pide(`estado?semana=${hoyL}`)).d.rotacion, f = d.filas.find((x) => x.empleadoId === p.id);
  assert.ok(f.fijo); assert.ok(f.plazas.every((k) => k.startsWith('m14|')));
  assert.ok(antes.rotacion.filas.filter((x) => x.empleadoId !== p.id && d.filas.find((y) => y.empleadoId === x.empleadoId).plazas[0] !== x.plazas[0]).length <= 1);
  const s2 = M.sumaDias(s1, 14); await pide('generar', { semana: s2 }); const g = (await pide(`estado?semana=${s2}`)).d;
  const suyos = g.turnos.filter((t) => t.empleadoId === p.id && t.fecha >= s2); assert.equal(suyos.length, 5); assert.ok(suyos.every((t) => t.puestoId === 'm14'));
  assert.equal((await pide('rotacion', { semana: s1, empleadoId: p.id, plaza: d.anillo[0] })).s, 404);
});
test('aplicar la rotación a una semana ya publicada o en borrador', async () => {
  const s1 = M.sumaDias(L, 105); await pide('rotacion', { semana: s1, accion: 'desactivar' }); assert.equal((await pide('rehacer', { semana: s1 })).s, 409);
  await pide('generar', { semana: s1 }); await pide('publicar', { semana: s1, conHuecos: true }); await pide('rotacion', { semana: s1, accion: 'activar' });
  const s2 = M.sumaDias(s1, 7), ver = async (s) => (await pide(`estado?semana=${s}`)).d;
  await pide('generar', { semana: s2 }); let d = await ver(s2); assert.equal(d.fueraDeRotacion, 0); await pide('publicar', { semana: s2, conHuecos: true });
  const otra = d.rotacion.anillo.find((k) => k.startsWith('m9|')), quien = d.rotacion.filas.find((f) => !f.fijo && f.plazas[0].startsWith('m1-2|'));
  await pide('rotacion', { semana: s2, empleadoId: quien.empleadoId, plaza: otra }); d = await ver(s2); assert.equal(d.fueraDeRotacion, 2); assert.ok(d.publicada);
  assert.equal((await pide('rehacer', { semana: s2 })).s, 200); d = await ver(s2); assert.equal(d.publicada, null); assert.equal(d.fueraDeRotacion, 0);
  assert.ok(d.turnos.filter((t) => t.empleadoId === quien.empleadoId && t.fecha >= s2).every((t) => t.puestoId === 'm9')); assert.equal((await pide('publicar', { semana: s2, conHuecos: true })).s, 200);
});
test('al arrancar con equipo y sin rotación, se activa y rehace los borradores; si se desactivó a propósito, no', async () => {
  const { execFileSync } = require('child_process'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arranque-')), f = path.join(dir, 'estado.json');
  const base = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'estado.json'))), l = M.lunesDe(M.sumaDias(new Date().toISOString().slice(0, 10), 21));
  const arranca = (x) => { fs.writeFileSync(f, JSON.stringify({ ...base, semanas: {}, ofertas: [], cambios: [], ausencias: [], festivos: [], rotacion: null, ...x })); execFileSync(process.execPath, ['-e', "require('./server');process.exit(0)"], { cwd: path.join(__dirname, '..'), env: { ...process.env, DATA_DIR: dir } }); return JSON.parse(fs.readFileSync(f)); };
  const id = base.empleados.find((e) => e.nombre === 'P0').id, t = (origen) => ({ id: 'x', fecha: l, tipoId: 'M7', inicio: '07:00', fin: '15:00', pausa: 15, puestoId: 'm9', empleadoId: id, origen });
  assert.equal(arranca({ sinRotacion: true, turnos: [t('auto')] }).rotacion, null);
  const a = arranca({ sinRotacion: false, turnos: [t('auto')] }); assert.ok(a.rotacion); assert.ok(a.turnos.length > 80); assert.ok(!a.turnos.some((x) => x.id === 'x'));
  const m = arranca({ sinRotacion: false, turnos: [t('manual')] }); assert.ok(m.rotacion); assert.equal(m.turnos.length, 1);
});
test('horario de la semana: entradas dentro de la franja, sin tocar lo ajustado a mano, y vuelve a borrador si estaba publicada', async () => {
  const sem = '2030-08-05', f = (n) => M.sumaDias(sem, n); await pide('generar', { semana: sem });
  const ver = async () => { const d = (await pide(`estado?semana=${sem}`)).d; return { ...d, turnos: d.turnos.filter((t) => t.fecha >= sem && t.fecha <= f(6)) }; };
  let s = await ver(); const m = s.turnos.find((t) => t.puestoId === 'm9' && t.tipoId === 'M7' && t.fecha === f(0) && t.empleadoId);
  assert.equal((await pide('turnos', { ...m, inicio: '07:30', fin: '15:30' })).s, 200);
  for (const [k, h] of [['m9|M7', '05:30'], ['m9|M7', '10:30'], ['m9|T13', '10:30'], ['m9|T13', '14:30']]) assert.equal((await pide('horario', { semana: sem, horas: { [k]: h } })).s, 400, `${k} ${h}`);
  assert.equal((await pide('publicar', { semana: sem, conHuecos: true })).s, 200);
  const r = (await pide('horario', { semana: sem, cantidad: 190, horas: { 'm9|M7': '10:00', 'm9|T13': '14:00', 'm1-2|M7': '06:00' } })).d;
  assert.ok(r.retirada); s = await ver(); assert.equal(s.publicada, null); assert.equal(s.volumen, 190);
  const de = (p, k) => [...new Set(s.turnos.filter((t) => t.puestoId === p && t.tipoId === k).map((t) => `${t.inicio}-${t.fin}`))].sort();
  assert.deepEqual(de('m9', 'M7'), ['07:30-15:30', '10:00-18:00']); assert.deepEqual(de('m9', 'T13'), ['14:00-22:00']); assert.deepEqual(de('m1-2', 'M7'), ['06:00-14:00']);
  assert.ok(!s.conflictos.some((c) => c.nivel === 'bloqueo'));
  await pide('vaciar', { semana: sem }); await pide('generar', { semana: sem }); s = await ver(); // el horario se conserva al regenerar
  assert.deepEqual(de('m9', 'M7'), ['10:00-18:00']);
  await pide('horario', { semana: sem, horas: { 'm9|M7': '07:00', 'm9|T13': '13:00', 'm1-2|M7': '07:00' } }); s = await ver();
  assert.deepEqual(s.horario, {}); assert.deepEqual(de('m9', 'M7'), ['07:00-15:00']);
});
test('el equipo ve los camiones previstos de esta semana y la siguiente', async () => {
  const hoy = (await pide('estado')).d.hoy, l = M.lunesDe(hoy), cod = (await pide('estado')).d.empleados.find((e) => e.activo !== false).codigo;
  const ve = async () => (await (await fetch(`${url}/api/yo/estado`, { headers: { Authorization: `Bearer ${cod}` } })).json()).camiones;
  await pide('volumen', { semana: l, cantidad: '' }); await pide('volumen', { semana: M.sumaDias(l, 7), cantidad: 185 });
  assert.deepEqual(await ve(), [{ semana: l, cantidad: null }, { semana: M.sumaDias(l, 7), cantidad: 185 }]);
  await pide('volumen', { semana: l, cantidad: 0 }); assert.equal((await ve())[0].cantidad, 0);
});
