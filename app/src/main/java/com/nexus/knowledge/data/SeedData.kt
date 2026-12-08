package com.nexus.knowledge.data

/**
 * Paquete inicial de conocimiento: logística, almacén y transporte (marco España / UE).
 * La normativa cambia: contrastar siempre cifras y plazos con BOE y EUR-Lex antes de
 * usarlos en un trabajo o en una decisión operativa.
 */
object SeedData {
    private const val ALMACEN = "Almacén"
    private const val STOCK = "Gestión de stock"
    private const val KPI = "KPIs"
    private const val TRANSPORTE = "Transporte"
    private const val NORMATIVA = "Normativa"
    private const val COMERCIO = "Comercio internacional"

    private fun concept(title: String, category: String, tags: String, content: String) =
        Note(title = title, category = category, tags = tags, content = content.trimIndent(), isConcept = true)

    val notes: List<Note> = listOf(
        Note(
            title = "Cómo usar Nexus",
            category = "Guía",
            tags = "ayuda",
            isFavorite = true,
            content = """
                Nexus es tu base de conocimiento personal: notas enlazadas entre sí y un modo de repaso.
                ## Enlazar notas
                - Escribe el título de otra nota entre dobles corchetes, por ejemplo [[OTIF]] o [[Incoterms 2020]].
                - Si la nota todavía no existe, el enlace aparece en rojo: púlsalo para crearla.
                - Al final de cada nota verás «Mencionada en»: las notas que la enlazan.
                ## Formato
                - Una línea que empieza por «## » es un encabezado.
                - Una línea que empieza por «- » es una viñeta.
                ## Buscar
                - La búsqueda no distingue mayúsculas ni tildes y exige todas las palabras: «stock seguridad» encuentra «Stock de seguridad».
                ## Repaso
                - Activa «Incluir en Repaso» en una nota: el título será la pregunta y el contenido la respuesta.
                - «La sé» sube un nivel (máximo 3); «No la sé» la devuelve a 0. Siempre sale primero lo menos dominado.
                ## Contenido inicial
                - Incluye un paquete de logística y transporte (España / UE). Edítalo, amplíalo o bórralo.
                - La normativa cambia: verifica cifras y plazos en BOE y EUR-Lex antes de citarlos.
            """.trimIndent(),
        ),

        // ---------- Almacén ----------
        concept(
            "SGA / WMS", ALMACEN, "software, almacén",
            """
            Sistema de Gestión de Almacén (Warehouse Management System): software que dirige y registra la operativa del almacén en tiempo real.
            ## Qué gestiona
            - Entradas: recepción, control y ubicación (reglas por rotación, [[Análisis ABC]], compatibilidad).
            - Stock: ubicaciones, lotes, caducidades ([[FIFO, FEFO y LIFO]]), inventarios ([[Inventario cíclico]]).
            - Salidas: lanzamiento de pedidos, [[Picking]], packing, expedición y etiquetado ([[SSCC y etiqueta GS1-128]]).
            ## Diferencia con el ERP
            - El ERP sabe cuánto hay y cuánto vale; el SGA sabe dónde está y quién lo mueve.
            ## En la práctica
            - La radiofrecuencia (terminal o voz) confirma cada movimiento leyendo ubicación y artículo: menos errores y trazabilidad completa.
            """,
        ),
        concept(
            "Picking", ALMACEN, "preparación de pedidos, almacén",
            """
            Preparación de pedidos: extracción de las unidades solicitadas desde sus ubicaciones. Suele ser la actividad con más coste de mano de obra del almacén.
            ## Según quién se desplaza
            - Hombre a producto: el operario recorre las ubicaciones.
            - Producto a hombre: el sistema (miniload, carrusel, robots) lleva el producto al puesto.
            ## Según la organización
            - Por pedido: un operario completa un pedido. Simple, muchos recorridos.
            - Por lotes (batch): se agrupan varios pedidos y luego se clasifican.
            - Por zonas: cada operario prepara solo su zona; el pedido se consolida al final.
            - Por olas: se lanzan grupos de pedidos por ruta, transportista u hora de corte.
            ## Tecnologías
            - Radiofrecuencia, pick to light, picking por voz. Las dirige el [[SGA / WMS]].
            ## Cómo se mide
            - Líneas por hora y errores de preparación; influye directamente en el [[OTIF]].
            """,
        ),
        concept(
            "Cross-docking", ALMACEN, "flujo, almacén",
            """
            Flujo en el que la mercancía recibida pasa directamente a expedición sin almacenarse (o con una estancia mínima, normalmente inferior a 24 h).
            ## Tipos
            - Predistribuido: el proveedor ya envía los bultos preparados y etiquetados por destino final; solo se reparten por muelles.
            - Consolidado: se recibe a granel o por referencia y en la plataforma se desglosa y prepara por destino.
            ## Ventajas
            - Menos stock, menos manipulación y menor [[Lead time]].
            ## Requisitos
            - Sincronizar entradas y salidas, aviso previo de expedición (ASN) y bultos identificados ([[SSCC y etiqueta GS1-128]]).
            """,
        ),
        concept(
            "FIFO, FEFO y LIFO", ALMACEN, "criterios de salida, stock",
            """
            Criterios para decidir qué unidad sale primero.
            ## FIFO (First In, First Out)
            - Sale primero lo que entró primero. Es el criterio general: evita obsolescencia.
            ## FEFO (First Expired, First Out)
            - Sale primero lo que caduca antes, aunque haya entrado después. Obligado en alimentación y farmacia.
            ## LIFO (Last In, First Out)
            - Sale primero lo último que entró. Propio de sistemas compactos con un solo acceso (drive-in, apilado en bloque) y productos sin caducidad.
            ## FIFO frente a FEFO
            - Si todos los lotes tienen la misma vida útil, dan el mismo resultado. Se separan cuando entra un lote nuevo que caduca antes que el que ya había.
            - Muchas empresas aplican FEFO a la fecha de caducidad y FIFO a los productos con fecha de consumo preferente.
            - Ojo con la vida útil mínima que exige el cliente en la entrega: un lote demasiado cerca de caducar puede ser rechazado en recepción.
            ## En el almacén
            - La estantería condiciona el criterio: dinámica por gravedad garantiza FIFO; push-back y drive-in trabajan en LIFO.
            - El [[SGA / WMS]] aplica el criterio al asignar la ubicación de [[Picking]].
            - Como método de valoración contable, el Plan General de Contabilidad español admite precio medio ponderado y FIFO, no LIFO.
            """,
        ),
        concept(
            "Palet europeo (EUR)", ALMACEN, "unidad de carga, palet",
            """
            Palet de madera normalizado de 1.200 × 800 mm (EUR 1 / EPAL 1), de cuatro entradas y unos 144 mm de altura.
            ## Datos de referencia
            - Peso propio aproximado: 25 kg.
            - Carga de trabajo habitual: hasta 1.500 kg bien repartidos.
            - El otro formato frecuente es el palet 1.200 × 1.000 mm (llamado isopalet o americano).
            ## Cubicaje
            - Un semirremolque estándar de 13,6 m admite 33 europalets en suelo (26 palets de 1.200 × 1.000).
            ## En la práctica
            - Es un envase reutilizable: en recepción se controla el intercambio de palets (vale de palets) y su estado.
            - Cada palet expedido debería llevar su [[SSCC y etiqueta GS1-128]].
            """,
        ),
        concept(
            "SSCC y etiqueta GS1-128", ALMACEN, "trazabilidad, GS1",
            """
            SSCC (Serial Shipping Container Code): código de 18 dígitos del estándar GS1 que identifica de forma única una unidad logística (palet, caja, bulto).
            ## Etiqueta GS1-128
            - Código de barras que usa identificadores de aplicación (IA) para codificar varios datos.
            - IA (00) SSCC · (01) GTIN del artículo · (10) lote · (15) consumo preferente · (17) caducidad.
            ## Para qué sirve
            - Recepción leyendo una sola matrícula por palet, cotejada con el aviso de expedición (ASN / DESADV por EDI).
            - Trazabilidad de lote de extremo a extremo.
            - Base del [[Cross-docking]] y de la ubicación automática en el [[SGA / WMS]].
            """,
        ),
        concept(
            "Inventario cíclico", ALMACEN, "inventario, control de stock",
            """
            También llamado rotativo: recuento continuo de una parte de las ubicaciones o referencias cada día, sin parar la actividad, de modo que todo el almacén se cuenta varias veces al año.
            ## Frente a otros inventarios
            - Anual o general: recuento completo, normalmente con parada de actividad.
            - Permanente: el [[SGA / WMS]] mantiene el stock actualizado con cada movimiento; el recuento físico lo valida.
            ## Cómo se planifica
            - Con [[Análisis ABC]]: las referencias A se cuentan con más frecuencia que las C.
            - También por evento: ubicación vacía, rotura de stock inesperada o descuadre en [[Picking]].
            ## KPI asociado
            - Exactitud de inventario (ERI) = ubicaciones o referencias sin diferencia / total contado × 100.
            """,
        ),

        // ---------- Gestión de stock ----------
        concept(
            "Análisis ABC", STOCK, "Pareto, clasificación",
            """
            Clasificación de las referencias según su importancia (valor de consumo, ventas o número de movimientos), basada en el principio de Pareto.
            ## Reparto orientativo
            - A: alrededor del 20 % de las referencias que concentran el 80 % del valor.
            - B: en torno al 30 % de las referencias y el 15 % del valor.
            - C: el 50 % restante de referencias, con solo el 5 % del valor.
            ## Aplicaciones
            - Ubicación: las A cerca de expedición y a altura cómoda para reducir recorridos de [[Picking]].
            - Control: más frecuencia de recuento para las A ([[Inventario cíclico]]).
            - Aprovisionamiento: seguimiento estrecho y [[Stock de seguridad]] ajustado en las A.
            """,
        ),
        concept(
            "Stock de seguridad", STOCK, "aprovisionamiento, stock",
            """
            Existencias adicionales que se mantienen para cubrir la incertidumbre: demanda superior a la prevista o retrasos del proveedor.
            ## Cálculo simplificado (FP)
            - SS = (plazo máximo de entrega − plazo normal de entrega) × demanda media diaria.
            ## Qué lo determina
            - Variabilidad de la demanda, fiabilidad del [[Lead time]] del proveedor y nivel de servicio deseado.
            ## Equilibrio
            - Demasiado: capital inmovilizado, espacio y riesgo de obsolescencia.
            - Demasiado poco: roturas de stock, que hunden el [[OTIF]].
            - Es uno de los sumandos del [[Punto de pedido]].
            """,
        ),
        concept(
            "Punto de pedido", STOCK, "aprovisionamiento, reposición",
            """
            Nivel de existencias que, al alcanzarse, obliga a lanzar un nuevo pedido para que llegue antes de consumir el [[Stock de seguridad]].
            ## Fórmula
            - PP = demanda media diaria × plazo de entrega + stock de seguridad.
            ## Ejemplo
            - Demanda de 40 uds/día, plazo de entrega de 5 días y SS de 80 uds: PP = 40 × 5 + 80 = 280 uds.
            ## Relacionado
            - La cantidad a pedir suele fijarse con el [[Lote económico (EOQ)]].
            - El plazo de entrega es el [[Lead time]] de aprovisionamiento.
            """,
        ),
        concept(
            "Lote económico (EOQ)", STOCK, "Wilson, aprovisionamiento",
            """
            Modelo de Wilson: cantidad de pedido que hace mínimo el coste total de gestión del stock (coste de emitir pedidos + coste de almacenar).
            ## Fórmula
            - Q* = raíz cuadrada de (2 × D × Ce / Ca)
            - D: demanda anual · Ce: coste de emisión de un pedido · Ca: coste anual de almacenar una unidad.
            ## Ejemplo
            - D = 10.000 uds, Ce = 50 €, Ca = 4 €/ud y año: Q* = raíz de 250.000 = 500 uds. Son 20 pedidos al año.
            ## Supuestos (y límites)
            - Demanda constante y conocida, plazo de entrega fijo, precio sin descuentos por volumen y sin roturas.
            - En la práctica se usa como referencia, ajustada a múltiplos de palet o de camión completo.
            - Se combina con el [[Punto de pedido]] para saber cuándo pedir.
            """,
        ),
        concept(
            "Lead time", STOCK, "plazo, aprovisionamiento",
            """
            Tiempo que transcurre desde que se inicia un proceso hasta que se completa.
            ## Los más habituales
            - De aprovisionamiento: desde que se lanza el pedido al proveedor hasta que la mercancía está disponible en ubicación (incluye tránsito, recepción y ubicado).
            - De entrega al cliente: desde que el cliente pide hasta que recibe.
            ## Por qué importa
            - A más lead time (o más variable), más [[Stock de seguridad]] hace falta.
            - Interviene directamente en el [[Punto de pedido]].
            - El [[Cross-docking]] y una buena planificación de transporte lo reducen.
            """,
        ),

        // ---------- KPIs ----------
        concept(
            "OTIF", KPI, "nivel de servicio, indicador",
            """
            On Time In Full: porcentaje de pedidos entregados a tiempo y completos. Mide el nivel de servicio tal como lo percibe el cliente.
            ## Fórmula
            - OTIF = pedidos entregados en plazo y completos / total de pedidos × 100.
            ## Clave
            - Un pedido solo cuenta si cumple las dos condiciones a la vez.
            - Ejemplo: 100 pedidos, 95 en plazo y 92 completos, pero solo 89 cumplen ambas: OTIF = 89 %.
            ## Qué lo deteriora
            - Roturas de stock ([[Stock de seguridad]]), errores de [[Picking]], retrasos de transporte y hora de corte mal definida.
            ## Buenas prácticas
            - Acordar con el cliente qué es «a tiempo» (fecha, ventana horaria) y si se mide por pedido o por línea.
            """,
        ),
        concept(
            "Rotación de stock", KPI, "indicador, stock",
            """
            Número de veces que el stock se renueva en un periodo. Indica la velocidad a la que se recupera la inversión en existencias.
            ## Fórmula
            - Rotación = salidas del periodo (a precio de coste) / stock medio.
            ## Ejemplo
            - Salidas anuales de 600.000 € y stock medio de 100.000 €: rotación = 6. El stock se renueva cada dos meses.
            ## Interpretación
            - Rotación alta: menos capital inmovilizado, pero más riesgo de rotura si es excesiva.
            - Rotación baja: posible exceso de stock u obsolescencia.
            - Se analiza por familias con el [[Análisis ABC]] y junto a la [[Cobertura de stock]].
            """,
        ),
        concept(
            "Cobertura de stock", KPI, "indicador, stock",
            """
            Tiempo durante el cual el stock actual puede atender la demanda prevista sin nuevas entradas.
            ## Fórmula
            - Cobertura (días) = stock disponible / demanda media diaria.
            ## Ejemplo
            - 1.200 uds en stock y demanda de 80 uds/día: cobertura de 15 días.
            ## Relación con otros conceptos
            - Es la inversa de la [[Rotación de stock]]: 365 / rotación = días de cobertura.
            - Si la cobertura es menor que el [[Lead time]] del proveedor, habrá rotura salvo que ya exista pedido en curso.
            """,
        ),

        // ---------- Transporte / Normativa ----------
        concept(
            "Tiempos de conducción y descanso", NORMATIVA, "Reglamento 561/2006, conductores",
            """
            Reglamento (CE) n.º 561/2006. Se aplica, con excepciones, al transporte de mercancías con vehículos de más de 3,5 t de MMA.
            ## Conducción
            - Diaria: máximo 9 h, ampliable a 10 h dos veces por semana.
            - Semanal: máximo 56 h.
            - Bisemanal: máximo 90 h en dos semanas consecutivas.
            ## Pausas
            - 45 minutos tras 4 h 30 min de conducción; se puede fraccionar en 15 + 30 minutos, en ese orden.
            ## Descanso diario
            - Normal: 11 h (o fraccionado en 3 h + 9 h).
            - Reducido: mínimo 9 h, como máximo tres veces entre dos descansos semanales.
            ## Descanso semanal
            - Normal: 45 h. Reducido: mínimo 24 h, compensando la reducción en bloque antes de terminar la tercera semana siguiente.
            - El descanso semanal normal no puede hacerse en la cabina.
            ## Control
            - Se registra con el [[Tacógrafo]]. Planificar rutas y horas de carga respetando estos límites es responsabilidad también de la empresa.
            - Desde el 1 de julio de 2026 alcanza además a vehículos de más de 2,5 t en transporte internacional y [[Cabotaje]].
            """,
        ),
        concept(
            "Tacógrafo", NORMATIVA, "Reglamento 165/2014, control",
            """
            Aparato de control que registra conducción, otros trabajos, disponibilidad, pausas y descansos, además de velocidad y distancia. Regulado por el Reglamento (UE) n.º 165/2014.
            ## Tipos
            - Analógico (discos diagrama), digital (tarjetas) e inteligente (posicionamiento por satélite y comunicación remota con los agentes de control).
            - El tacógrafo inteligente de segunda versión registra automáticamente los cruces de frontera.
            ## Tarjetas
            - De conductor, de empresa, de centro de ensayo (taller) y de control.
            ## Obligaciones de la empresa
            - Descargar la tarjeta del conductor como máximo cada 28 días y la unidad del vehículo cada 90 días.
            - Conservar los datos al menos un año y ponerlos a disposición de la inspección.
            ## Obligaciones del conductor
            - Presentar en carretera los registros del día en curso y de los 56 días anteriores.
            ## Relacionado
            - Verifica el cumplimiento de los [[Tiempos de conducción y descanso]].
            """,
        ),
        concept(
            "LOTT y ROTT", NORMATIVA, "ordenación del transporte, España",
            """
            Marco básico del transporte por carretera en España.
            ## Normas
            - LOTT: Ley 16/1987, de Ordenación de los Transportes Terrestres.
            - ROTT: Real Decreto 1211/1990, reglamento que desarrolla la LOTT.
            ## Qué regulan
            - Clases de transporte: público (por cuenta ajena) y privado complementario (por cuenta propia).
            - Autorizaciones (tarjeta de transporte), actividades auxiliares (operador de transporte, almacenista-distribuidor) y régimen sancionador.
            ## Requisitos para el transporte público de mercancías
            - Proceden del Reglamento (CE) n.º 1071/2009: establecimiento, honorabilidad, capacidad financiera y competencia profesional.
            - Capacidad financiera: 9.000 € por el primer vehículo y 5.000 € por cada vehículo adicional.
            ## Relacionado
            - El contrato en sí se rige por la Ley 15/2009 (ver [[CMR]] para el ámbito internacional).
            """,
        ),
        concept(
            "CMR", TRANSPORTE, "contrato de transporte, internacional",
            """
            Convenio relativo al contrato de transporte internacional de mercancías por carretera (Ginebra, 1956). Da nombre también a la carta de porte internacional.
            ## Cuándo se aplica
            - Transporte por carretera remunerado con origen y destino en países distintos, si al menos uno es parte del Convenio.
            ## Carta de porte CMR
            - Prueba el contrato, sus condiciones y la recepción de la mercancía por el transportista. Tres ejemplares originales: remitente, mercancía (destinatario) y transportista.
            ## Responsabilidad del transportista
            - Límite por pérdida o avería: 8,33 DEG por kilogramo de peso bruto faltante.
            - Retraso: como máximo el precio del transporte, si se prueba el perjuicio.
            ## Reservas en destino
            - Daños aparentes: en el momento de la entrega. No aparentes: 7 días (sin contar domingos y festivos). Retraso: 21 días.
            ## En España (transporte nacional)
            - Rige la Ley 15/2009: límite de un tercio del IPREM diario por kilogramo.
            - Las obligaciones de entrega y riesgo entre vendedor y comprador las fijan los [[Incoterms 2020]], no el CMR.
            """,
        ),
        concept(
            "ADR", TRANSPORTE, "mercancías peligrosas",
            """
            Acuerdo relativo al transporte internacional de mercancías peligrosas por carretera. Se actualiza cada dos años; en España se aplica también al transporte nacional (Real Decreto 97/2014).
            ## Clases de peligro
            - 1 Explosivos · 2 Gases · 3 Líquidos inflamables · 4 Sólidos inflamables (4.1, 4.2, 4.3) · 5 Comburentes y peróxidos (5.1, 5.2) · 6 Tóxicos e infecciosos (6.1, 6.2) · 7 Radiactivos · 8 Corrosivos · 9 Peligros diversos.
            ## Identificación
            - Número ONU de cuatro cifras, etiquetas de peligro en bultos y paneles naranja en el vehículo.
            ## Requisitos principales
            - Formación del conductor (certificado ADR), carta de porte con los datos de la materia, instrucciones escritas y equipamiento del vehículo.
            - Las empresas que cargan, descargan o transportan deben designar un consejero de seguridad.
            ## En el almacén
            - Condiciona la segregación de productos incompatibles, la preparación de la carga y la documentación que se entrega al conductor.
            """,
        ),
        concept(
            "Cabotaje", TRANSPORTE, "Reglamento 1072/2009, internacional",
            """
            Transporte nacional realizado dentro de un Estado miembro por un transportista establecido en otro Estado miembro. Regulado por el Reglamento (CE) n.º 1072/2009.
            ## Límites
            - Solo tras un transporte internacional con destino en ese país.
            - Máximo de 3 operaciones de cabotaje en los 7 días siguientes a la última descarga del transporte internacional.
            - Periodo de enfriamiento: 4 días sin cabotaje en ese mismo país con el mismo vehículo.
            ## Control
            - El transportista debe poder acreditar el transporte internacional previo y cada operación (carta de porte, [[CMR]]) y los registros del [[Tacógrafo]].
            """,
        ),

        // ---------- Comercio internacional ----------
        concept(
            "Incoterms 2020", COMERCIO, "ICC, compraventa internacional",
            """
            Reglas de la Cámara de Comercio Internacional (ICC) que reparten entre vendedor y comprador las obligaciones, los costes y el riesgo en la entrega de la mercancía. Son 11.
            ## Cualquier modo de transporte
            - EXW: entrega en las instalaciones del vendedor, sin cargar.
            - FCA: entrega al transportista designado por el comprador.
            - CPT / CIP: el vendedor paga el transporte hasta destino; el riesgo se transmite al entregar al primer transportista. CIP añade seguro con cobertura amplia (cláusulas ICC A).
            - DAP: entrega en destino, sin descargar.
            - DPU: entrega en destino, descargada.
            - DDP: entrega en destino con despacho de importación y aranceles pagados por el vendedor.
            ## Solo marítimo y vías navegables
            - FAS: al costado del buque. FOB: a bordo del buque.
            - CFR / CIF: el vendedor paga el flete hasta puerto de destino; el riesgo se transmite a bordo en origen. CIF añade seguro mínimo (cláusulas ICC C).
            ## Qué no regulan
            - Ni la transmisión de la propiedad ni la forma de pago. El contrato con el transportista se rige por otras normas, como el [[CMR]].
            ## En la práctica
            - Con contenedores se recomienda FCA en lugar de FOB: la mercancía se entrega en terminal, no a bordo.
            - Para exportar o importar con terceros países hace falta además el [[DUA]].
            """,
        ),
        concept(
            "DUA", COMERCIO, "aduanas, despacho",
            """
            Documento Único Administrativo: formulario de declaración en aduana para los intercambios de mercancías con terceros países (fuera del territorio aduanero de la UE).
            ## Para qué sirve
            - Declara la mercancía ante la aduana (exportación, importación o tránsito) y sirve de base para liquidar aranceles, IVA a la importación e impuestos especiales.
            ## Datos clave
            - Expedidor y destinatario, clasificación arancelaria (código TARIC), valor en aduana, origen y régimen aduanero solicitado.
            ## Quién lo presenta
            - El declarante o su representante aduanero, por vía electrónica.
            ## Relacionado
            - El término de los [[Incoterms 2020]] pactado determina quién asume el despacho de exportación y el de importación (por ejemplo, en DDP ambos son del vendedor).
            - Dentro de la UE no hay DUA: las entregas intracomunitarias se declaran a efectos estadísticos con Intrastat.
            """,
        ),
    )
}
