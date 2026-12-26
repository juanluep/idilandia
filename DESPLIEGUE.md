# Publicación y despliegue — La Actualización

El proyecto genera una **aplicación web estática (PWA)** servida con **nginx**, bloqueada frente a buscadores (`noindex`, `noimageindex`, `robots.txt`) y protegida con **usuario y contraseña** (HTTP Basic Auth).

---

## Opción 1: Desplegar en otro servidor con `docker compose` (compilando allí)

1. Copia o clona el repositorio en el servidor destino.
2. Crea tu fichero `.env` (no se sube a git) con las credenciales definitivas:
   ```bash
   cp .env.example .env
   nano .env
   ```
   Variables disponibles en `.env`:
   ```env
   PUERTO_WEB=8080
   BASIC_AUTH_USER=idilandia
   BASIC_AUTH_PASS=TuClaveSeguraAqui
   ```
3. Construye y levanta el contenedor:
   ```bash
   docker compose up -d --build
   ```
4. Comprueba que está sano (`healthy`):
   ```bash
   docker compose ps
   ```

---

## Opción 2: Exportar la imagen desde este Mac (`arm64`) a un servidor Linux (`amd64` / x86_64) sin llevar el código

Si el servidor destino es un PC/VPS/NAS `x86_64` (`linux/amd64`) y prefieres no compilar allí:

1. **En este Mac**, compila la imagen para `linux/amd64` y guárdala en un `.tar`:
   ```bash
   docker buildx build --platform linux/amd64 -t la-actualizacion:latest --output type=docker,dest=la-actualizacion-amd64.tar .
   ```
   *(Si el servidor destino es Raspberry Pi / ARM64, cambia `linux/amd64` por `linux/arm64`.)*
2. **Copia al servidor destino** solo estos 3 archivos:
   - `la-actualizacion-amd64.tar`
   - `docker-compose.yml`
   - `.env` (con tu `BASIC_AUTH_USER`, `BASIC_AUTH_PASS` y `PUERTO_WEB`)
3. **En el servidor destino**, importa la imagen y arranca con `docker compose`:
   ```bash
   docker load -i la-actualizacion-amd64.tar
   docker compose up -d --no-build
   ```

---

## Opción 3: Despliegue detrás de HTTPS / Proxy inverso (recomendado para instalar la PWA)

> Para que Android Chrome e iPhone Safari permitan **«Instalar aplicación / Añadir a pantalla de inicio»**, la URL pública debe servirse por **HTTPS** (por ejemplo con Caddy, Traefik, Nginx Proxy Manager o Cloudflare Tunnel apuntando al puerto `PUERTO_WEB` del contenedor).

- **Android (Chrome):** abre la URL HTTPS, introduce usuario y contraseña, pulsa `⋮` → **«Instalar aplicación»**.
- **iPhone (Safari):** abre la URL HTTPS, introduce usuario y contraseña, pulsa **Compartir** (`□↑`) → **«Añadir a pantalla de inicio»**.

---

## Privacidad y seguridad incluidas

- **Autenticación HTTP Basic** en todas las rutas del juego, scripts e imágenes de compañeros.
- **Triple bloqueo anti-indexación:**
  - `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />` en `index.html`.
  - Cabecera HTTP `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex` en todas las respuestas de `nginx`.
  - `robots.txt` con `Disallow: /`.
- `.dockerignore` excluye `assets/originales` y `.env` de la imagen final.
