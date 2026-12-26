# Publicación y despliegue — La Actualización (`idilandia.mosaico-web.com`)

El proyecto genera una **aplicación web estática (PWA)** servida con **nginx** detrás de **Traefik (HTTPS)**, bloqueada frente a buscadores (`noindex`, `noimageindex`, `robots.txt`) y protegida con **usuario y contraseña** (HTTP Basic Auth).

---

## Opción 1: Desplegar en el servidor con Traefik (compilando allí)

1. Copia o clona el repositorio en el servidor destino.
2. Crea tu fichero `.env` (no se sube a git) y ajusta tu contraseña y los nombres de tu instancia de Traefik:
   ```bash
   cp .env.example .env
   nano .env
   ```
   ```env
   DOMINIO=idilandia.mosaico-web.com
   BASIC_AUTH_USER=idilandia
   BASIC_AUTH_PASS=TuClaveSeguraAqui

   # Ajusta estos tres valores a los de tu Traefik si se llaman distinto
   TRAEFIK_NETWORK=traefik
   TRAEFIK_ENTRYPOINT_HTTPS=websecure
   TRAEFIK_CERTRESOLVER=letsencrypt
   ```
3. Construye y levanta el contenedor:
   ```bash
   docker compose up -d --build
   ```
4. Verifica que arranca sano (`healthy`) y abre `https://idilandia.mosaico-web.com/`:
   ```bash
   docker compose ps
   ```

---

## Opción 2: Exportar la imagen desde este Mac (`arm64`) a un servidor Linux (`amd64` / x86_64)

Si el servidor destino es `x86_64` (`linux/amd64`) y prefieres no compilar allí:

1. **En este Mac**, compila la imagen para `linux/amd64` y expórtala:
   ```bash
   docker buildx build --platform linux/amd64 -t la-actualizacion:latest --output type=docker,dest=la-actualizacion-amd64.tar .
   ```
   *(Si el servidor destino es ARM64, cambia `linux/amd64` por `linux/arm64`.)*
2. **Copia al servidor destino** solo estos 3 archivos:
   - `la-actualizacion-amd64.tar`
   - `docker-compose.yml`
   - `.env`
3. **En el servidor destino**, importa la imagen y arranca con `docker compose`:
   ```bash
   docker load -i la-actualizacion-amd64.tar
   docker compose up -d --no-build
   ```

---

## Instalación en el móvil (PWA con HTTPS)

Al servirse por **HTTPS** en `https://idilandia.mosaico-web.com/`, la instalación como app funciona de serie:

- **Android (Chrome):** abre `https://idilandia.mosaico-web.com/`, introduce usuario y contraseña, pulsa `⋮` → **«Instalar aplicación»**.
- **iPhone (Safari):** abre `https://idilandia.mosaico-web.com/`, introduce usuario y contraseña, pulsa **Compartir** (`□↑`) → **«Añadir a pantalla de inicio»**.

---

## Privacidad y seguridad incluidas

- **Autenticación HTTP Basic** gestionada en `nginx` en todas las rutas del juego, scripts e imágenes de compañeros (Traefik reenvía la cabecera `Authorization` sin configuración extra).
- **Triple bloqueo anti-indexación:**
  - `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />` en `index.html`.
  - Cabecera HTTP `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex` en todas las respuestas de `nginx`.
  - `robots.txt` con `Disallow: /` (accesible sin clave para que los rastreadores lo lean de inmediato).
- `.dockerignore` excluye `assets/originales` y `.env` de la imagen final.
