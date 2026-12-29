# Nexus

App Android de conocimiento personal para estudiar logística: notas enlazadas entre sí y modo
de repaso, con un paquete inicial de almacén, stock, KPIs, transporte y normativa (España / UE).

## Funciones

- **Notas** con categoría, etiquetas y favoritas. La búsqueda no distingue mayúsculas ni tildes y
  exige todas las palabras («stock seguridad» encuentra «Stock de seguridad»).
- **Enlaces entre notas** con `[[Título]]` (o `[[Título|texto]]`). Un enlace a una nota inexistente
  aparece en rojo y, al pulsarlo, abre el editor para crearla. Cada nota muestra en «Mencionada en»
  las notas que la enlazan.
- **Repaso** tipo fichas: el título es la pregunta y el contenido la respuesta. Nivel de dominio 0–3;
  siempre aparece primero lo menos dominado.
- **Contenido inicial**: 23 conceptos (SGA, picking, FIFO/FEFO/LIFO, ABC, EOQ, OTIF, rotación,
  tiempos de conducción, tacógrafo, LOTT/ROTT, CMR, ADR, cabotaje, Incoterms 2020, DUA…). Es
  editable. La normativa cambia: contrastar con BOE y EUR-Lex antes de citarla en un trabajo.
- **Apuntes de la FP** (`StudySeedData`): 21 notas de repaso redactadas a partir de mis apuntes
  del curso 2026-27 (B/L, FCL/LCL, W/M, CIM, peso tasable, TARIC, Intrastat, stock de seguridad
  con nivel de servicio, sistemas ciberfísicos, cotización…). Se añaden una sola vez, también
  en móviles con la app ya instalada, sin duplicar títulos.
- Todo se guarda en el móvil (Room / SQLite), sin conexión ni cuentas.

## Instalar en el móvil (sin instalar nada en el ordenador)

1. Cada push compila la app en GitHub Actions (pestaña **Actions**, flujo «APK Android», unos
   5 minutos).
2. **Rama `main`**: al terminar se publica una **Release** con `Nexus-1.1.N.apk`. Ábrela desde el
   móvil, descarga el APK y ábrelo.
   **Otras ramas**: el APK queda como artefacto `nexus-apk` en la ejecución (hay que iniciar
   sesión en GitHub para descargarlo; llega comprimido en .zip).
3. Android pedirá permitir **instalar apps de origen desconocido** para el navegador o el gestor de
   archivos: actívalo solo para esta instalación y pulsa **Instalar**.

### Actualizar sin perder las notas (recomendado)

Sin clave propia, cada APK se firma con una clave de depuración distinta y, para instalar una
versión nueva, hay que desinstalar la anterior, **perdiendo las notas**. Para evitarlo, crea una
clave una vez (necesitas Java o Android Studio):

```bash
keytool -genkeypair -v -keystore nexus.jks -alias nexus -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 nexus.jks > nexus.jks.b64      # en Windows: certutil -encode nexus.jks nexus.jks.b64
```

En GitHub: **Settings → Secrets and variables → Actions → New repository secret**:
`NEXUS_KEYSTORE_BASE64` (contenido de `nexus.jks.b64`), `NEXUS_KEYSTORE_PASSWORD`,
`NEXUS_KEY_ALIAS` (`nexus`) y `NEXUS_KEY_PASSWORD`. Guarda `nexus.jks` y sus contraseñas fuera del
repositorio: sin ellos no podrás publicar actualizaciones de la misma app.

### App Bundle para Google Play

Con la clave propia configurada, cada compilación genera también `Nexus-1.1.N.aab`, firmado, en el
artefacto **`nexus-aab`** de la ejecución (pestaña **Actions**). Es el archivo que se sube a Google
Play Console; no sirve para instalar en el móvil. La app apunta a Android 16 (API 36), el mínimo que
Google Play exige a las apps nuevas desde el 31/08/2026.

**Usa la misma clave `nexus.jks` para siempre**: Google Play solo acepta actualizaciones firmadas
con la clave registrada al subir el primer `.aab` (con Play App Signing, esa es tu clave de subida).

## Tecnología

Kotlin · Jetpack Compose (Material 3) · Room · Navigation Compose · ViewModel + Flow.

```
app/src/main/java/com/nexus/knowledge/
├── data/     Note, NoteDao, NexusDatabase, NoteRepository, NoteQueries (búsqueda y repaso), SeedData
├── ui/       NexusApp (navegación), NexusViewModel, notes/, detail/, edit/, review/, theme/
└── util/     LinkParser (sintaxis [[enlace]])
```

## Compilar en el ordenador

Requiere JDK 17 y Android SDK 36 (Android Studio los instala): **File → Open** sobre esta carpeta.

```
./gradlew testDebugUnitTest   # tests
./gradlew assembleDebug       # APK en app/build/outputs/apk/debug/
```

## Origen

Esta versión sustituye a la demo web empaquetada en `nexus-android.zip` (WebView con una
comunidad de preguntas y respuestas simulada). De ella se conservan el flujo de compilación con
Release y firma opcional, y el contenido de logística (FIFO/FEFO, tiempos de conducción, Incoterms,
OTIF), integrado en las notas. Ambas apps tienen identificadores distintos y pueden convivir
instaladas.

## Otros proyectos de este repositorio

- [`turnos/`](turnos/README.md): planificación de turnos de trabajo, bajas, cambios, fichaje y horas para nómina.
- [`rademacher-muelles/`](rademacher-muelles/README.md): gestión de muelles y turnos de chóferes, con su [app Android](rademacher-android/LEEME.md).
