/*
 * Base de conocimiento del chatbot.
 *
 * Cada entrada:
 *   id        identificador único (sin espacios)
 *   titulo    lo que se muestra como tema
 *   claves    palabras o frases que lo identifican (sin preocuparse de tildes ni mayúsculas)
 *   respuesta texto que da el bot (admite **negrita** y saltos de línea)
 *   ver       (opcional) ids de temas relacionados que se ofrecen como botones
 *
 * Para añadir un tema: copia una entrada, cambia el id y rellena los campos.
 * La normativa cambia: contrasta con BOE y EUR-Lex antes de citarla en un trabajo.
 */
(function (root) {
  const KNOWLEDGE = [
    {
      id: "tiempos-conduccion",
      titulo: "Tiempos de conducción y descanso",
      claves: ["tiempos de conduccion", "tiempo de conduccion", "conduccion", "descanso", "pausa", "horas conducir",
        "561/2006", "descanso diario", "descanso semanal", "conducir horas", "jornada conductor"],
      respuesta:
        "**Reglamento (CE) 561/2006** (modificado por el Paquete de Movilidad, Reglamento (UE) 2020/1054):\n" +
        "• **Conducción diaria:** máx. 9 h; hasta 10 h dos veces por semana.\n" +
        "• **Semanal:** máx. 56 h. **Dos semanas seguidas:** máx. 90 h.\n" +
        "• **Pausa:** 45 min tras 4 h 30 de conducción (se puede dividir en 15 + 30 min, en ese orden).\n" +
        "• **Descanso diario:** 11 h (o 3 + 9 h fraccionado); reducido a 9 h máx. 3 veces entre descansos semanales.\n" +
        "• **Descanso semanal:** 45 h normal; reducido 24 h con compensación antes del final de la 3.ª semana.\n" +
        "En almacén lo notas en las citas de descarga: un chófer que agota sus horas en tu muelle no puede salir.",
      ver: ["tacografo", "cabotaje"]
    },
    {
      id: "tacografo",
      titulo: "Tacógrafo",
      claves: ["tacografo", "tarjeta conductor", "descarga tacografo", "165/2014", "tacografo inteligente", "disco tacografo"],
      respuesta:
        "Registra conducción, otros trabajos, disponibilidad y descanso. Marco: **Reglamento (UE) 165/2014**.\n" +
        "• Tipos: analógico (discos), digital e **inteligente** (v1 y v2, con posicionamiento GNSS y registro de pasos de frontera).\n" +
        "• En España, descarga de datos: **tarjeta del conductor cada 28 días** como máximo y **unidad del vehículo cada 90 días**.\n" +
        "• La empresa debe conservar los datos y ponerlos a disposición de la inspección.",
      ver: ["tiempos-conduccion"]
    },
    {
      id: "lott-rott",
      titulo: "LOTT y ROTT",
      claves: ["lott", "rott", "ley de ordenacion", "autorizacion de transporte", "tarjeta de transporte", "16/1987", "1211/1990"],
      respuesta:
        "• **LOTT:** Ley 16/1987, de Ordenación de los Transportes Terrestres.\n" +
        "• **ROTT:** su reglamento, Real Decreto 1211/1990.\n" +
        "Regulan el acceso a la profesión (competencia profesional, honorabilidad, capacidad financiera, establecimiento), " +
        "las **autorizaciones de transporte** (la «tarjeta»), el régimen sancionador y la figura del operador de transporte.\n" +
        "Los requisitos concretos dependen de la MMA del vehículo y del tipo de servicio: consúltalos en el BOE vigente.",
      ver: ["carta-porte", "tiempos-conduccion"]
    },
    {
      id: "cmr",
      titulo: "CMR (carta de porte internacional)",
      claves: ["cmr", "carta de porte internacional", "convenio cmr", "transporte internacional carretera"],
      respuesta:
        "**Convenio CMR** (Ginebra, 1956): contrato de transporte internacional de mercancías por carretera.\n" +
        "• Se emite en **3 originales**: remitente, el que acompaña a la mercancía (destinatario) y el porteador.\n" +
        "• Responsabilidad del porteador limitada a **8,33 DEG por kg** de peso bruto que falte o se dañe.\n" +
        "• En la recepción, si hay daños o faltas, se anotan **reservas** en la casilla correspondiente antes de firmar.",
      ver: ["recepcion", "carta-porte", "incoterms"]
    },
    {
      id: "carta-porte",
      titulo: "Documento de control / carta de porte nacional",
      claves: ["carta de porte", "documento de control", "transporte nacional", "albaran transporte", "2861/2012", "15/2009"],
      respuesta:
        "En transporte nacional por carretera se exige el **documento de control** (Orden FOM/2861/2012): " +
        "identifica cargador, transportista, destinatario, origen, destino, mercancía y peso.\n" +
        "El contrato se rige por la **Ley 15/2009** del contrato de transporte terrestre: " +
        "responsabilidad limitada a **1/3 del IPREM/día por kg** de mercancía perdida o dañada.",
      ver: ["cmr", "lott-rott"]
    },
    {
      id: "adr",
      titulo: "ADR (mercancías peligrosas)",
      claves: ["adr", "mercancias peligrosas", "mercancia peligrosa", "numero onu", "panel naranja", "consejero de seguridad"],
      respuesta:
        "**ADR:** acuerdo europeo para el transporte internacional de mercancías peligrosas por carretera (aplicable también en España al nacional).\n" +
        "• **9 clases** (1 explosivos, 2 gases, 3 líquidos inflamables… 9 materias diversas).\n" +
        "• **Panel naranja:** arriba el número de peligro, abajo el **número ONU**.\n" +
        "• Conductor con **certificado ADR**; empresa con **consejero de seguridad**.\n" +
        "En almacén: segregación por incompatibilidades y fichas de datos de seguridad a mano.",
      ver: ["cmr"]
    },
    {
      id: "incoterms",
      titulo: "Incoterms 2020",
      claves: ["incoterms", "incoterm", "exw", "fca", "cpt", "cip", "dap", "dpu", "ddp", "fas", "fob", "cfr", "cif",
        "quien paga el transporte", "transmision del riesgo"],
      respuesta:
        "**11 términos** de la Cámara de Comercio Internacional que reparten costes, riesgos y trámites entre vendedor y comprador.\n" +
        "• **Cualquier modo:** EXW, FCA, CPT, CIP, DAP, DPU, DDP.\n" +
        "• **Solo marítimo / fluvial:** FAS, FOB, CFR, CIF.\n" +
        "• Mínimo para el vendedor: **EXW**. Máximo: **DDP** (incluye aranceles).\n" +
        "• **CIP** exige seguro de cobertura amplia (cláusulas ICC A); **CIF**, mínima (ICC C).\n" +
        "No regulan la propiedad ni el pago: solo entrega, riesgos y costes.",
      ver: ["dua", "contenedores"]
    },
    {
      id: "dua",
      titulo: "DUA y aduanas",
      claves: ["dua", "aduana", "aduanas", "despacho aduanero", "documento unico administrativo", "taric", "arancel"],
      respuesta:
        "**DUA:** Documento Único Administrativo, la declaración aduanera de importación, exportación o tránsito con países terceros (no UE).\n" +
        "• La mercancía se clasifica con el código **TARIC** para saber el arancel y las medidas aplicables.\n" +
        "• Entre países de la UE no hay aduana: se declara en estadística **Intrastat** si se superan los umbrales.",
      ver: ["incoterms"]
    },
    {
      id: "cabotaje",
      titulo: "Cabotaje",
      claves: ["cabotaje", "1072/2009", "paquete de movilidad", "periodo de enfriamiento"],
      respuesta:
        "Transporte nacional hecho por un transportista de otro Estado miembro (Reglamento (CE) 1072/2009, modificado por el Reglamento (UE) 2020/1055).\n" +
        "• Tras un transporte internacional: **máx. 3 operaciones en 7 días**.\n" +
        "• Después, **4 días de «enfriamiento»** sin hacer cabotaje en ese país con el mismo vehículo.",
      ver: ["tiempos-conduccion"]
    },
    {
      id: "sga",
      titulo: "SGA / WMS",
      claves: ["sga", "wms", "sistema de gestion de almacen", "software almacen", "erp", "radiofrecuencia", "pistola"],
      respuesta:
        "**SGA (WMS):** software que controla las operaciones del almacén: recepción, ubicación, reposición, picking, expedición e inventario.\n" +
        "• Se conecta con el **ERP** (pedidos, compras, facturación).\n" +
        "• Trabaja con terminales de **radiofrecuencia**, códigos de barras/RFID, voz o pick-to-light.\n" +
        "• Asigna ubicaciones (fijas o caóticas) y ordena el recorrido de picking.",
      ver: ["picking", "ubicacion", "inventario"]
    },
    {
      id: "recepcion",
      titulo: "Recepción de mercancía",
      claves: ["recepcion", "recibir mercancia", "descarga", "albaran", "control de entrada", "discrepancia", "reservas"],
      respuesta:
        "Pasos habituales:\n" +
        "1. **Cita** y asignación de muelle.\n" +
        "2. **Descarga** y comprobación del estado (palés, film, golpes, temperatura si es frío).\n" +
        "3. **Control cuantitativo** (bultos y unidades frente a albarán y pedido) y **cualitativo** (lotes, caducidad, calidad).\n" +
        "4. Anotar **reservas** en el CMR o albarán si hay incidencias, con fotos.\n" +
        "5. Alta en el **SGA** y ubicación.",
      ver: ["cmr", "ubicacion", "sga"]
    },
    {
      id: "ubicacion",
      titulo: "Ubicación fija y caótica",
      claves: ["ubicacion", "ubicacion fija", "ubicacion caotica", "hueco libre", "slotting", "ubicar"],
      respuesta:
        "• **Fija:** cada referencia tiene su hueco. Fácil sin SGA, pero desaprovecha espacio.\n" +
        "• **Caótica (hueco libre):** la mercancía va donde hay hueco; mejor ocupación, pero **exige SGA**.\n" +
        "• **Slotting:** colocar las referencias de alta rotación (clase A) cerca de expedición y a la altura de la cintura.",
      ver: ["abc", "sga"]
    },
    {
      id: "picking",
      titulo: "Picking (preparación de pedidos)",
      claves: ["picking", "preparacion de pedidos", "preparar pedidos", "pick to light", "picking por voz",
        "picking por lotes", "picking por zonas", "oleadas"],
      respuesta:
        "Es la operación que más mano de obra consume (en torno al 50–60 % del coste del almacén).\n" +
        "• **Por pedido:** un operario, un pedido completo.\n" +
        "• **Por lotes (batch):** varios pedidos a la vez y luego se separan.\n" +
        "• **Por zonas:** cada operario cubre su zona.\n" +
        "• **Por oleadas:** se lanzan grupos de pedidos por hora de salida o ruta.\n" +
        "Tecnologías: RF, **voz**, **pick-to-light**, goods-to-person.",
      ver: ["packing", "kpi-almacen", "sga"]
    },
    {
      id: "packing",
      titulo: "Packing y embalaje",
      claves: ["packing", "embalaje", "empaquetar", "envase", "film", "etiquetado"],
      respuesta:
        "Tras el picking: verificar, embalar, pesar, etiquetar y consolidar para expedición.\n" +
        "• **Envase** (primario, en contacto con el producto), **embalaje** (secundario/terciario, para manipular y transportar).\n" +
        "• Etiqueta logística (p. ej. **GS1-128 / SSCC**) para trazar cada bulto o palé.",
      ver: ["pales", "picking"]
    },
    {
      id: "pales",
      titulo: "Palés",
      claves: ["pale", "pales", "palet", "palets", "europale", "pale europeo", "pale americano", "epal"],
      respuesta:
        "• **Europeo (EUR/EPAL):** 1200 × 800 mm. Caben **33** en un semirremolque estándar (13,6 m).\n" +
        "• **Universal / americano:** 1200 × 1000 mm. Caben **26** en el mismo semirremolque.\n" +
        "• Medio palé: 800 × 600 mm.\n" +
        "Revisa siempre tablas rotas y tacos antes de remontar.",
      ver: ["packing", "contenedores"]
    },
    {
      id: "fifo",
      titulo: "FIFO, FEFO y LIFO",
      claves: ["fifo", "fefo", "lifo", "primero en entrar", "caducidad", "rotacion de lotes", "salida de mercancia"],
      respuesta:
        "• **FIFO:** sale primero lo que entró primero. Lo normal en mercancía que envejece.\n" +
        "• **FEFO:** sale primero lo que **caduca** antes. Alimentación y farmacia.\n" +
        "• **LIFO:** sale primero lo último en entrar (p. ej. materiales a granel sin caducidad). " +
        "Ojo: en **valoración contable** de existencias, el LIFO no está admitido por el PGC español.",
      ver: ["inventario", "rotacion"]
    },
    {
      id: "abc",
      titulo: "Clasificación ABC",
      claves: ["abc", "clasificacion abc", "pareto", "80/20", "80 20"],
      respuesta:
        "Aplica el principio de **Pareto**:\n" +
        "• **A:** ~20 % de referencias, ~80 % del valor o movimiento. Control estricto y mejor ubicación.\n" +
        "• **B:** ~30 % de referencias, ~15 %.\n" +
        "• **C:** ~50 % de referencias, ~5 %.\n" +
        "Se puede hacer por valor de consumo o por número de líneas de picking.",
      ver: ["ubicacion", "inventario"]
    },
    {
      id: "inventario",
      titulo: "Inventario",
      claves: ["inventario", "recuento", "inventario ciclico", "inventario permanente", "exactitud de inventario", "descuadre"],
      respuesta:
        "• **Periódico (anual):** se para el almacén y se cuenta todo.\n" +
        "• **Permanente:** el sistema conoce el stock en cada momento.\n" +
        "• **Cíclico:** se cuenta un poco cada día (las A más a menudo), sin parar la operación.\n" +
        "KPI: **exactitud de inventario** = ubicaciones correctas / ubicaciones contadas × 100.",
      ver: ["abc", "kpi-almacen"]
    },
    {
      id: "stock-seguridad",
      titulo: "Stock de seguridad y punto de pedido",
      claves: ["stock de seguridad", "stock seguridad", "punto de pedido", "punto de reorden", "rotura de stock", "plazo de entrega"],
      respuesta:
        "• **Stock de seguridad (SS):** colchón para cubrir variaciones de demanda o plazo. Con nivel de servicio: " +
        "SS = Z × σ × √plazo (Z = 1,65 para un 95 %).\n" +
        "• **Punto de pedido** = demanda diaria × plazo de entrega (días) + SS.\n" +
        "Escribe **«calcular punto de pedido»** y te lo calculo paso a paso.",
      ver: ["eoq", "rotacion"]
    },
    {
      id: "eoq",
      titulo: "Lote económico (EOQ)",
      claves: ["eoq", "lote economico", "wilson", "cantidad economica de pedido", "cuanto pedir"],
      respuesta:
        "Fórmula de **Wilson**: **EOQ = √(2 × D × S / H)**\n" +
        "• D = demanda anual (unidades)\n• S = coste de emitir un pedido (€)\n• H = coste de almacenar una unidad un año (€)\n" +
        "Minimiza la suma de costes de pedido y de almacenaje.\n" +
        "Escribe **«calcular EOQ»** y te lo calculo.",
      ver: ["stock-seguridad"]
    },
    {
      id: "rotacion",
      titulo: "Rotación y cobertura de stock",
      claves: ["rotacion", "rotacion de stock", "indice de rotacion", "cobertura", "dias de stock", "stock medio"],
      respuesta:
        "• **Rotación** = coste de las ventas (o consumo) / stock medio. Cuantas más vueltas, menos dinero parado.\n" +
        "• **Cobertura (días)** = stock / consumo medio diario, o 365 / rotación.\n" +
        "Ejemplo: consumo 120.000 €/año y stock medio 20.000 € → rotación 6 → cobertura ≈ 61 días.",
      ver: ["kpi-almacen", "abc"]
    },
    {
      id: "otif",
      titulo: "OTIF",
      claves: ["otif", "on time in full", "nivel de servicio", "entregas a tiempo"],
      respuesta:
        "**OTIF (On Time In Full)** = pedidos entregados **a tiempo y completos** / pedidos totales × 100.\n" +
        "Un pedido que llega a tiempo pero incompleto **no cuenta**. Es uno de los KPI de servicio más exigentes.\n" +
        "Escribe **«calcular OTIF»** y te lo calculo.",
      ver: ["kpi-almacen"]
    },
    {
      id: "kpi-almacen",
      titulo: "KPIs de almacén",
      claves: ["kpi", "kpis", "indicadores", "productividad", "lineas por hora", "tasa de error", "indicador"],
      respuesta:
        "Los más usados:\n" +
        "• **Productividad de picking:** líneas (o unidades) por hora y operario.\n" +
        "• **Tasa de error de picking:** líneas erróneas / líneas preparadas × 100.\n" +
        "• **Exactitud de inventario.**\n" +
        "• **OTIF** y **plazo de servicio** (dock-to-stock en recepción, order cycle time en salida).\n" +
        "• **Ocupación** del almacén y **rotación**.",
      ver: ["otif", "rotacion", "inventario"]
    },
    {
      id: "cross-docking",
      titulo: "Cross-docking",
      claves: ["cross docking", "crossdocking", "cross-docking", "transito", "sin almacenar"],
      respuesta:
        "La mercancía entra por un muelle y sale por otro **sin almacenarse** (o menos de 24 h): se clasifica por destino y se reexpide.\n" +
        "Reduce stock y manipulaciones, pero exige sincronizar muy bien transportes y avisos de llegada (ASN).",
      ver: ["recepcion"]
    },
    {
      id: "logistica-inversa",
      titulo: "Logística inversa",
      claves: ["logistica inversa", "devoluciones", "devolucion", "retorno", "rma", "reciclaje envases"],
      respuesta:
        "Flujo de vuelta: **devoluciones**, retorno de envases y palés, reparaciones y residuos.\n" +
        "Pasos: autorización (RMA) → recepción → inspección → decisión (reubicar, reparar, reciclar, destruir).",
      ver: ["recepcion"]
    },
    {
      id: "cadena-frio",
      titulo: "Cadena de frío",
      claves: ["cadena de frio", "frio", "refrigerado", "congelado", "temperatura", "atp", "termografo"],
      respuesta:
        "Mantener la temperatura del producto en todo el recorrido.\n" +
        "• Refrigerado ~0–8 °C; congelado ≤ −18 °C (según producto).\n" +
        "• Vehículos homologados según el **acuerdo ATP**; registro con **termógrafo**.\n" +
        "• En recepción: comprobar temperatura antes de descargar y anotarla.",
      ver: ["recepcion", "fifo"]
    },
    {
      id: "manutencion",
      titulo: "Equipos de manutención",
      claves: ["carretilla", "carretillas", "transpale", "apilador", "retractil", "trilateral", "toro", "carnet carretillero", "carretillero"],
      respuesta:
        "• **Transpalé** (manual o eléctrico): mover palés a nivel de suelo.\n" +
        "• **Apilador:** eleva a poca altura.\n" +
        "• **Contrapesada:** carga y descarga de camiones, exterior.\n" +
        "• **Retráctil:** pasillos estrechos y alturas grandes.\n" +
        "• **Trilateral / bilateral:** pasillos muy estrechos.\n" +
        "Para manejarlas: **formación** teórico-práctica (RD 1215/1997; referencia UNE 58451) y autorización de la empresa.",
      ver: ["pales"]
    },
    {
      id: "contenedores",
      titulo: "Contenedores, FCL y LCL",
      claves: ["contenedor", "contenedores", "teu", "feu", "fcl", "lcl", "grupaje maritimo", "20 pies", "40 pies"],
      respuesta:
        "• **20' (1 TEU)** y **40' (2 TEU / 1 FEU)**; también 40' High Cube (más alto).\n" +
        "• **FCL:** contenedor completo para un cargador.\n" +
        "• **LCL:** grupaje, varios cargadores comparten contenedor; se cobra por **W/M** (1 t o 1 m³, lo que sea mayor).\n" +
        "Documento típico: **B/L** (conocimiento de embarque).",
      ver: ["peso-tasable", "incoterms"]
    },
    {
      id: "peso-tasable",
      titulo: "Peso tasable (volumétrico)",
      claves: ["peso tasable", "peso volumetrico", "peso facturable", "relacion peso volumen", "factor de estiba"],
      respuesta:
        "Se cobra por el **mayor** entre el peso real y el peso volumétrico.\n" +
        "Equivalencias habituales:\n" +
        "• **Aéreo:** 1 m³ = 167 kg (1:6000).\n" +
        "• **Carretera (grupaje):** 1 m³ = 333 kg (puede variar según transportista).\n" +
        "• **Marítimo LCL:** 1 m³ = 1000 kg (W/M).\n" +
        "Escribe **«calcular peso tasable»** y te lo calculo.",
      ver: ["contenedores"]
    }
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = KNOWLEDGE;
  else root.KNOWLEDGE = KNOWLEDGE;
})(typeof window !== "undefined" ? window : globalThis);
