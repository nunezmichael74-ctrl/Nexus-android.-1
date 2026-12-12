'use strict';
// Todos los idiomas deben tener todos los textos (con sus {d} {n} {p}) y elegirse bien según el móvil.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'public', 'i18n.js'), 'utf8');
const load = (languages) => { const ctx = { window: {}, navigator: { languages } }; vm.runInNewContext(SRC, ctx); return ctx.window; };

test('19 idiomas, todos con los mismos textos y marcadores', () => {
  const { I18N } = load([]);
  const keys = Object.keys(I18N.es);
  assert.equal(Object.keys(I18N).length, 19);
  for (const [lang, d] of Object.entries(I18N)) {
    assert.deepEqual(Object.keys(d).sort(), [...keys].sort(), `claves de ${lang}`);
    for (const k of keys) {
      assert.ok(String(d[k]).trim(), `${lang}.${k} vacío`);
      const ph = (s) => (String(s).match(/\{\w\}/g) || []).join();
      assert.equal(ph(d[k]), ph(I18N.es[k]), `marcadores de ${lang}.${k}`);
    }
  }
});

test('árabe, dariya marroquí y chino se eligen según el idioma del móvil', () => {
  assert.equal(load(['ar-MA', 'fr-MA']).pickLang(null), 'ary');
  assert.equal(load(['ar-EG']).pickLang(null), 'ar');
  assert.equal(load(['zh-CN']).pickLang(null), 'zh');
  assert.equal(load(['xx']).pickLang(null), 'en');
  assert.deepEqual([...load([]).RTL_LANGS], ['ar', 'ary']);
});
