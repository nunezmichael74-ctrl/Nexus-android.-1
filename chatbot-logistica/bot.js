/*
 * Motor del chatbot: funciona sin conexión.
 * 1. Conversación básica (saludo, gracias, ayuda…).
 * 2. Calculadoras guiadas (peso tasable, EOQ, punto de pedido, OTIF).
 * 3. Búsqueda en la base de conocimiento por palabras clave, tolerante a tildes y erratas.
 */
(function (root) {
  "use strict";

  // ---------- Texto ----------

  function normalize(text) {
    return String(text)
      .toLowerCase()
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9/.,\s-]/g, " ")
      .replace(/[-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const STOPWORDS = new Set((
    "a al algo como con cual cuales cuando de del el ella en es esa ese eso esta este esto la las le lo los " +
    "me mi mas muy no o para pero por que se si sin sobre su sus te tu un una uno unos unas y ya yo hay " +
    "dime explica explicame explicar sabes saber quiero queria podrias puedes significa significado " +
    "definicion define concepto entiendo funciona sirve ser son hola favor porfa vale ok"
  ).split(" "));

  function stem(word) {
    if (word.length > 4 && word.endsWith("es")) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith("s")) return word.slice(0, -1);
    return word;
  }

  function tokens(text) {
    return normalize(text)
      .replace(/[.,]/g, " ")
      .split(" ")
      .filter(w => w && !STOPWORDS.has(w))
      .map(stem);
  }

  function levenshtein(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let diag = prev[0];
      prev[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const tmp = prev[j];
        prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
        diag = tmp;
      }
    }
    return prev[b.length];
  }

  // Coincidencia de una palabra: exacta, o con una errata si la palabra es larga.
  function wordMatches(queryWord, keyWord) {
    if (queryWord === keyWord) return true;
    return keyWord.length >= 5 && queryWord.length >= 4 && levenshtein(queryWord, keyWord) <= 1;
  }

  // Lee un número escrito con coma o punto decimal («1.200,5», «0,8», «1200»).
  function parseNumber(text) {
    const m = normalize(text).match(/-?\d+(?:[.,]\d+)*/);
    if (!m) return null;
    let s = m[0];
    if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
    else if (s.includes(",")) s = s.replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function fmt(n, decimals = 2) {
    return n.toLocaleString("es-ES", { maximumFractionDigits: decimals });
  }

  // ---------- Calculadoras ----------

  const CALCULATORS = {
    "peso-tasable": {
      nombre: "peso tasable",
      disparadores: ["calcular peso tasable", "calcula peso tasable", "calcular peso volumetrico", "calculadora peso"],
      pasos: [
        { campo: "modo", pregunta: "¿Qué modo de transporte? (aéreo, carretera o marítimo)", opciones: ["Aéreo", "Carretera", "Marítimo"],
          leer: t => { const n = normalize(t);
            if (/aere|avion/.test(n)) return "aereo";
            if (/carret|camion|grupaje/.test(n)) return "carretera";
            if (/marit|barco|lcl/.test(n)) return "maritimo";
            return null; },
          error: "Responde aéreo, carretera o marítimo." },
        { campo: "largo", pregunta: "Largo del bulto en **cm**:", positivo: true },
        { campo: "ancho", pregunta: "Ancho en **cm**:", positivo: true },
        { campo: "alto", pregunta: "Alto en **cm**:", positivo: true },
        { campo: "bultos", pregunta: "¿Cuántos bultos iguales?", positivo: true },
        { campo: "peso", pregunta: "Peso real de **cada bulto** en kg:", positivo: true }
      ],
      calcular(v) {
        const factor = { aereo: 167, carretera: 333, maritimo: 1000 }[v.modo];
        const m3 = (v.largo * v.ancho * v.alto) / 1e6 * v.bultos;
        const volumetrico = m3 * factor;
        const real = v.peso * v.bultos;
        const tasable = Math.max(real, volumetrico);
        return `Volumen total: **${fmt(m3, 3)} m³**\n` +
          `Peso real: **${fmt(real)} kg** · Peso volumétrico (1 m³ = ${factor} kg): **${fmt(volumetrico)} kg**\n` +
          `➡ Peso tasable: **${fmt(tasable)} kg** (${tasable === real ? "manda el peso real" : "manda el volumen"}).` +
          (v.modo === "maritimo" ? `\nEn LCL se factura en W/M: **${fmt(Math.max(real / 1000, m3), 3)}** unidades de flete.` : "");
      }
    },
    "eoq": {
      nombre: "EOQ",
      disparadores: ["calcular eoq", "calcula eoq", "calcular lote economico", "calcula lote economico", "calculadora eoq"],
      pasos: [
        { campo: "D", pregunta: "Demanda **anual** en unidades:", positivo: true },
        { campo: "S", pregunta: "Coste de emitir **un pedido** (€):", positivo: true },
        { campo: "H", pregunta: "Coste de almacenar **una unidad durante un año** (€):", positivo: true }
      ],
      calcular(v) {
        const q = Math.sqrt(2 * v.D * v.S / v.H);
        const pedidos = v.D / q;
        const coste = pedidos * v.S + (q / 2) * v.H;
        return `EOQ = √(2 × ${fmt(v.D)} × ${fmt(v.S)} / ${fmt(v.H)}) = **${fmt(q, 0)} unidades** por pedido.\n` +
          `≈ **${fmt(pedidos, 1)} pedidos al año**, uno cada **${fmt(365 / pedidos, 0)} días**.\n` +
          `Coste anual de pedir + almacenar: **${fmt(coste)} €**.`;
      }
    },
    "punto-pedido": {
      nombre: "punto de pedido",
      disparadores: ["calcular punto de pedido", "calcula punto de pedido", "calcular stock de seguridad", "calcular punto de reorden"],
      pasos: [
        { campo: "demanda", pregunta: "Demanda **diaria** media (unidades):", positivo: true },
        { campo: "plazo", pregunta: "Plazo de entrega del proveedor (**días**):", positivo: true },
        { campo: "ss", pregunta: "Stock de seguridad (unidades). Si no tienes, escribe 0:", positivo: false }
      ],
      calcular(v) {
        const pp = v.demanda * v.plazo + v.ss;
        return `Punto de pedido = ${fmt(v.demanda)} × ${fmt(v.plazo)} + ${fmt(v.ss)} = **${fmt(pp, 0)} unidades**.\n` +
          "Cuando el stock baje de esa cifra, lanza el pedido.";
      }
    },
    "plazo-cim": {
      nombre: "plazo de entrega CIM",
      disparadores: ["calcular plazo cim", "calcula plazo cim", "calcular cim", "calcular plazo ferrocarril"],
      pasos: [
        { campo: "tipo", pregunta: "¿Vagón completo o carga fraccionada?", opciones: ["Vagón completo", "Carga fraccionada"],
          leer: t => { const n = normalize(t);
            if (/vagon|completo/.test(n)) return "vagon";
            if (/fraccion|grupaje/.test(n)) return "fraccionada";
            return null; },
          error: "Responde vagón completo o carga fraccionada." },
        { campo: "km", pregunta: "Distancia en **km**:", positivo: true }
      ],
      calcular(v) {
        const base = v.tipo === "vagon" ? 12 : 24;
        const tramo = v.tipo === "vagon" ? 400 : 200;
        const tramos = Math.ceil(v.km / tramo);
        const horas = base + tramos * 24;
        return `Plazo CIM (art. 16, sin pacto): ${base} h + ${tramos} × 24 h (${tramos} tramo${tramos === 1 ? "" : "s"} de ${tramo} km o fracción) = **${horas} h**` +
          ` (${fmt(horas / 24, 1)} días).`;
      }
    },
    "otif": {
      nombre: "OTIF",
      disparadores: ["calcular otif", "calcula otif", "calculadora otif"],
      pasos: [
        { campo: "total", pregunta: "¿Cuántos pedidos en total?", positivo: true },
        { campo: "ok", pregunta: "¿Cuántos llegaron **a tiempo y completos**?", positivo: false }
      ],
      validar: v => v.ok <= v.total ? null : "Los pedidos correctos no pueden ser más que el total.",
      calcular(v) {
        const otif = v.ok / v.total * 100;
        return `OTIF = ${fmt(v.ok, 0)} / ${fmt(v.total, 0)} × 100 = **${fmt(otif, 1)} %**.\n` +
          (otif >= 95 ? "Buen nivel de servicio." : "Por debajo del 95 % que suelen exigir los clientes: revisa retrasos y roturas.");
      }
    }
  };

  // ---------- Conversación ----------

  const SMALL_TALK = [
    { re: /^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)\b/,
      text: "¡Hola! Soy tu asistente de logística. Pregúntame por almacén, stock, KPIs, transporte o normativa." },
    { re: /\b(gracias|muchas gracias|genial|perfecto)\b/, text: "De nada. ¿Algo más?" },
    { re: /^(adios|hasta luego|chao|nos vemos)\b/, text: "¡Hasta luego! Suerte con el estudio." },
    { re: /\b(quien eres|que eres|como te llamas)\b/,
      text: "Soy un chatbot sin conexión: respondo con una base de conocimiento guardada en esta página y hago algunos cálculos." }
  ];

  const HELP_RE = /^(ayuda|help|temas|menu|que sabes|que puedes hacer|opciones|\?)$/;
  const CANCEL_RE = /\b(cancelar|cancela|salir|parar|olvidalo)\b/;

  function createBot(knowledge) {
    // Índice: cada clave (y el título) en forma normalizada y en tokens.
    const index = knowledge.map(entry => ({
      entry,
      keys: [entry.titulo, ...entry.claves].map(k => ({ norm: normalize(k), toks: tokens(k) }))
    }));
    const byId = Object.fromEntries(knowledge.map(e => [e.id, e]));

    let flow = null; // calculadora en curso: { calc, paso, valores }

    function score(query) {
      const qNorm = " " + normalize(query).replace(/[.,]/g, " ") + " ";
      const qToks = tokens(query);
      return index.map(({ entry, keys }) => {
        let best = 0;
        for (const k of keys) {
          if (!k.toks.length) continue;
          // Frase completa dentro de la pregunta: coincidencia fuerte.
          if (qNorm.includes(" " + k.norm + " ")) { best = Math.max(best, 10 + k.toks.length); continue; }
          // Si no, proporción de palabras de la clave presentes en la pregunta.
          const hits = k.toks.filter(kt => qToks.some(qt => wordMatches(qt, kt))).length;
          if (hits) best = Math.max(best, 8 * hits / k.toks.length + hits);
        }
        return { entry, score: best };
      }).filter(r => r.score > 0).sort((a, b) => b.score - a.score);
    }

    function startFlow(calc) {
      flow = { calc, paso: 0, valores: {} };
      return { text: `Vamos a calcular el **${calc.nombre}**. Escribe «cancelar» para salir.\n` + calc.pasos[0].pregunta, suggestions: calc.pasos[0].opciones || [] };
    }

    function continueFlow(input) {
      if (CANCEL_RE.test(normalize(input))) { flow = null; return { text: "Cálculo cancelado.", suggestions: ["Temas"] }; }
      const { calc } = flow;
      const paso = calc.pasos[flow.paso];
      let valor;
      if (paso.leer) {
        valor = paso.leer(input);
        if (valor == null) return { text: paso.error + "\n" + paso.pregunta, suggestions: paso.opciones || [] };
      } else {
        valor = parseNumber(input);
        if (valor == null || valor < 0 || (paso.positivo && valor === 0)) {
          return { text: `Necesito un número${paso.positivo ? " mayor que 0" : ""}.\n` + paso.pregunta, suggestions: [] };
        }
      }
      flow.valores[paso.campo] = valor;
      flow.paso++;
      if (flow.paso < calc.pasos.length) {
        const siguiente = calc.pasos[flow.paso];
        return { text: siguiente.pregunta, suggestions: siguiente.opciones || [] };
      }

      const valores = flow.valores;
      flow = null;
      const error = calc.validar && calc.validar(valores);
      if (error) return { text: error + " Vuelve a intentarlo.", suggestions: [] };
      return { text: calc.calcular(valores), suggestions: ["Temas"] };
    }

    function topicsText() {
      return "Puedo explicarte estos temas:\n" + knowledge.map(e => "• " + e.titulo).join("\n") +
        "\n\nY calcular: peso tasable, EOQ, punto de pedido, OTIF y plazo CIM (escribe «calcular …»).";
    }

    function reply(input) {
      const text = String(input || "").trim();
      if (!text) return { text: "Escribe una pregunta.", suggestions: [] };
      if (flow) return continueFlow(text);

      const n = normalize(text);
      if (HELP_RE.test(n)) return { text: topicsText(), suggestions: ["Calcular peso tasable", "Calcular EOQ", "Calcular OTIF"] };

      for (const calc of Object.values(CALCULATORS)) {
        if (calc.disparadores.some(d => n.includes(d))) return startFlow(calc);
      }
      if (/\bcalcul/.test(n)) {
        return { text: "¿Qué quieres calcular?", suggestions: ["Calcular peso tasable", "Calcular EOQ", "Calcular punto de pedido", "Calcular OTIF", "Calcular plazo CIM"] };
      }

      const results = score(text);
      const top = results[0];
      if (!top || top.score < 4) {
        const talk = SMALL_TALK.find(s => s.re.test(n));
        if (talk) return { text: talk.text, suggestions: ["Temas"] };
        return {
          text: "No tengo eso en mis apuntes. Prueba con otras palabras o escribe «temas» para ver lo que sé.",
          suggestions: results.slice(0, 3).map(r => r.entry.titulo).concat("Temas")
        };
      }
      const related = (top.entry.ver || []).map(id => byId[id]).filter(Boolean).map(e => e.titulo);
      // Si otro tema empata casi, ofrécelo también.
      const close = results.slice(1, 3).filter(r => r.score >= top.score * 0.9).map(r => r.entry.titulo);
      const suggestions = [...new Set([...close, ...related])].slice(0, 4);
      return { text: `**${top.entry.titulo}**\n` + top.entry.respuesta, suggestions, topic: top.entry.id };
    }

    return { reply, score, get inFlow() { return flow !== null; } };
  }

  const api = { createBot, normalize, tokens, parseNumber, levenshtein, CALCULATORS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ChatBot = api;
})(typeof window !== "undefined" ? window : globalThis);
