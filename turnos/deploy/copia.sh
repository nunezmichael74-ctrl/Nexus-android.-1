#!/bin/sh
# Copia de seguridad de los datos. Guarda los últimos 30 días en ~/copias-turnos (o en la carpeta indicada).
set -eu
cd "$(dirname "$0")"
destino="${1:-$HOME/copias-turnos}"
umask 077
mkdir -p "$destino"
f="$destino/turnos-$(date +%F-%H%M).tgz"
servicio=$(docker compose config --services | grep -v '^caddy$')
docker compose exec -T "$servicio" tar czf - -C /data . > "$f.tmp"
tar tzf "$f.tmp" | grep -q estado.json
mv "$f.tmp" "$f"
find "$destino" -name 'turnos-*.tgz' -mtime +30 -delete
echo "Copia guardada en $f"
