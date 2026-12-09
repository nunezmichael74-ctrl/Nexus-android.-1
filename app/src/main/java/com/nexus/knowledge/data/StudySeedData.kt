package com.nexus.knowledge.data

/**
 * Notas de estudio de la FP de Transporte y Logística (iLERNA, curso 2026-27), redactadas a
 * partir de los apuntes y guías de repaso propios del usuario guardados en Google Drive.
 * Son resúmenes, no copias del material del centro. Las cifras legales (tipos de cotización,
 * umbrales, límites de indemnización) cambian: contrastarlas con BOE, AEAT, Seguridad Social
 * u OTIF antes de usarlas en un trabajo.
 */
object StudySeedData {
    private const val MARITIMO = "Transporte marítimo"
    private const val AEREO = "Transporte aéreo"
    private const val FERROVIARIO = "Transporte ferroviario"
    private const val TRANSPORTE = "Transporte"
    private const val COMERCIO = "Comercio internacional"
    private const val STOCK = "Gestión de stock"
    private const val DIGITAL = "Digitalización"
    private const val EMPLEO = "Empleabilidad"

    private fun concept(title: String, category: String, tags: String, content: String) =
        Note(title = title, category = category, tags = tags, content = content.trimIndent(), isConcept = true)

    val notes: List<Note> = listOf(
        // ---------- Transporte marítimo (M19 · RA6) ----------
        concept(
            "Conocimiento de embarque (B/L)", MARITIMO, "M19, documentos, naviera",
            """
            Bill of Lading: documento que emite la naviera (porteador) o su agente al recibir o cargar la mercancía. Es el documento central del transporte marítimo de línea regular.
            ## Tres funciones
            - Recibo: acredita cantidad, marcas y estado aparente de la mercancía.
            - Prueba del contrato de transporte: puertos, flete y cláusulas.
            - Título representativo: quien tiene el original retira la mercancía en destino. Es lo que lo diferencia del [[CMR]] y de la [[Carta de porte CIM]].
            ## Tipos
            - Por destinatario: nominativo, a la orden (endosable, el habitual con crédito documentario) o al portador.
            - Por momento: shipped on board (lo que exigen los bancos) o received for shipment.
            - Por estado: limpio o con reservas (claused); con reservas el banco suele rechazarlo.
            - Por emisor: Master B/L (naviera) y House B/L (transitario o NVOCC en grupaje, ver [[FCL y LCL]]).
            - Sea Waybill: no es título de la mercancía; agiliza la entrega.
            ## Marco legal
            - Ley 14/2014 de Navegación Marítima y Reglas de La Haya-Visby.
            ## En el almacén
            - En un grupaje, la orden de recepción del [[SGA / WMS]] debe llevar el número del House B/L.
            - Con daños: fotos del precinto y la estiba antes de descargar, cuarentena, reservas concretas en el albarán y aviso escrito. Daño no aparente bajo La Haya-Visby: 3 días.
            """,
        ),
        concept(
            "FCL y LCL", MARITIMO, "M19, contenedor, flete",
            """
            Las dos formas de contratar un contenedor.
            ## FCL (Full Container Load)
            - Un solo cargador contrata el contenedor entero (20', 40', 40' HC) y paga una tarifa fija por contenedor, lo llene o no.
            - Menos manipulación, menos riesgo de daño y tránsito más rápido.
            ## LCL (Less than Container Load)
            - Grupaje: un consolidador (transitario o NVOCC) junta cargas de varios clientes en su almacén CFS.
            - Se factura por [[Unidad W/M]]. Añade gastos CFS, días de tránsito y manipulaciones.
            ## Cómo decidir
            - Calcula el coste de ambas ofertas y el volumen de equilibrio: gastos fijos LCL + coste por W/M × X = coste total FCL.
            - Cerca del equilibrio suele compensar el FCL: menos manipulación y hueco para crecer.
            - Compara también los gastos en destino (DTHC, desconsolidación, [[Demurrage y detention]]).
            ## Recargos habituales
            - BAF (combustible), CAF (divisa), THC (terminal), PSS (temporada alta) y recargo EU ETS (emisiones, desde 2024).
            - SOLAS exige la masa bruta verificada (VGM) del contenedor antes de embarcar.
            """,
        ),
        concept(
            "Unidad W/M", MARITIMO, "M19, flete, cálculo",
            """
            Weight or Measurement: unidad de facturación del flete marítimo LCL. Se compara peso y volumen con la equivalencia 1 tonelada = 1 m³ y se cobra por la mayor (tonelada flete).
            ## Fórmula
            - W/M facturable = máximo (peso en t ; volumen en m³).
            - Flete LCL = W/M × tarifa + recargos por W/M + gastos fijos.
            ## Ejemplos
            - 2.400 kg y 6,5 m³: se facturan 6,5 W/M (carga voluminosa).
            - 7.800 kg y 6,5 m³: se facturan 7,8 W/M (carga densa).
            ## En la práctica
            - Mide el palé montado (incluido el palé de madera), no la caja: el CFS medirá el bulto real.
            - Cada modo tiene su factor de conversión: ver [[Peso tasable]]. No los mezcles.
            """,
        ),
        concept(
            "Demurrage y detention", MARITIMO, "M19, contenedor, costes",
            """
            Penalizaciones de la naviera por retener el contenedor más allá de los días libres (free time).
            ## Diferencia
            - Demurrage (sobreestadía): el contenedor sigue en la terminal portuaria.
            - Detention: el contenedor ya salió de la terminal y no se ha devuelto vacío a tiempo.
            ## Quién paga
            - Depende de quién contrata el flete principal según los [[Incoterms 2020]]: con FOB los costes en destino son del comprador, salvo causa imputable a otro.
            ## Qué hacer
            - Revisar el free time y las tarifas por tramos del contrato y recalcular la factura día a día.
            - Identificar la causa (por ejemplo, un certificado que no envió el proveedor) y repercutir el coste si procede.
            - Prevenir: checklist documental antes de la llegada, levante aduanero anticipado y ventana de descarga reservada en el almacén.
            """,
        ),
        concept(
            "Términos de carga a granel (FIO y otros)", MARITIMO, "M19, fletamento, granel",
            """
            Indican quién paga la carga, la descarga y la estiba en el transporte marítimo a granel.
            ## Los más habituales
            - Liner terms: la naviera se hace cargo de carga, descarga, estiba y desestiba.
            - FI (Free In): el cliente carga; la naviera descarga.
            - FO (Free Out): la naviera carga; el cliente descarga.
            - FIO (Free In and Out): carga y descarga a cargo del cliente.
            - FIOS: FIO más estiba a cargo del cliente.
            - FIOST: FIOS más el trimado (nivelado de la carga a granel).
            ## Truco
            - «Free» significa libre de gastos para la naviera: esa operación la paga el cliente.
            """,
        ),

        // ---------- Transporte aéreo (M19) ----------
        concept(
            "Peso tasable", AEREO, "M19, flete, cálculo",
            """
            Peso por el que se factura un envío: el mayor entre el peso bruto real y el peso volumétrico.
            ## Factores de conversión de volumen a peso
            - Aéreo: 1 m³ = 167 kg.
            - Carretera: 1 m³ = 333 kg.
            - Marítimo: 1 m³ = 1.000 kg (es la base de la [[Unidad W/M]]).
            ## Ejemplo aéreo
            - Caja de 0,5 m³ que pesa 60 kg: peso volumétrico = 0,5 × 167 = 83,5 kg. Se factura por 83,5 kg.
            ## Recargos aéreos que se calculan sobre el peso tasable
            - FSC (combustible) e IRC (seguridad). El ad valorem va por valor, no por peso.
            - Mercancía peligrosa: recargo sobre el flete (en los apuntes, 25 %).
            """,
        ),
        concept(
            "Tarifas aéreas de carga", AEREO, "M19, tarifas",
            """
            Tarifa aérea = flete entre aeropuertos + gastos de manipulación (handling) en origen y destino.
            ## Carga general
            - Mínima: importe que cubre los gastos de despacho del envío.
            - Normal: envíos de menos de 45 kg.
            - Por cantidad: envíos de más de 45 kg, con precio por kg más bajo.
            ## Preferenciales
            - Específica (más baja, para fomentar un tráfico entre dos destinos), por ULD (peso pivote y overpivot), gubernamental y clasificada (mercancías especiales).
            ## Especializadas
            - Por contrato (chárter), express y puerta a puerta.
            ## Gastos locales habituales
            - Transporte terrestre al aeropuerto, handling en terminal (GTC), emisión del AWB, despacho de aduanas y tasa de seguridad (más baja si la carga es conocida, ver [[Expedidor conocido]]).
            """,
        ),
        concept(
            "Expedidor conocido", AEREO, "M19, seguridad, Reglamento 300/2008",
            """
            Figura de seguridad de la carga aérea (Reglamento (CE) n.º 300/2008): solo se embarca mercancía sometida a controles de seguridad.
            ## Carga conocida y desconocida
            - Conocida: la seguridad se garantiza en la cadena de suministro desde el expedidor.
            - Desconocida: hay que inspeccionarla en el aeropuerto (más tiempo y coste).
            ## Requisitos del expedidor conocido
            - Seguridad física de las instalaciones, control del personal, control documental y protección de la carga hasta su entrega.
            - Lo valida un agente acreditado.
            ## Ventajas
            - Evita inspecciones en aeropuerto, reduce costes y tasas y agiliza la salida.
            """,
        ),
        concept(
            "Organismos del transporte aéreo", AEREO, "M19, organismos",
            """
            ## España
            - AESA: supervisa el cumplimiento de la normativa de aviación civil y sanciona.
            - ENAIRE: gestor de la navegación aérea y del control del espacio aéreo.
            - AENA: gestiona aeropuertos y helipuertos.
            - SENASA: asistencia técnica en seguridad aeronáutica y medio ambiente.
            ## Internacionales
            - OACI: agencia de la ONU (Convenio de Chicago, 1944).
            - EASA: agencia europea de seguridad aérea; certifica aeronavegabilidad.
            - EUROCONTROL: gestión de la red de tráfico aéreo europea (Cielo Único Europeo).
            - IATA: asociación de aerolíneas. Un agente IATA puede emitir el AWB.
            ## Reclamaciones de carga aérea (Convenio de Montreal, 1999)
            - Daño no aparente: 14 días. Retraso: 21 días. Acción judicial: 2 años.
            """,
        ),

        // ---------- Transporte ferroviario (M19 · RA7) ----------
        concept(
            "Carta de porte CIM", FERROVIARIO, "M19, COTIF, documentos",
            """
            Documento del contrato de transporte internacional de mercancías por ferrocarril, regulado por las Reglas CIM (apéndice B del COTIF, gestionado por la OTIF).
            ## Cuándo se aplica
            - Transporte por ferrocarril remunerado con toma a cargo y entrega en dos Estados distintos del COTIF.
            - Un tren interior (por ejemplo, Zaragoza–Algeciras) se rige por la Ley 15/2009, con carta de porte nacional.
            ## Qué es y qué no es
            - Prueba el contrato y la toma a cargo. Puede ser electrónica (e-CIM).
            - No es un título valor: no se endosa como el [[Conocimiento de embarque (B/L)]]. Con países SMGS se usa la carta común CIM/SMGS.
            ## Responsabilidad del transportista
            - Pérdida o avería: hasta 17 DEG por kg bruto (más del doble que en el [[CMR]], 8,33 DEG/kg).
            - Retraso: perjuicio probado, hasta 4 veces el precio del transporte.
            ## Plazo de entrega sin pacto (art. 16 CIM)
            - Vagón completo: 12 h + 24 h por cada 400 km o fracción.
            - Carga fraccionada: 24 h + 24 h por cada 200 km o fracción.
            - Ejemplo: 650 km en vagón completo = 12 + 2 × 24 = 60 h.
            ## En la recepción
            - Si el precinto no coincide o faltan bultos: no firmar conforme, fotos, pedir el acta de constatación y anotar reservas concretas.
            """,
        ),
        concept(
            "Servicios de tren de mercancías", FERROVIARIO, "M19, explotación",
            """
            ## Según la mercancía
            - Tren completo: el cliente contrata todo el tren y decide origen, destino y horario.
            - Vagón completo: el vagón viaja en trenes con trayectos regulares.
            - Carga fraccionada: grupaje en una plataforma logística y carga en trenes regulares.
            ## Según la explotación
            - Régimen regular (horarios fijos) o facultativo (pactados, tipo chárter).
            ## Transporte combinado
            - Carretera–ferrocarril: ferroutage (camión entero sobre el vagón) y piggyback o canguro (solo el semirremolque).
            - Ferrocarril–mar: RO-RO (rodante) y LO-LO (con grúa).
            ## Ancho de vía
            - Ibérico 1.668 mm y estándar europeo 1.435 mm: el cambio de ancho condiciona las rutas hacia Francia.
            """,
        ),
        concept(
            "Juntas Arbitrales de Transporte", TRANSPORTE, "M19, reclamaciones, conflictos",
            """
            Órganos de las comunidades autónomas que resuelven conflictos del contrato de transporte terrestre de forma rápida y gratuita, sin abogado ni procurador.
            ## Competencia
            - Hasta 15.000 €: se presume la sumisión a la Junta, salvo que las partes la hayan excluido expresamente antes de iniciar el transporte.
            - Más de 15.000 €: solo si ambas partes lo pactan expresamente.
            - Cubren también transportes multimodales con al menos un tramo terrestre.
            ## Relacionado
            - Reclamaciones de carretera: [[CMR]] (internacional) y Ley 15/2009 (nacional).
            """,
        ),

        // ---------- Comercio internacional (GACI) ----------
        concept(
            "Código TARIC", COMERCIO, "GACI, aduanas, clasificación",
            """
            Código de clasificación arancelaria de una mercancía en la UE. Se construye por capas:
            - 6 dígitos: Sistema Armonizado (SA), común a nivel mundial.
            - 8 dígitos: Nomenclatura Combinada (NC) de la UE.
            - 10 dígitos: TARIC, con las medidas comunitarias (aranceles, cuotas, antidumping).
            ## Para qué sirve
            - Determina los aranceles y requisitos de importación y se declara en el [[DUA]].
            - La NC de 8 dígitos se usa en [[Intrastat]].
            """,
        ),
        concept(
            "Intrastat", COMERCIO, "GACI, estadística, UE",
            """
            Declaración estadística de los intercambios de mercancías entre Estados miembros de la UE. Sustituye al [[DUA]] a efectos estadísticos dentro del mercado único.
            ## Quién declara
            - Las empresas que superan el umbral anual de introducciones o de expediciones. Según los apuntes (Orden HFP/36/2018), 400.000 € facturados en el ejercicio anterior o en el corriente: comprobar el umbral vigente en la AEAT.
            ## Plazo
            - Hasta el día 12 del mes siguiente al periodo de referencia.
            ## Tipos de declaración
            - Normal, sin operaciones, rectificativa y anulativa.
            ## Ojo
            - Canarias no se declara en Intrastat con el resto de la UE; Ceuta y Melilla están fuera del territorio aduanero.
            - Para operar con la UE hay que darse de alta en el censo VIES de operadores intracomunitarios.
            """,
        ),
        concept(
            "Despacho aduanero y canales", COMERCIO, "GACI, aduanas",
            """
            Trámites ante la aduana para asignar a la mercancía un régimen (exportación, importación, tránsito). Se rige por el Código Aduanero de la Unión (CAU), en vigor desde 2016.
            ## Canales de control tras presentar el [[DUA]]
            - Verde: levante automático.
            - Naranja: revisión documental.
            - Amarillo: falta un control fitosanitario o veterinario.
            - Rojo: inspección física de la mercancía.
            ## Valor en aduana
            - Es el valor de transacción ajustado: precio de la mercancía + transporte y seguro hasta el primer punto de entrada en la UE. Es la base de los aranceles y del IVA de importación.
            ## Regímenes especiales útiles
            - Exportación e importación temporal; cuaderno ATA para muestras y ferias (no vale para alimentos).
            """,
        ),
        concept(
            "Documentos del comercio internacional", COMERCIO, "GACI, documentos",
            """
            ## Comerciales
            - Factura proforma: oferta informativa, sin validez fiscal.
            - Factura comercial: prueba la compraventa; imprescindible en aduana.
            - Packing list: detalle de bultos, pesos y medidas.
            - Certificado de origen: lo expide la Cámara de Comercio; da derecho a preferencias arancelarias (EUR.1, ATR con Turquía).
            ## De transporte
            - Marítimo: [[Conocimiento de embarque (B/L)]]. Aéreo: AWB. Carretera: [[CMR]]. Ferrocarril: [[Carta de porte CIM]].
            - Multimodal: FBL, emitido por un transitario FIATA.
            - Cuaderno TIR: tránsito por carretera con precinto aduanero sin controles intermedios.
            ## Aduaneros
            - [[DUA]] y documentos de control (SOIVRE, fitosanitarios, CITES) según la mercancía.
            ## Reparto de obligaciones
            - Quién gestiona cada documento lo marca el [[Incoterms 2020]] pactado.
            """,
        ),

        // ---------- Gestión de stock (M04) ----------
        concept(
            "Stock de seguridad con nivel de servicio", STOCK, "M04, aprovisionamiento, fórmulas",
            """
            Cálculo del [[Stock de seguridad]] (SS) según la probabilidad de no romper stock en un ciclo (nivel de servicio, factor z).
            ## Fórmulas
            - Demanda variable, plazo fijo: SS = z · σd · √L.
            - Demanda fija, plazo variable: SS = z · d · σL.
            - Ambas variables: SS = z · √(L · σd² + d² · σL²).
            - [[Punto de pedido]] = d · L + SS.
            ## Factor z
            - 90 % → 1,28 · 95 % → 1,65 · 97,5 % → 1,96 · 98 % → 2,05 · 99 % → 2,33.
            ## Ideas clave
            - El SS crece con √L, no en proporción al plazo.
            - Pasar del 95 % al 99 % sube el SS un 41 %: se diferencia el servicio con el [[Análisis ABC]].
            - La irregularidad del proveedor (σL) suele pesar más que la de la demanda.
            - El pedido se dispara con la posición de inventario (físico + pendiente de recibir − reservas), no solo con el stock en estantería.
            ## Ejemplo
            - d = 40, σd = 8, L = 9 días, 95 %: SS = 1,65 · 8 · 3 ≈ 40; PP = 360 + 40 = 400.
            - Si además σL = 2 días: SS ≈ 138 y PP = 498.
            """,
        ),

        // ---------- Digitalización ----------
        concept(
            "Sistema ciberfísico (CPS)", DIGITAL, "digitalización, industria 4.0",
            """
            Sistema que une el mundo físico (máquinas, sensores, actuadores) con el digital (software que procesa datos y decide).
            ## Qué puede hacer
            - Analizar datos, autoevaluarse, detectar anomalías, autoconfigurarse, tomar decisiones y optimizar su funcionamiento.
            ## Cómo funciona
            - Recoge información, la transmite, la procesa y actúa. Se organiza en las [[Capas de un sistema ciberfísico]].
            ## Ejemplo de almacén
            - Un sensor detecta temperatura alta en una cámara de frío, el sistema lo analiza y activa la refrigeración y una alerta en el [[SGA / WMS]].
            """,
        ),
        concept(
            "Capas de un sistema ciberfísico", DIGITAL, "digitalización, IoT",
            """
            ## 1. Percepción
            - Sensores que captan el entorno: temperatura, humedad, presión, velocidad, posición, luz.
            ## 2. Transmisión
            - Red que lleva los datos: cableada (Ethernet, fibra) o inalámbrica (Wi-Fi, Bluetooth, Zigbee, LTE, 5G).
            - Protocolos: MQTT, CoAP, OPC UA, HTTP.
            - Seguridad (cifrado, autenticación, cortafuegos, IDS/IPS), calidad de servicio, latencia, ancho de banda y confiabilidad.
            ## 3. Aplicación
            - Procesa los datos (algoritmos, IA), guarda históricos, supervisa y ordena a los actuadores.
            - Interfaces para personas (paneles, apps, SCADA), nube y middleware.
            ## Relacionado
            - [[Sistema ciberfísico (CPS)]].
            """,
        ),

        // ---------- Empleabilidad ----------
        concept(
            "Bases de cotización: CC y CP", EMPLEO, "IPE, nómina, Seguridad Social",
            """
            La base de cotización es la remuneración mensual sobre la que se aplican los tipos (art. 147 LGSS): salario y pluses salariales más la prorrata de las pagas extra.
            ## Dos bases
            - Contingencias comunes (CC): sin horas extra. Cotizan contingencias comunes y MEI.
            - Contingencias profesionales (CP): CC + horas extra. Cotizan desempleo, formación profesional, FOGASA y AT/EP.
            ## Exclusiones
            - Dietas y locomoción dentro de los límites legales, indemnizaciones y prestaciones de la Seguridad Social.
            ## Ejemplo
            - Salario 1.400 € + pluses 200 € + 2 pagas de 1.400 €: base CC = 1.600 + 233,33 = 1.833,33 €. Con 75 € de horas extra, base CP = 1.908,33 €.
            ## Relacionado
            - [[Cotización del trabajador 2026]].
            """,
        ),
        concept(
            "Cotización del trabajador 2026", EMPLEO, "IPE, nómina, Seguridad Social",
            """
            Tipos a cargo del trabajador en el Régimen General en 2026, según los apuntes (Orden de cotización 2026). Verificar en seg-social.es.
            ## Tipos
            - Contingencias comunes: 4,70 % sobre la base CC.
            - MEI: 0,15 % sobre la base CC (empresa 0,75 %; total 0,90 %).
            - Desempleo: 1,55 % indefinido o 1,60 % temporal, sobre la base CP.
            - Formación profesional: 0,10 % sobre la base CP.
            - Horas extra: 4,70 % (2 % si son de fuerza mayor) sobre su importe.
            ## Regla rápida
            - Un indefinido aporta 6,50 % de su base, más lo de las horas extra.
            ## Por qué un temporal cuesta más
            - Desempleo más alto y, si dura menos de 30 días, una cotización adicional para la empresa al finalizar.
            ## Comprobaciones
            - Las horas extra deben figurar como tales (límite de 80 h/año, art. 35 ET), no como un plus.
            - Si la base no incluye pluses y prorrata: informe de bases de la TGSS, reclamación a RR. HH. y, si no se corrige, Inspección de Trabajo.
            ## Relacionado
            - [[Bases de cotización: CC y CP]].
            """,
        ),
    )
}
