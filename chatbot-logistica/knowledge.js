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
      ver: ["recepcion", "carta-porte-cim", "carta-porte", "juntas-arbitrales"]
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
      ver: ["cmr", "carta-porte-cim", "juntas-arbitrales"]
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
      ver: ["documentos-ci", "dua", "demurrage"]
    },
    {
      id: "dua",
      titulo: "DUA y aduanas",
      claves: ["dua", "documento unico administrativo", "declaracion aduanera"],
      respuesta:
        "**DUA:** Documento Único Administrativo, la declaración aduanera de importación, exportación o tránsito con países terceros (no UE).\n" +
        "• La mercancía se clasifica con el código **TARIC** para saber el arancel y las medidas aplicables.\n" +
        "• Entre países de la UE no hay aduana: se declara en estadística **Intrastat** si se superan los umbrales.",
      ver: ["taric", "despacho-aduanero", "intrastat"]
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
      claves: ["stock de seguridad", "stock seguridad", "punto de pedido", "punto de reorden", "rotura de stock", "plazo de entrega",
        "nivel de servicio", "factor z", "desviacion tipica"],
      respuesta:
        "**Stock de seguridad (SS):** colchón contra la variación de la demanda (σd) o del plazo del proveedor (σL), según el **nivel de servicio** (factor z).\n" +
        "• Demanda variable, plazo fijo: **SS = z · σd · √L**\n" +
        "• Demanda fija, plazo variable: **SS = z · d · σL**\n" +
        "• Ambas variables: **SS = z · √(L · σd² + d² · σL²)**\n" +
        "• **Punto de pedido = d · L + SS**\n" +
        "Factor z: 90 % → 1,28 · 95 % → 1,65 · 97,5 % → 1,96 · 98 % → 2,05 · 99 % → 2,33.\n" +
        "Ideas clave: el SS crece con √L, no en proporción al plazo; pasar del 95 % al 99 % lo sube un 41 % (diferencia el servicio con el **ABC**); " +
        "el pedido se lanza con la **posición de inventario** (físico + pendiente de recibir − reservas).\n" +
        "Ejemplo: d = 40, σd = 8, L = 9 días, 95 % → SS = 1,65 · 8 · 3 ≈ 40; PP = 360 + 40 = 400.\n" +
        "Escribe **«calcular punto de pedido»** y te lo calculo paso a paso.",
      ver: ["eoq", "abc", "rotacion"]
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
      claves: ["otif", "on time in full", "entregas a tiempo", "pedidos a tiempo"],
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
      claves: ["contenedor", "contenedores", "teu", "feu", "fcl", "lcl", "fcl y lcl", "grupaje maritimo", "20 pies", "40 pies",
        "baf", "caf", "thc", "vgm", "solas", "recargos maritimos"],
      respuesta:
        "• **20' (1 TEU)** y **40' (2 TEU / 1 FEU)**; también 40' High Cube (más alto).\n" +
        "• **FCL:** contenedor completo para un cargador.\n" +
        "• **LCL:** grupaje, varios cargadores comparten contenedor; se cobra por **W/M** (1 t o 1 m³, lo que sea mayor).\n" +
        "• **Cómo decidir:** calcula el volumen de equilibrio (gastos fijos LCL + coste por W/M × X = coste FCL); cerca del equilibrio suele compensar el FCL. " +
        "Compara también gastos en destino (DTHC, desconsolidación, demurrage).\n" +
        "• **Recargos:** BAF (combustible), CAF (divisa), THC (terminal), PSS (temporada alta) y EU ETS (emisiones, desde 2024).\n" +
        "• **SOLAS** exige la masa bruta verificada (**VGM**) del contenedor antes de embarcar.\n" +
        "Documento típico: **B/L** (conocimiento de embarque).",
      ver: ["unidad-wm", "bl", "demurrage"]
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
        "Ejemplo aéreo: caja de 0,5 m³ y 60 kg → 0,5 × 167 = 83,5 kg tasables.\n" +
        "Recargos aéreos sobre el peso tasable: **FSC** (combustible) e **IRC** (seguridad); el ad valorem va por valor.\n" +
        "Escribe **«calcular peso tasable»** y te lo calculo.",
      ver: ["tarifas-aereas", "unidad-wm"]
    },
    // ---------- Apuntes de la FP (curso 2026-27) ----------
    {
      id: "bl",
      titulo: "Conocimiento de embarque (B/L)",
      claves: ["conocimiento de embarque", "b/l", "bl", "bill of lading", "master b/l", "house b/l", "sea waybill", "shipped on board"],
      respuesta:
        "Documento que emite la naviera (o su agente) al recibir o cargar la mercancía. Central en el marítimo de línea regular.\n" +
        "**Tres funciones:** recibo de la mercancía, prueba del contrato de transporte y **título representativo** " +
        "(quien tiene el original la retira). Esto lo diferencia del CMR y de la carta CIM.\n" +
        "**Tipos:**\n" +
        "• Por destinatario: nominativo, **a la orden** (endosable, el habitual con crédito documentario) o al portador.\n" +
        "• Por momento: **shipped on board** (el que piden los bancos) o received for shipment.\n" +
        "• Por estado: limpio o con reservas (claused); con reservas el banco suele rechazarlo.\n" +
        "• Por emisor: **Master B/L** (naviera) y **House B/L** (transitario o NVOCC en grupaje).\n" +
        "• **Sea Waybill:** no es título; agiliza la entrega.\n" +
        "Marco: Ley 14/2014 de Navegación Marítima y Reglas de La Haya-Visby.\n" +
        "En almacén: en grupaje, la orden de recepción del SGA lleva el número del House B/L. Con daños: fotos de precinto y estiba, " +
        "cuarentena, reservas concretas y aviso escrito (daño no aparente: **3 días**).",
      ver: ["contenedores", "documentos-ci", "demurrage"]
    },
    {
      id: "unidad-wm",
      titulo: "Unidad W/M",
      claves: ["w/m", "wm", "weight or measurement", "tonelada flete", "flete lcl", "unidad de flete"],
      respuesta:
        "**Weight or Measurement:** unidad de facturación del flete marítimo LCL. Equivalencia 1 t = 1 m³; se cobra por la mayor.\n" +
        "• **W/M facturable = máximo (peso en t ; volumen en m³)**\n" +
        "• Flete LCL = W/M × tarifa + recargos por W/M + gastos fijos.\n" +
        "Ejemplos: 2.400 kg y 6,5 m³ → 6,5 W/M (voluminosa). 7.800 kg y 6,5 m³ → 7,8 W/M (densa).\n" +
        "Mide el **palé montado** (con la madera), no la caja: el CFS medirá el bulto real.",
      ver: ["contenedores", "peso-tasable"]
    },
    {
      id: "demurrage",
      titulo: "Demurrage y detention",
      claves: ["demurrage", "detention", "sobreestadia", "free time", "dias libres contenedor"],
      respuesta:
        "Penalizaciones de la naviera por retener el contenedor más allá de los días libres (**free time**).\n" +
        "• **Demurrage (sobreestadía):** el contenedor sigue en la terminal portuaria.\n" +
        "• **Detention:** ya salió de la terminal y no se ha devuelto vacío a tiempo.\n" +
        "**Quién paga:** depende de quién contrata el flete principal según el Incoterm (con FOB, los costes en destino son del comprador, salvo causa imputable a otro).\n" +
        "**Qué hacer:** revisar free time y tarifas por tramos, recalcular la factura día a día, identificar la causa y repercutirla. " +
        "Prevenir con checklist documental, levante aduanero anticipado y ventana de descarga reservada.",
      ver: ["contenedores", "incoterms", "despacho-aduanero"]
    },
    {
      id: "granel-fio",
      titulo: "Términos de carga a granel (FIO)",
      claves: ["fio", "fios", "fiost", "free in", "free out", "liner terms", "granel", "trimado", "fletamento"],
      respuesta:
        "Indican quién paga carga, descarga y estiba en el marítimo a granel.\n" +
        "• **Liner terms:** la naviera carga, descarga, estiba y desestiba.\n" +
        "• **FI (Free In):** carga el cliente; descarga la naviera.\n" +
        "• **FO (Free Out):** carga la naviera; descarga el cliente.\n" +
        "• **FIO:** carga y descarga a cargo del cliente.\n" +
        "• **FIOS:** FIO + estiba del cliente. **FIOST:** FIOS + trimado (nivelar el granel).\n" +
        "Truco: «free» = libre de gastos **para la naviera**; esa operación la paga el cliente.",
      ver: ["contenedores", "incoterms"]
    },
    {
      id: "tarifas-aereas",
      titulo: "Tarifas aéreas de carga",
      claves: ["tarifa aerea", "tarifas aereas", "flete aereo", "carga aerea", "awb", "handling", "uld", "tarifa minima"],
      respuesta:
        "Tarifa aérea = flete entre aeropuertos + **handling** en origen y destino.\n" +
        "**Carga general:** mínima (cubre los gastos de despacho), normal (< 45 kg) y por cantidad (> 45 kg, más barata por kg).\n" +
        "**Preferenciales:** específica (la más baja, para fomentar un tráfico), por **ULD** (peso pivote y overpivot), gubernamental y clasificada.\n" +
        "**Especializadas:** chárter, express y puerta a puerta.\n" +
        "**Gastos locales:** pre-transporte al aeropuerto, handling en terminal, emisión del **AWB**, aduanas y tasa de seguridad " +
        "(más baja si la carga es conocida).\n" +
        "Mercancía peligrosa: recargo sobre el flete (25 % en los apuntes).",
      ver: ["peso-tasable", "expedidor-conocido", "organismos-aereos"]
    },
    {
      id: "expedidor-conocido",
      titulo: "Expedidor conocido",
      claves: ["expedidor conocido", "carga conocida", "carga desconocida", "300/2008", "seguridad carga aerea", "agente acreditado"],
      respuesta:
        "Figura de seguridad de la carga aérea (**Reglamento (CE) 300/2008**): solo se embarca mercancía con controles de seguridad.\n" +
        "• **Carga conocida:** la seguridad se garantiza en la cadena desde el expedidor.\n" +
        "• **Carga desconocida:** se inspecciona en el aeropuerto (más tiempo y coste).\n" +
        "Requisitos: seguridad física de las instalaciones, control del personal y documental, y protección de la carga hasta la entrega. Lo valida un **agente acreditado**.\n" +
        "Ventajas: sin inspección en aeropuerto, menos tasas y salida más rápida.",
      ver: ["tarifas-aereas", "organismos-aereos"]
    },
    {
      id: "organismos-aereos",
      titulo: "Organismos del transporte aéreo",
      claves: ["aesa", "enaire", "aena", "senasa", "oaci", "easa", "eurocontrol", "iata", "organismos aereos", "convenio de montreal", "reclamacion aerea"],
      respuesta:
        "**España:** AESA (supervisa y sanciona), ENAIRE (navegación y espacio aéreo), AENA (aeropuertos), SENASA (asistencia técnica).\n" +
        "**Internacionales:** OACI (ONU, Convenio de Chicago 1944), EASA (seguridad aérea europea), EUROCONTROL (red de tráfico europea), " +
        "IATA (aerolíneas; un agente IATA puede emitir el AWB).\n" +
        "**Reclamaciones de carga (Convenio de Montreal, 1999):** daño no aparente **14 días**, retraso **21 días**, acción judicial **2 años**.",
      ver: ["tarifas-aereas", "expedidor-conocido"]
    },
    {
      id: "carta-porte-cim",
      titulo: "Carta de porte CIM (ferrocarril)",
      claves: ["cim", "carta de porte cim", "cotif", "otif ferrocarril", "e-cim", "smgs", "ferrocarril internacional", "plazo de entrega cim"],
      respuesta:
        "Contrato de transporte internacional por ferrocarril: **Reglas CIM** (apéndice B del **COTIF**, gestionado por la OTIF).\n" +
        "• Se aplica con toma a cargo y entrega en dos Estados del COTIF. Un tren interior va por la Ley 15/2009.\n" +
        "• Prueba el contrato; puede ser electrónica (e-CIM). **No es título valor** (no se endosa como el B/L).\n" +
        "• Responsabilidad: hasta **17 DEG/kg** (más del doble que el CMR). Retraso: hasta 4 veces el precio del transporte.\n" +
        "**Plazo de entrega sin pacto (art. 16):**\n" +
        "• Vagón completo: 12 h + 24 h por cada 400 km o fracción.\n" +
        "• Carga fraccionada: 24 h + 24 h por cada 200 km o fracción.\n" +
        "Ejemplo: 650 km en vagón completo = 12 + 2 × 24 = **60 h**. Escribe **«calcular plazo CIM»**.\n" +
        "Recepción con precinto distinto o faltas: no firmar conforme, fotos, acta de constatación y reservas concretas.",
      ver: ["tren-mercancias", "cmr", "juntas-arbitrales"]
    },
    {
      id: "tren-mercancias",
      titulo: "Servicios de tren de mercancías",
      claves: ["tren completo", "vagon completo", "carga fraccionada", "ferroutage", "piggyback", "canguro", "ro-ro", "lo-lo",
        "ancho de via", "transporte combinado", "tren de mercancias", "ferrocarril"],
      respuesta:
        "**Según la mercancía:** tren completo (el cliente decide origen, destino y horario), vagón completo (en trenes regulares) y carga fraccionada (grupaje).\n" +
        "**Explotación:** régimen regular (horarios fijos) o facultativo (pactado, tipo chárter).\n" +
        "**Combinado carretera–ferrocarril:** ferroutage (camión entero) y piggyback o canguro (solo el semirremolque).\n" +
        "**Ferrocarril–mar:** RO-RO (rodante) y LO-LO (con grúa).\n" +
        "**Ancho de vía:** ibérico 1.668 mm y estándar 1.435 mm; el cambio condiciona las rutas hacia Francia.",
      ver: ["carta-porte-cim"]
    },
    {
      id: "juntas-arbitrales",
      titulo: "Juntas Arbitrales de Transporte",
      claves: ["junta arbitral", "juntas arbitrales", "arbitraje transporte", "reclamacion transporte", "conflicto transporte"],
      respuesta:
        "Órganos autonómicos que resuelven conflictos del contrato de transporte terrestre: rápido, gratuito y sin abogado ni procurador.\n" +
        "• **Hasta 15.000 €:** se presume la sumisión a la Junta, salvo exclusión expresa antes de iniciar el transporte.\n" +
        "• **Más de 15.000 €:** solo si ambas partes lo pactan.\n" +
        "• Cubren también multimodales con al menos un tramo terrestre.",
      ver: ["cmr", "carta-porte", "carta-porte-cim"]
    },
    {
      id: "taric",
      titulo: "Código TARIC",
      claves: ["taric", "codigo taric", "arancel", "aranceles", "sistema armonizado", "nomenclatura combinada", "clasificacion arancelaria"],
      respuesta:
        "Código de clasificación arancelaria en la UE, por capas:\n" +
        "• **6 dígitos:** Sistema Armonizado (mundial).\n" +
        "• **8 dígitos:** Nomenclatura Combinada (UE); es el que se usa en Intrastat.\n" +
        "• **10 dígitos:** TARIC, con las medidas comunitarias (aranceles, cuotas, antidumping).\n" +
        "Determina aranceles y requisitos de importación y se declara en el DUA.",
      ver: ["dua", "intrastat", "despacho-aduanero"]
    },
    {
      id: "intrastat",
      titulo: "Intrastat",
      claves: ["intrastat", "intracomunitario", "comercio intracomunitario", "vies", "estadistica intercambios"],
      respuesta:
        "Declaración **estadística** de intercambios de mercancías entre Estados de la UE (sustituye al DUA a efectos estadísticos).\n" +
        "• Declaran quienes superan el umbral anual de introducciones o expediciones (en los apuntes, **400.000 €**; comprueba el vigente en la AEAT).\n" +
        "• Plazo: hasta el **día 12** del mes siguiente.\n" +
        "• Tipos: normal, sin operaciones, rectificativa y anulativa.\n" +
        "Ojo: Canarias no va en Intrastat con el resto de la UE; Ceuta y Melilla están fuera del territorio aduanero. " +
        "Para operar con la UE hay que estar en el censo **VIES**.",
      ver: ["taric", "dua"]
    },
    {
      id: "despacho-aduanero",
      titulo: "Despacho aduanero y canales",
      claves: ["despacho aduanero", "despacho de aduanas", "aduana", "aduanas", "canal verde", "canal rojo", "canal naranja", "canal amarillo",
        "valor en aduana", "codigo aduanero", "cau", "cuaderno ata", "levante"],
      respuesta:
        "Trámites para asignar a la mercancía un régimen (exportación, importación, tránsito). Marco: **Código Aduanero de la Unión** (CAU, desde 2016).\n" +
        "**Canales tras presentar el DUA:**\n" +
        "• **Verde:** levante automático.\n• **Naranja:** revisión documental.\n" +
        "• **Amarillo:** falta un control fitosanitario o veterinario.\n• **Rojo:** inspección física.\n" +
        "**Valor en aduana:** valor de transacción + transporte y seguro hasta la entrada en la UE. Es la base de aranceles e IVA de importación.\n" +
        "Regímenes útiles: exportación/importación temporal y **cuaderno ATA** para muestras y ferias (no vale para alimentos).",
      ver: ["dua", "taric", "documentos-ci"]
    },
    {
      id: "documentos-ci",
      titulo: "Documentos del comercio internacional",
      claves: ["documentos comercio internacional", "factura comercial", "factura proforma", "packing list", "certificado de origen",
        "eur.1", "atr", "fbl", "cuaderno tir", "tir", "documentacion exportacion"],
      respuesta:
        "**Comerciales:** factura proforma (oferta, sin validez fiscal), **factura comercial** (imprescindible en aduana), **packing list** " +
        "(bultos, pesos y medidas) y **certificado de origen** (Cámara de Comercio; preferencias con EUR.1, ATR con Turquía).\n" +
        "**Transporte:** marítimo B/L · aéreo AWB · carretera CMR · ferrocarril CIM · multimodal **FBL** (transitario FIATA). " +
        "**Cuaderno TIR:** tránsito por carretera con precinto aduanero sin controles intermedios.\n" +
        "**Aduaneros:** DUA y controles (SOIVRE, fitosanitarios, CITES) según la mercancía.\n" +
        "Quién gestiona cada uno lo marca el **Incoterm** pactado.",
      ver: ["incoterms", "bl", "despacho-aduanero"]
    },
    {
      id: "cps",
      titulo: "Sistema ciberfísico (CPS)",
      claves: ["sistema ciberfisico", "ciberfisico", "cps", "industria 4.0", "iot", "internet de las cosas", "sensores", "capas ciberfisico", "capa de percepcion",
        "capa de transmision", "capa de aplicacion", "mqtt", "opc ua", "scada", "digitalizacion"],
      respuesta:
        "Une el mundo físico (máquinas, sensores, actuadores) con el digital (software que procesa datos y decide). " +
        "Puede analizar datos, detectar anomalías, autoconfigurarse y optimizarse.\n" +
        "**Capas:**\n" +
        "1. **Percepción:** sensores (temperatura, humedad, presión, posición, luz).\n" +
        "2. **Transmisión:** red cableada o inalámbrica (Wi-Fi, Bluetooth, Zigbee, LTE, 5G); protocolos MQTT, CoAP, OPC UA, HTTP; " +
        "seguridad, latencia, ancho de banda y confiabilidad.\n" +
        "3. **Aplicación:** procesa (algoritmos, IA), guarda históricos y ordena a los actuadores; interfaces como paneles, apps o SCADA.\n" +
        "Ejemplo de almacén: un sensor detecta calor en la cámara de frío, el sistema activa la refrigeración y lanza una alerta en el SGA.",
      ver: ["sga", "cadena-frio"]
    },
    {
      id: "bases-cotizacion",
      titulo: "Bases de cotización (CC y CP)",
      claves: ["base de cotizacion", "bases de cotizacion", "contingencias comunes", "contingencias profesionales", "prorrata pagas", "nomina"],
      respuesta:
        "Remuneración mensual sobre la que se aplican los tipos (art. 147 LGSS): salario y pluses + **prorrata de las pagas extra**.\n" +
        "• **Base CC (contingencias comunes):** sin horas extra. Cotizan CC y MEI.\n" +
        "• **Base CP (contingencias profesionales):** CC + horas extra. Cotizan desempleo, formación profesional, FOGASA y AT/EP.\n" +
        "Excluidas: dietas y locomoción dentro de los límites, indemnizaciones y prestaciones de la Seguridad Social.\n" +
        "Ejemplo: salario 1.400 € + pluses 200 € + 2 pagas de 1.400 € → base CC = 1.600 + 233,33 = **1.833,33 €**. Con 75 € de horas extra, base CP = **1.908,33 €**.",
      ver: ["cotizacion-2026"]
    },
    {
      id: "cotizacion-2026",
      titulo: "Cotización del trabajador 2026",
      claves: ["cotizacion", "cotizacion trabajador", "tipos de cotizacion", "seguridad social", "mei", "desempleo", "horas extra", "retencion nomina"],
      respuesta:
        "Tipos a cargo del trabajador en el Régimen General en 2026, según tus apuntes (verifícalos en seg-social.es):\n" +
        "• Contingencias comunes: **4,70 %** (base CC).\n" +
        "• MEI: **0,15 %** (base CC; empresa 0,75 %).\n" +
        "• Desempleo: **1,55 %** indefinido o **1,60 %** temporal (base CP).\n" +
        "• Formación profesional: **0,10 %** (base CP).\n" +
        "• Horas extra: 4,70 % (2 % si son de fuerza mayor) sobre su importe.\n" +
        "Regla rápida: un indefinido aporta **6,50 %** de su base. Las horas extra deben figurar como tales (límite 80 h/año, art. 35 ET). " +
        "Si la base no incluye pluses y prorrata: informe de bases de la TGSS, reclamación a RR. HH. y, si no se corrige, Inspección de Trabajo.",
      ver: ["bases-cotizacion"]
    }
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = KNOWLEDGE;
  else root.KNOWLEDGE = KNOWLEDGE;
})(typeof window !== "undefined" ? window : globalThis);
