# Nexus Turnos

Planificación de turnos para almacén y transporte: cuadrante automático, cobertura de bajas, cambios entre
compañeros, avisos y horas del mes. No registra entradas ni salidas.

- **`/panel`** (responsable, con PIN): cuadrante, bajas, cambios, horas, equipo y ajustes.
- **`/`** (empleado, con código personal): horario, compañeros, ofertas, cambios y vacaciones. Se instala
  en el móvil desde el navegador (en iPhone: Compartir → «Añadir a pantalla de inicio»).

## Probarla

```bash
cd turnos
npm install
npm run demo     # http://localhost:3000/panel, PIN 123456, almacén ficticio de 18 personas
npm test
```

La demo guarda sus datos aparte, en `data/demo`; bórrela para empezar de cero. Requiere Node.js 20 o superior.

## Qué hace

| Módulo | Funcionamiento |
|---|---|
| Generación | Cubre el mínimo por puesto, día y turno. Orden de prioridad: reglas legales, cobertura, menos extras y coste, reparto equilibrado. Conserva los turnos puestos a mano. |
| Bajas | Registrar una ausencia solo la guarda y deja sus turnos sin asignar: no propone ni avisa a nadie. Si coincide en algún día con otra ausencia de la misma persona, manda la nueva y la anterior conserva el resto de días. Si el responsable quiere cubrir uno, lo abre en Cuadrante y elige a una persona o pulsa «Ofrecer al equipo», que envía la oferta a los 5 mejores candidatos. El primero que acepta queda asignado, pendiente de aprobación. Si todos rechazan, sigue con los siguientes. |
| Conflictos | Detecta solapes, descansos, horas, noches, habilidades, ausencias y huecos; propone solución para cada uno. Con conflictos no se puede publicar. Una semana publicada no admite cambios que incumplan. |
| Cambios | El empleado solo ve cambios válidos. Se vuelve a validar cuando acepta el compañero y cuando aprueba el responsable. |
| Avisos | Push, email y WhatsApp, para el equipo y el responsable. Las cuentas que envían se configuran en Ajustes, con un envío de prueba. El aviso queda siempre en la app aunque falle un canal. |
| Horas | Horas del mes por persona según las semanas publicadas: ordinarias, extra, festivo, noche y ausencias, con descarga en CSV. Son horas **planificadas**: no sustituyen al registro diario de jornada que la empresa debe llevar (art. 34.9 ET). |

**Sobre la «IA»**: es un motor de optimización con restricciones (`lib/motor.js`), no un modelo de lenguaje. Para
cumplir la ley es lo adecuado: aplica las reglas siempre igual, explica cada decisión y no envía datos a terceros.

## Configuración de 14 muelles

Una instalación nueva arranca con `plantillas/almacen-14-muelles.json`: puestos en los muelles 1-2, 3-4, 5-6, 7-8, 9, 12-13 y 14, con una persona de mañana y otra de tarde de lunes a viernes. Los muelles 1-4 se reparten entre quienes no tienen puesto habitual; los muelles 10 y 11 constan como deshabilitados. El personal restante va a Refuerzo de muelles (dos personas de mañana y una de tarde), que ubica palets y ayuda en la carga y descarga. Es un puesto de **refuerzo**: si falta gente, queda sin cubrir antes que un muelle. Todos los puestos exigen la habilidad «Carretilla»: márcala en Equipo solo a quien esté autorizado. Con `PLANTILLA=vacia` arranca sin puestos.

- **Muelles**: vista semanal por muelle, con los camiones previstos de la semana. El equipo ve en «Hoy» los de esta semana y la siguiente. Los muelles de cada puesto se indican en Ajustes.
- **Puesto y turno habituales** de cada persona (en Equipo): el generador los respeta y solo pone a otra persona si falta la titular.
- **Horario de la semana** (en Cuadrante): hora de entrada de cada puesto según los camiones previstos y las personas disponibles. De mañana se entra de 06:00 a 10:00 y de tarde de 11:00 a 14:00, cada media hora; la salida conserva la duración del turno (con 8 h, de 14:00 a 18:00 y de 19:00 a 22:00). Al crear o editar un turno suelto se eligen las mismas franjas. Solo afecta a esa semana; las demás usan el horario de Ajustes. Si la semana estaba publicada, vuelve a borrador.
- **Rotación semanal** (en Equipo; se activa sola al arrancar si ya hay equipo, salvo que se desactive): cada persona cambia cada semana de turno y de puesto, y pasa por todas las plazas. Sustituye a los puestos habituales. Parte de la última semana publicada y se puede corregir plaza por plaza. Los borradores sin cambios a mano se actualizan solos; las semanas publicadas, no: Cuadrante avisa si no siguen la rotación y permite aplicarla. Con un número impar de plazas, una persona repite mañana cada semana. Quien tenga marcada la casilla «Muelle fijo» se queda en su puesto habitual; si su turno está sin fijar, alterna mañana y tarde.
- **Festivos** (en Ajustes): el generador no planifica turnos y cada uno resta un día de contrato. Para trabajar un festivo, pulsa su casilla en el Cuadrante y asigna a alguien, o deja el turno sin asignar y ofrécelo al equipo tras publicar. Todas esas horas cuentan como extra y salen en su propia columna de Horas.
  La plantilla trae el calendario de 2027 de la ciudad de Girona: 12 festivos de Cataluña (Orden EMT/52/2026) y 2 locales, 26 de julio y 29 de octubre. Actualízalo cada año.
- **Cargar archivo**: con la app sin equipo ni turnos, el panel admite un JSON con `empleados`, `ausencias`, `turnos` y `volumenes`. Contiene datos personales: no lo subas al repositorio.

Los turnos son de 8 horas. Para hacer horas extra, alarga el turno o añade otro: el panel cuenta lo que pasa del contrato semanal y no deja publicar una semana que supere los topes de Ajustes.

Una ausencia «Sin concretar» bloquea esos días, pero no suma en Horas hasta indicar su motivo en Bajas y ausencias.

## Reglas aplicadas

Valores iniciales, del Estatuto de los Trabajadores (RDL 2/2015). En **Ajustes** se adaptan al convenio.

| Regla | Valor | Artículo |
|---|---|---|
| Descanso entre jornadas | 12 h | 34.3 |
| Jornada diaria | 9 h (menores, 8 h) | 34.3 |
| Jornada semanal | 40 h de promedio anual; tope de 48 h con extras | 34.1, Directiva 2003/88/CE |
| Descanso semanal | 36 h seguidas (menores, 48 h) | 37.1 |
| Pausa | 15 min si pasa de 6 h (menores, 30 min si pasa de 4 h 30) | 34.4 |
| Horas extra | 80 al año; ninguna en semanas con noches ni a menores | 35.2, 36.1, 6.3 |
| Noches | 2 semanas seguidas salvo voluntarios; menores, ninguna | 36.3, 6.2 |
| Tiempo parcial | Solo las complementarias pactadas | 12 |

**Contraste estos valores con su convenio y con el [texto consolidado del BOE](https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430)**
antes de usarla en producción. La aplicación ayuda a cumplir, no sustituye a la asesoría laboral.

### Lo que no controla

- **Conductores**: no aplica el Reglamento (CE) 561/2006 (conducción y descanso) ni lee tacógrafos. Sirve para
  personal de almacén y oficina, no para planificar conducción.
- La acumulación del descanso semanal en 14 días, la distribución irregular de la jornada y los festivos.
- El promedio nocturno de 8 h en 15 días solo se avisa; no se calcula.
- Las 80 h anuales se cuentan sobre lo planificado, sin descontar las compensadas con descanso.
- No silencia avisos fuera de horario (desconexión digital, art. 88 LOPDGDD).

## Puesta en marcha

Las notificaciones push y la instalación en el móvil **exigen HTTPS**. Guía completa paso a paso en [deploy/INSTALACION.md](deploy/INSTALACION.md). Resumen, con un servidor Linux y un dominio:

```bash
cd turnos/deploy
cp .env.example .env     # rellenar DOMAIN y ADMIN_PIN
docker compose up -d
```

1. **Ajustes**: habilidades, turnos, puestos, personas necesarias y reglas del convenio.
2. **Equipo**: cada persona con contrato, habilidades y disponibilidad. Pulse su código para copiar el mensaje de acceso.
3. **Cuadrante**: Generar, revisar y Publicar.

| Variable | Uso |
|---|---|
| `ADMIN_PIN` | PIN del panel. Si falta, se genera uno en cada arranque y se muestra en la consola |
| `PORT`, `DATA_DIR`, `TZ` | 3000, `./data`, `Europe/Madrid` |
| `PUBLIC_URL` | Dirección pública, para los enlaces de los emails |
| `SMTP_URL`, `EMAIL_FROM` | Activan el email sin pasar por el panel. Lo guardado en el panel manda |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE`, `WHATSAPP_LANG` | Activan WhatsApp sin pasar por el panel (Cloud API de Meta, de pago). Necesita una plantilla aprobada con `{{1}}` = nombre y `{{2}}` = texto. `WHATSAPP_API` permite fijar otra versión |
| `TRUST_PROXY` | `1` solo si hay un proxy delante |

**Copias de seguridad**: `deploy/copia.sh` guarda la carpeta de datos (`estado.json`, `vapid.json`, `canales.json`). `canales.json` lleva la contraseña del correo y la clave de WhatsApp: trata las copias como secretas.

## Protección de datos

- El email y el WhatsApp personales solo se usan si el empleado los activa en su app, donde también los escribe; puede quitarlos cuando quiera.
- Los avisos al responsable por email o WhatsApp no dicen el motivo de una ausencia.
- Los compañeros ven nombre, puesto y horario; nunca el motivo de una ausencia. No hay campo para diagnósticos.
- Sin fichaje, geolocalización ni biometría.
- Al quitar a alguien se borran su email y teléfono, y se conservan sus turnos pasados. Avisos y ofertas se borran a los 90 días.

## Límites técnicos

Un solo centro y un solo PIN de responsable. Los datos van en ficheros: adecuado para un equipo de hasta unas
100 personas; para más, conviene migrar a base de datos. Las horas se exportan en CSV genérico, no en el formato de un
programa de nóminas concreto.
