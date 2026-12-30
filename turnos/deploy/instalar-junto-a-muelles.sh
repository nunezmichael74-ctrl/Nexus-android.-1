#!/usr/bin/env bash
# Instala Nexus Turnos en el servidor donde ya funciona Rademacher Muelles. Ejecutar como root.
# No modifica los archivos de esa app: añade dos archivos en su carpeta deploy y comparte su HTTPS.
# Se puede repetir para actualizar: conserva el PIN y los datos.
# Dominio propio (opcional): TURNOS_DOMAIN=turnos.empresa.es
set -euo pipefail

# Todo va dentro de una función: con "curl | bash" se lee entero antes de empezar y ningún paso
# puede consumir el resto del instalador por la entrada estándar.
instalar() {

REPO="${TURNOS_REPO:-https://github.com/nunezmichael74-ctrl/Nexus-android.-1.git}"
RAMA="${TURNOS_RAMA:-ccr-34060edd-gpc3j4}"
DIR="${TURNOS_DIR:-/opt/nexus-turnos}"
MUELLES="${MUELLES_DEPLOY:-/opt/rademacher/rademacher-muelles/deploy}"
AQUI="$DIR/turnos/deploy"

di() { printf '\n==> %s\n' "$*"; }
fin() { echo "ERROR: $*" >&2; exit 1; }
responde() { for _ in $(seq 1 "$2"); do curl -fsS -m 5 "$1" >/dev/null 2>&1 && return 0; sleep 2; done; return 1; }

[ "$(id -u)" -eq 0 ] || fin "ejecútelo como root."
[ -f "$MUELLES/.env" ] || fin "no encuentro la app de muelles en $MUELLES. No se ha cambiado nada."
MUELLES_URL="https://$(sed -n 's/^DOMAIN=//p' "$MUELLES/.env" | tail -1)"
responde "$MUELLES_URL/api/health" 3 || fin "la app de muelles no responde en $MUELLES_URL. Arréglela antes; no se ha cambiado nada."

di "1/4 Descargando Nexus Turnos"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull -q --ff-only
else git clone -q --depth 1 -b "$RAMA" "$REPO" "$DIR"; fi

di "2/4 Configuración"
cd "$AQUI"
if [ ! -f .env ]; then
  if [ -z "${TURNOS_DOMAIN:-}" ]; then
    IP="$(curl -fsS4 https://api.ipify.org || curl -fsS4 https://ifconfig.me)"
    TURNOS_DOMAIN="turnos.${IP//./-}.sslip.io"
  fi
  PIN="$(shuf -i 10000000-99999999 -n 1)"
  (umask 077; printf 'COMPOSE_FILE=compartido.yml\nDOMAIN=%s\nADMIN_PIN=%s\n' "$TURNOS_DOMAIN" "$PIN" > .env)
fi
DOMINIO="$(sed -n 's/^DOMAIN=//p' .env | tail -1)"
PIN="$(sed -n 's/^ADMIN_PIN=//p' .env | tail -1)"

di "3/4 Arrancando Nexus Turnos (la primera vez tarda 1-2 minutos)"
docker network inspect nexus-turnos >/dev/null 2>&1 || docker network create nexus-turnos >/dev/null
docker compose up -d --build

di "4/4 Conectando con el HTTPS de la app de muelles (corte de unos segundos)"
cat > "$MUELLES/turnos.caddyfile" <<CADDY
import /etc/caddy/Caddyfile

$DOMINIO {
	encode gzip
	reverse_proxy nexus-turnos:3000
}
CADDY
cat > "$MUELLES/docker-compose.override.yml.nuevo" <<'YML'
# Añadido por Nexus Turnos. Para quitarlo: borre este archivo y ejecute "docker compose up -d".
services:
  caddy:
    command: caddy run --config /etc/caddy/turnos.caddyfile --adapter caddyfile
    volumes:
      - ./turnos.caddyfile:/etc/caddy/turnos.caddyfile:ro
    networks: [default, nexus-turnos]
networks:
  nexus-turnos:
    external: true
YML
cd "$MUELLES"
if [ -f docker-compose.override.yml ] && ! grep -q 'Añadido por Nexus Turnos' docker-compose.override.yml; then
  rm docker-compose.override.yml.nuevo
  fin "ya existe otro $MUELLES/docker-compose.override.yml. La app de muelles sigue igual."
fi
mv docker-compose.override.yml.nuevo docker-compose.override.yml
if ! docker compose run --rm -T --no-deps caddy caddy validate --config /etc/caddy/turnos.caddyfile --adapter caddyfile >/tmp/nexus-turnos-caddy.log 2>&1; then
  tail -3 /tmp/nexus-turnos-caddy.log >&2
  rm -f docker-compose.override.yml turnos.caddyfile
  fin "configuración HTTPS no válida (¿dominio mal escrito en $AQUI/.env?). La app de muelles no se ha reiniciado."
fi
if ! docker compose up -d --no-deps --force-recreate caddy || ! responde "$MUELLES_URL/api/health" 20; then
  echo "La app de muelles no responde: deshago el cambio." >&2
  rm -f docker-compose.override.yml turnos.caddyfile
  docker compose up -d --no-deps --force-recreate caddy
  responde "$MUELLES_URL/api/health" 30 || fin "la app de muelles sigue sin responder. Ejecute en $MUELLES: docker compose up -d"
  fin "no se ha podido conectar. La app de muelles funciona con su configuración anterior."
fi

if [ -d /etc/cron.d ]; then
  printf 'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin\n0 3 * * * root %s/copia.sh /root/copias-turnos >> /var/log/copia-turnos.log 2>&1\n' "$AQUI" > /etc/cron.d/nexus-turnos
fi

if responde "https://$DOMINIO/api/salud" 45; then ESTADO="funcionando"
else ESTADO="aún sin certificado HTTPS; espere unos minutos (docker compose -f $MUELLES/docker-compose.yml logs caddy)"; fi
cat <<FIN

============================================================
  Nexus Turnos: $ESTADO
============================================================
  Panel:    https://$DOMINIO/panel
  PIN:      $PIN   (guárdelo; está en $AQUI/.env)
  Equipo:   https://$DOMINIO
  Copias:   cada noche en /root/copias-turnos (30 días)
  App de muelles: comprobada, sigue en $MUELLES_URL
============================================================
FIN
}

instalar </dev/null
