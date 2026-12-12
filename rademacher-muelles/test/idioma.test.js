'use strict';
// El idioma que marca la oficina manda en la pantalla del chófer; el último que lo cambia gana.
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'muelles-idioma-'));
process.env.DATA_FILE = path.join(tmp, 'state.json');
process.env.OFFICE_PIN = '9999';
const { server } = require('../server');

let base, tok;
const j = async (url, { method = 'GET', body, auth } = {}) => {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + tok } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
};
test.before(async () => {
  await new Promise((ok) => server.listen(0, ok)); base = `http://127.0.0.1:${server.address().port}`;
  tok = (await j('/api/office/login', { method: 'POST', body: { pin: '9999' } })).body.token;
});
test.after(() => { server.closeAllConnections?.(); server.close(); });

test('idioma marcado por la oficina al registrar', async () => {
  const v = (await j('/api/office/visits', { method: 'POST', auth: true, body: { plate: 'L1', dock: 1, lang: 'pl' } })).body;
  const d = (await j(`/api/driver/${v.code}`)).body;
  assert.equal(d.lang, 'pl'); assert.equal(d.langBy, 'oficina'); assert.ok(d.langAt);
  // el idioma del móvil («auto») no sobrescribe lo que eligió la oficina
  await j(`/api/driver/${v.code}/lang`, { method: 'POST', body: { lang: 'de', auto: true } });
  assert.equal((await j(`/api/driver/${v.code}`)).body.lang, 'pl');
});

test('«Automático»: sin idioma de oficina se usa el del móvil', async () => {
  const v = (await j('/api/office/visits', { method: 'POST', auth: true, body: { plate: 'L2', dock: 2, lang: '' } })).body;
  assert.equal((await j(`/api/driver/${v.code}`)).body.lang, null);
  await j(`/api/driver/${v.code}/lang`, { method: 'POST', body: { lang: 'ro', auto: true } });
  const d = (await j(`/api/driver/${v.code}`)).body;
  assert.equal(d.lang, 'ro'); assert.equal(d.langBy, 'auto');
});

test('la oficina cambia el idioma después y gana el último cambio', async () => {
  const v = (await j('/api/office/visits', { method: 'POST', auth: true, body: { plate: 'L3', dock: 3, lang: 'es' } })).body;
  // el chófer lo cambia a mano
  await j(`/api/driver/${v.code}/lang`, { method: 'POST', body: { lang: 'fr' } });
  let d = (await j(`/api/driver/${v.code}`)).body;
  assert.equal(d.lang, 'fr'); assert.equal(d.langBy, 'chofer');
  const before = d.langAt;
  await new Promise((r) => setTimeout(r, 5));
  // la oficina lo cambia: su pantalla cambiará sola (langBy oficina + langAt nuevo)
  assert.equal((await j(`/api/office/visits/${v.id}`, { method: 'POST', auth: true, body: { action: 'lang', lang: 'ary' } })).status, 200);
  d = (await j(`/api/driver/${v.code}`)).body;
  assert.equal(d.lang, 'ary'); assert.equal(d.langBy, 'oficina'); assert.ok(d.langAt > before);
  // idioma inexistente → rechazado
  assert.equal((await j(`/api/office/visits/${v.id}`, { method: 'POST', auth: true, body: { action: 'lang', lang: 'xx' } })).status, 400);
  assert.equal((await j(`/api/driver/${v.code}/lang`, { method: 'POST', body: { lang: 'xx' } })).status, 400);
});
