# Instalación en un servidor

## Si ya tienes Rademacher Muelles instalado

Se puede usar el mismo servidor, sin contratar nada más. Entra como `root` y ejecuta:

```bash
curl -fsSL https://raw.githubusercontent.com/nunezmichael74-ctrl/Nexus-android.-1/ccr-34060edd-gpc3j4/turnos/deploy/instalar-junto-a-muelles.sh | bash
```

Al terminar muestra la dirección y el PIN. Repite el mismo comando para actualizar. **No sigas los pasos de abajo en ese servidor**: los puertos 80 y 443 ya están ocupados.

Con dominio propio, crea antes su registro A y termina el comando con `| TURNOS_DOMAIN=turnos.tudominio.es bash`.

En esta variante, la carpeta es `/opt/nexus-turnos/turnos/deploy` y el servicio se llama `turnos` en vez de `app`.

# Instalación en un servidor nuevo

Hace falta un servidor Linux (VPS) con Ubuntu 24.04 y 1 GB de memoria o más, con IP pública, y un dominio o subdominio.

## 1. Apuntar el dominio

En el panel del dominio, crea un registro **A**, por ejemplo `turnos.tudominio.es`, con la IP del servidor. Compruébalo con `nslookup turnos.tudominio.es`: debe devolver esa IP.

## 2. Preparar el servidor

Entra con `ssh usuario@IP-DEL-SERVIDOR` y ejecuta:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

Sal con `exit` y vuelve a entrar. Si el proveedor tiene cortafuegos, abre los puertos 22, 80 y 443.

## 3. Descargar y configurar

```bash
git clone -b ccr-34060edd-gpc3j4 https://github.com/nunezmichael74-ctrl/Nexus-android.-1.git nexus
cd nexus/turnos/deploy
cp .env.example .env
chmod 600 .env
nano .env
```

Rellena `DOMAIN` (sin `https://`) y `ADMIN_PIN` (8 cifras o más, que no sean una fecha). El resto puede quedar vacío. Guarda con Ctrl+O, Intro y Ctrl+X.

## 4. Arrancar

```bash
docker compose up -d --build
docker compose ps
```

`app` debe acabar en `healthy`. Abre `https://TU-DOMINIO/panel`: el certificado se obtiene solo y puede tardar un minuto.

## 5. Copias de seguridad

Prueba `./copia.sh` y prográmala cada noche con `crontab -e`, añadiendo esta línea:

```
0 3 * * * $HOME/nexus/turnos/deploy/copia.sh >> $HOME/copia-turnos.log 2>&1
```

Guarda también copias fuera del servidor. Contienen datos personales: en un sitio con acceso restringido.

Para restaurar (sustituye los datos actuales):

```bash
docker compose stop app
docker compose run --rm -T --no-deps app tar xzf - -C /data < ~/copias-turnos/NOMBRE.tgz
docker compose start app
```

## Mantenimiento

- **Actualizar**: `./copia.sh && git pull && docker compose up -d --build`
- **Ver errores**: `docker compose logs --tail 50 app` (o `caddy`, si falla el certificado)
- **Cambiar el PIN**: edita `.env` y ejecuta `docker compose up -d`
- **Nunca** uses `docker compose down -v`: borra todos los datos.
