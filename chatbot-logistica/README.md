# Chatbot de logística (sin conexión)

Chatbot web para estudiar logística y operaciones de almacén. Funciona **sin internet, sin cuentas y sin
claves de API**: todo está en tres archivos que se abren en el navegador del móvil o del ordenador.

## Qué hace

- **Responde preguntas** sobre 46 temas: tiempos de conducción, tacógrafo, LOTT/ROTT, CMR, ADR,
  Incoterms 2020, DUA, cabotaje, SGA, recepción, ubicación, picking, packing, palés, FIFO/FEFO/LIFO,
  ABC, inventario, stock de seguridad, EOQ, rotación, OTIF, KPIs, cross-docking, cadena de frío…
- **Apuntes de la FP (curso 2026-27):** B/L, W/M, demurrage, términos FIO, tarifas aéreas, expedidor
  conocido, organismos aéreos, carta CIM, servicios ferroviarios, Juntas Arbitrales, TARIC, Intrastat,
  despacho aduanero, documentos de comercio internacional, sistemas ciberfísicos y cotización a la
  Seguridad Social. Son los mismos resúmenes que la app Nexus (`StudySeedData.kt`).
- **Entiende preguntas naturales**: no distingue mayúsculas ni tildes y tolera erratas
  («pikcing» → picking).
- **Calculadoras guiadas**: escribe `calcular` y elige peso tasable, EOQ, punto de pedido, OTIF o plazo
  de entrega CIM (ferrocarril).
  El bot pide los datos uno a uno; `cancelar` sale del cálculo.
- **Temas relacionados** como botones después de cada respuesta; `temas` lista todo lo que sabe.
- Guarda la conversación en el navegador (botón «Borrar chat» para empezar de cero).

## Cómo usarlo

**En la app Nexus:** pestaña **Asistente**. El APK incluye `index.html`, `bot.js` y `knowledge.js`
(tarea `copyChatbotAssets` de `app/build.gradle.kts`): al cambiar un tema aquí, la siguiente
compilación de la app ya lo lleva.

**En el navegador:**

1. Descarga la carpeta `chatbot-logistica` (en GitHub: **Code → Download ZIP**).
2. Abre `index.html` con el navegador. En Android: gestor de archivos → `index.html` → abrir con Chrome.

## Cómo funciona

| Archivo | Función |
|---|---|
| `knowledge.js` | Base de conocimiento: cada tema con título, palabras clave, respuesta y temas relacionados. |
| `bot.js` | Motor: normaliza el texto, puntúa cada tema por coincidencia de palabras clave (frase completa > palabras sueltas > erratas) y gestiona las calculadoras. |
| `index.html` | Interfaz de chat. |

Si ningún tema alcanza una puntuación mínima, responde que no lo sabe y sugiere los temas más cercanos,
en lugar de inventar una respuesta.

## Añadir un tema

Copia una entrada de `knowledge.js` y cambia sus campos:

```js
{
  id: "just-in-time",
  titulo: "Just in Time (JIT)",
  claves: ["jit", "just in time", "justo a tiempo", "kanban"],
  respuesta: "Producir y aprovisionar **solo lo necesario, cuando se necesita**…",
  ver: ["stock-seguridad"]
}
```

Después ejecuta las pruebas (necesitas Node.js 18 o superior):

```bash
node --test chatbot-logistica/test/*.test.js
```

Comprueban, entre otras cosas, que cada tema se encuentra por su propio título y que los enlaces de `ver`
existen.

## Aviso

La normativa cambia. Contrasta los datos con el **BOE** y **EUR-Lex** antes de citarlos en un trabajo.
