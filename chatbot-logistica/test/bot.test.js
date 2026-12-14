// Ejecutar con: node --test chatbot-logistica/test/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const KNOWLEDGE = require("../knowledge.js");
const { createBot, parseNumber, normalize } = require("../bot.js");

const topicOf = (bot, q) => bot.reply(q).topic;

test("la base de conocimiento es coherente", () => {
  const ids = new Set();
  for (const e of KNOWLEDGE) {
    assert.ok(e.id && e.titulo && e.respuesta && e.claves.length, `entrada incompleta: ${e.id}`);
    assert.ok(!ids.has(e.id), `id repetido: ${e.id}`);
    ids.add(e.id);
  }
  for (const e of KNOWLEDGE) for (const v of e.ver || []) assert.ok(ids.has(v), `${e.id} enlaza a ${v}, que no existe`);
});

test("cada tema se encuentra por su propio título", () => {
  const bot = createBot(KNOWLEDGE);
  for (const e of KNOWLEDGE) assert.strictEqual(topicOf(bot, e.titulo), e.id, e.titulo);
});

test("entiende preguntas naturales, sin tildes y con erratas", () => {
  const bot = createBot(KNOWLEDGE);
  assert.strictEqual(topicOf(bot, "¿Qué es el OTIF?"), "otif");
  assert.strictEqual(topicOf(bot, "cuantas horas puede conducir un camionero al dia"), "tiempos-conduccion");
  assert.strictEqual(topicOf(bot, "TACOGRAFO"), "tacografo");
  assert.strictEqual(topicOf(bot, "explicame el pikcing por lotes"), "picking");
  assert.strictEqual(topicOf(bot, "diferencia entre fifo y fefo"), "fifo");
  assert.strictEqual(topicOf(bot, "que incoterm uso si vendo FOB"), "incoterms");
  assert.strictEqual(topicOf(bot, "medidas del palé europeo"), "pales");
  assert.strictEqual(topicOf(bot, "hola, ¿qué es el cross docking?"), "cross-docking");
});

test("charla básica y pregunta desconocida", () => {
  const bot = createBot(KNOWLEDGE);
  assert.match(bot.reply("hola").text, /asistente de logística/);
  assert.match(bot.reply("gracias").text, /De nada/);
  assert.match(bot.reply("receta de paella").text, /No tengo eso/);
  assert.match(bot.reply("temas").text, /Incoterms 2020/);
});

test("lee números con coma o punto", () => {
  assert.strictEqual(parseNumber("1.200"), 1200);
  assert.strictEqual(parseNumber("0,8 m"), 0.8);
  assert.strictEqual(parseNumber("1.200,5"), 1200.5);
  assert.strictEqual(parseNumber("unos 45 kg"), 45);
  assert.strictEqual(parseNumber("nada"), null);
  assert.strictEqual(normalize("Àéreo  ÑU"), "aereo nu");
});

test("calculadora de peso tasable", () => {
  const bot = createBot(KNOWLEDGE);
  bot.reply("calcular peso tasable");
  bot.reply("aéreo");
  for (const v of ["120", "80", "100", "1"]) bot.reply(v);
  const r = bot.reply("50"); // 0,96 m³ × 167 = 160,32 kg > 50 kg
  assert.match(r.text, /0,96 m³/);
  assert.match(r.text, /Peso tasable: \*\*160,32 kg\*\*/);
  assert.strictEqual(bot.inFlow, false);
});

test("calculadora EOQ y validación de entradas", () => {
  const bot = createBot(KNOWLEDGE);
  bot.reply("calcular EOQ");
  assert.match(bot.reply("cero").text, /Necesito un número/);
  bot.reply("10000"); bot.reply("50");
  const r = bot.reply("4"); // √(2·10000·50/4) = 500
  assert.match(r.text, /\*\*500 unidades\*\*/);
});

test("calculadoras de punto de pedido y OTIF, y cancelar", () => {
  const bot = createBot(KNOWLEDGE);
  bot.reply("calcular punto de pedido"); bot.reply("20"); bot.reply("5");
  assert.match(bot.reply("30").text, /\*\*130 unidades\*\*/);

  bot.reply("calcular OTIF"); bot.reply("200");
  assert.match(bot.reply("188").text, /\*\*94 %\*\*/);

  bot.reply("calcular OTIF"); bot.reply("10");
  assert.match(bot.reply("12").text, /no pueden ser más/);

  bot.reply("calcular EOQ");
  assert.match(bot.reply("cancelar").text, /cancelado/);
  assert.strictEqual(bot.inFlow, false);
});
