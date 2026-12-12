# Rademacher SL · Gestión de muelles y turnos (Girona)

Aplicación web para asignar los **14 muelles** a los chóferes, gestionar los **turnos por muelle** y permitir que el chófer avise desde su móvil de que ha **terminado la carga/descarga**, para que el siguiente sea llamado automáticamente. Interfaz del chófer en **19 idiomas**. Funciona en **Android (APK)** y en **iPhone** (app web instalable con avisos push).

## Flujo operativo

| Paso | Quién | Acción en la app |
|---|---|---|
| 1 | Chófer | Llega a oficina y entrega documentación (CMR, albarán, e-DA si lleva bebidas alcohólicas) |
| 2 | Oficina | `/oficina` → registra matrícula, transportista, operación y **muelle** (la app sugiere el más libre) |
| 3 | Oficina | Se genera un **ticket con código + QR** (imprimible) |
| 4 | Chófer | Escanea el QR → ve su muelle, su posición en la cola y quién está ahora en el muelle, **en su idioma** |
| 5 | Sistema | Cuando el muelle queda libre, el primero de la cola pasa a **"¡ES SU TURNO!"** (pantalla verde, sonido, vibración) |
| 6 | Chófer | Pulsa **"Estoy en el muelle"** y al terminar **"Carga/descarga finalizada"** |
| 7 | Sistema | Libera el muelle y llama automáticamente al siguiente chófer de la cola |

Estados: `En espera` → `Llamado (su turno)` → `En muelle` → `Finalizado` (o `Cancelado`).

## Pantallas

- **`/oficina`** (PIN): registro de llegadas, vista de los 14 muelles con su cola, mover chófer a otro muelle, adelantar en la cola, cerrar/abrir muelle (avería, limpieza…), finalizar/cancelar, reimprimir ticket y **enviar mensajes predefinidos** que el chófer recibe traducidos (acuda a oficina, documentos listos, retraso, abra puertas, motor/freno/calzos).
  KPIs del día: finalizados, cargas, descargas, **tiempo medio de espera** y **tiempo medio en muelle** (útiles para analizar el *dock-to-stock* y la saturación de muelles).
- **`/c/CÓDIGO`** (móvil del chófer): sin instalación ni registro. Idioma detectado del teléfono y seleccionable. **Si la oficina marca el idioma** (al registrar o después, en la tarjeta del camión), la pantalla del chófer cambia sola, aunque ya la tenga abierta; gana el último que lo cambie (oficina o chófer).
  - **iPhone (iOS 16.4+)**: Compartir → «Añadir a pantalla de inicio» y abrir desde el icono → botón «Activar avisos de turno». Recibe notificación de turno, cambio de muelle y mensajes de oficina aunque la app esté cerrada.
  - **Android en navegador** (Chrome): el mismo botón activa las notificaciones push sin instalar nada.
  - **Normas de seguridad automáticas al atracar** (lo marque el chófer, la oficina o el mozo): 1) apagar el motor, echar el freno de mano y poner los calzos, 2) seguir las indicaciones del mozo, 3) chaleco reflectante y botas de seguridad obligatorios. Llegan como notificación y como ventana que el chófer debe confirmar con «Entendido»; oficina y tablet de muelle ven si las ha confirmado.
  - Las suscripciones push se borran al cerrar la visita y solo se envían a los servicios de Apple, Google, Mozilla y Microsoft.
- **`/app`**: enlace único para el QR del cartel. En Android descarga el último APK; en iPhone muestra los pasos para instalar la app web (traducidos).
- **`/muelle`** (tablet de los mozos, con su propio PIN `MUELLE_PIN`): estado de cada muelle con la matrícula, botones grandes «Camión atracado» y «Finalizar · liberar muelle» (con confirmación). Sirve cuando el chófer olvida pulsar «Finalizada»: la app llama al siguiente al momento. Cada tablet puede mostrar solo sus muelles. Muestra destacadas las **observaciones de la oficina** del camión en el muelle (y las del siguiente); la oficina puede escribirlas o cambiarlas en cualquier momento con el botón 📝 y la tablet las recibe al instante. No ve nombres ni teléfonos ni puede registrar, mover o cancelar camiones.
- **`/pantalla`**: para una TV en la sala de chóferes; muestra los 14 muelles y rota el idioma cada 8 s.

Idiomas: español, catalán, inglés, francés, alemán, italiano, portugués, neerlandés, polaco, rumano, búlgaro, ruso, ucraniano, checo, lituano, turco, árabe, árabe marroquí (dariya) y chino simplificado (`public/i18n.js`). El árabe y la dariya se muestran de derecha a izquierda; un móvil en «árabe (Marruecos)» abre la dariya. Son traducciones fijas, no traducción automática en línea: funcionan sin internet externo y no envían datos a terceros. **Conviene que un hablante nativo revise cada idioma** antes de usarlo en producción.

## Puesta en marcha

Requisitos: Node.js 18 o superior. Única dependencia: `web-push` (avisos push).

```bash
cd rademacher-muelles
npm install
OFFICE_PIN=un_pin_seguro npm start      # http://localhost:3000
npm test                                 # pruebas de la API
```

Variables: `PORT` (3000), `OFFICE_PIN` (1234 por defecto: **cámbielo**), `MUELLE_PIN` (tablets de muelle; sin él, `/muelle` queda desactivado), `DOCKS` (14), `RETENTION_DAYS` (7), `DATA_FILE` (`data/state.json`).

Para producción (HTTPS, dominio, app Android, piloto y copias de seguridad) siga **[DESPLIEGUE.md](DESPLIEGUE.md)**. Incluye `Dockerfile` y `deploy/` (Docker Compose + Caddy con certificado HTTPS automático).

## Protección de datos (RGPD / LOPDGDD)

- Solo la matrícula es obligatoria; nombre y teléfono son opcionales.
- Las visitas cerradas se borran automáticamente a los `RETENTION_DAYS` días.
- La pantalla pública solo muestra matrículas, nunca nombres.
- Recomendado: cartel informativo en oficina sobre el tratamiento de datos.

## Limitaciones y siguientes pasos posibles

- En navegador, los avisos sonoros funcionan con la página abierta. La app Android avisa también en segundo plano; para garantía total con el móvil bloqueado: Firebase Cloud Messaging o SMS/WhatsApp.
- Datos en un fichero JSON: suficiente para un centro de 14 muelles. Si se integra con el SGA/WMS, se puede migrar a base de datos.
- App Android del chófer en [`../rademacher-android`](../rademacher-android/LEEME.md) (vibración y notificación de turno).
