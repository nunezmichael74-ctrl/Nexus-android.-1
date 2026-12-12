'use strict';
// Tablet de muelle: el mozo puede marcar «atracado» y «finalizar» el camión que ocupa el muelle, y nada más.
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'muelles-tablet-'));
process.env.DATA_FILE = path.join(tmp, 'state.json');
process.env.OFFICE_PIN = '9999';
process.env.MUELLE_PIN = '5555';
const { server } = require('../server');

let base;
const j = async (url, { method = 'GET', body, tok } = {}) => {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
};
let office, muelle;

test.before(async () => {
  await new Promise((ok) => server.listen(0, ok)); base = `http://127.0.0.1:${server.address().port}`;
  office = (await j('/api/office/login', { method: 'POST', body: { pin: '9999' } })).body.token;
});
test.after(() => { server.closeAllConnections?.(); server.close(); });

test('login de muelle con su propio PIN; el de oficina no sirve', async () => {
  assert.equal((await j('/api/muelle/login', { method: 'POST', body: { pin: '9999' } })).status, 401);
  const r = await j('/api/muelle/login', { method: 'POST', body: { pin: '5555' } });
  assert.equal(r.status, 200); muelle = r.body.token;
  assert.equal((await j('/api/muelle/state')).status, 401);
});

test('el token de muelle no abre la oficina, ni el de oficina la tablet', async () => {
  assert.equal((await j('/api/office/state', { tok: muelle })).status, 401);
  assert.equal((await j('/api/office/visits', { method: 'POST', tok: muelle, body: { plate: 'X', dock: 1 } })).status, 401);
  assert.equal((await j('/api/muelle/state', { tok: office })).status, 401);
});

test('el mozo finaliza y la app llama al siguiente; no puede tocar camiones en espera', async () => {
  const a = (await j('/api/office/visits', { method: 'POST', tok: office, body: { plate: 'MZ1', dock: 6, driver: 'Ana', phone: '600000000' } })).body;
  const b = (await j('/api/office/visits', { method: 'POST', tok: office, body: { plate: 'MZ2', dock: 6 } })).body;
  let st = (await j('/api/muelle/state', { tok: muelle })).body;
  const d6 = st.docks[5];
  assert.equal(d6.current.plate, 'MZ1'); assert.equal(d6.current.status, 'turno');
  assert.equal(d6.next, 'MZ2'); assert.equal(d6.waiting, 1);
  // sin datos personales del chófer
  assert.equal(JSON.stringify(st).includes('Ana'), false); assert.equal(JSON.stringify(st).includes('600000000'), false);
  // no puede finalizar al que espera
  assert.equal((await j(`/api/muelle/visits/${b.id}`, { method: 'POST', tok: muelle, body: { action: 'finish' } })).status, 409);
  // acción desconocida
  assert.equal((await j(`/api/muelle/visits/${a.id}`, { method: 'POST', tok: muelle, body: { action: 'cancel' } })).status, 400);
  st = (await j(`/api/muelle/visits/${a.id}`, { method: 'POST', tok: muelle, body: { action: 'docked' } })).body;
  assert.equal(st.docks[5].current.status, 'en_muelle');
  // marcado por el mozo: el chófer recibe igualmente las normas de seguridad
  assert.ok(st.docks[5].current.safetyAt); assert.equal(st.docks[5].current.safetyAck, null);
  assert.ok((await j(`/api/driver/${a.code}`)).body.safetyAt);
  await j(`/api/driver/${a.code}/safetyack`, { method: 'POST' });
  assert.ok((await j('/api/muelle/state', { tok: muelle })).body.docks[5].current.safetyAck);
  st = (await j(`/api/muelle/visits/${a.id}`, { method: 'POST', tok: muelle, body: { action: 'finish' } })).body;
  assert.equal(st.docks[5].current.plate, 'MZ2'); assert.equal(st.docks[5].current.status, 'turno');
  // la oficina ve quién lo cerró; el chófer ve su turno
  const hist = (await j('/api/office/state', { tok: office })).body.history.find((v) => v.plate === 'MZ1');
  assert.equal(hist.closedBy, 'muelle');
  assert.equal((await j(`/api/driver/${b.code}`)).body.status, 'turno');
  // repetir sobre un camión ya cerrado → 409
  assert.equal((await j(`/api/muelle/visits/${a.id}`, { method: 'POST', tok: muelle, body: { action: 'finish' } })).status, 409);
});

test('la página de la tablet se sirve en /muelle', async () => {
  const r = await fetch(base + '/muelle');
  assert.equal(r.status, 200); assert.match(await r.text(), /Tablet de muelle/);
});

test('si la oficina marca «En muelle», también se envían las normas', async () => {
  const v = (await j('/api/office/visits', { method: 'POST', tok: office, body: { plate: 'OF1', dock: 12 } })).body;
  await j(`/api/office/visits/${v.id}`, { method: 'POST', tok: office, body: { action: 'docked' } });
  const d = (await j(`/api/driver/${v.code}`)).body;
  assert.equal(d.status, 'en_muelle'); assert.ok(d.safetyAt);
});

test('la tablet muestra las observaciones de la oficina y sus cambios', async () => {
  const a = (await j('/api/office/visits', { method: 'POST', tok: office, body: { plate: 'OB1', dock: 13, notes: 'Palets de vino: revisar precintos' } })).body;
  const b = (await j('/api/office/visits', { method: 'POST', tok: office, body: { plate: 'OB2', dock: 13, notes: 'Trae devolución de envases' } })).body;
  let d = (await j('/api/muelle/state', { tok: muelle })).body.docks[12];
  assert.equal(d.current.notes, 'Palets de vino: revisar precintos'); assert.ok(d.current.notesAt);
  assert.equal(d.nextNotes, 'Trae devolución de envases');
  // la oficina cambia la observación después del registro
  assert.equal((await j(`/api/office/visits/${a.id}`, { method: 'POST', tok: office, body: { action: 'notes', notes: 'Muelle 13: usar transpaleta eléctrica' } })).status, 200);
  d = (await j('/api/muelle/state', { tok: muelle })).body.docks[12];
  assert.equal(d.current.notes, 'Muelle 13: usar transpaleta eléctrica');
  // borrar
  await j(`/api/office/visits/${a.id}`, { method: 'POST', tok: office, body: { action: 'notes', notes: '' } });
  d = (await j('/api/muelle/state', { tok: muelle })).body.docks[12];
  assert.equal(d.current.notes, ''); assert.equal(d.current.notesAt, null);
  // el mozo no puede escribir observaciones; con la visita cerrada la oficina tampoco
  assert.equal((await j(`/api/muelle/visits/${a.id}`, { method: 'POST', tok: muelle, body: { action: 'notes', notes: 'x' } })).status, 400);
  await j(`/api/muelle/visits/${a.id}`, { method: 'POST', tok: muelle, body: { action: 'finish' } });
  assert.equal((await j(`/api/office/visits/${a.id}`, { method: 'POST', tok: office, body: { action: 'notes', notes: 'tarde' } })).status, 409);
  assert.equal((await j('/api/muelle/state', { tok: muelle })).body.docks[12].current.notes, 'Trae devolución de envases');
  await j(`/api/office/visits/${b.id}`, { method: 'POST', tok: office, body: { action: 'cancel' } });
});
