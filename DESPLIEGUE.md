# Publicación y despliegue — La Actualización

El proyecto genera una **aplicación web estática (PWA)** servida con **nginx**, bloqueada frente a buscadores (`noindex`, `noimageindex`, `robots.txt`) y protegida con **usuario y contraseña** (HTTP Basic Auth).

## 1. Arrancar con Docker Compose (recomendado)

1. Crea tu fichero `.env` a partir de la plantilla (no se sube a git):
   ```bash
   cp .env.example .env
   ```
2. Edita `.env` y define tu usuario y contraseña (`BASIC_AUTH_USER` y `BASIC_AUTH_PASS`) y el puerto (`PUERTO_WEB`, por defecto `8080`).
3. Construye y levanta el contenedor:
   ```bash
   docker compose up -d --build
   ```
4. Abre `http://<tu-servidor>:8080/` (o tu dominio con HTTPS delante, por ejemplo Caddy, Traefik o Nginx Proxy Manager).

## 2. Arrancar directamente con `docker run`

```bash
docker build -t la-actualizacion .
docker run -d --name la-actualizacion \
  -p 8080:80 \
  -e BASIC_AUTH_USER=idilandia \
  -e BASIC_AUTH_PASS=TuClaveSecreta \
  la-actualizacion
```

## 3. Instalación en el móvil (PWA)

> Para que los navegadores móviles permitan instalar la PWA en la pantalla de inicio, sirve el contenedor detrás de **HTTPS** (por ejemplo Caddy, Cloudflare Tunnel o Nginx Proxy Manager). En red local para pruebas también funciona directamente en el navegador.

- **Android (Chrome):** abre la URL, introduce usuario y contraseña, pulsa el menú `⋮` y elige **«Instalar aplicación»** o **«Añadir a pantalla de inicio»**.
- **iPhone (Safari):** abre la URL, introduce usuario y contraseña, pulsa el botón **Compartir** (`□↑`) y elige **«Añadir a pantalla de inicio»**.

## 4. Privacidad y seguridad incluidas

- **Autenticación HTTP Basic** en todas las rutas del juego, scripts e imágenes de compañeros.
- **Triple bloqueo anti-indexación:**
  - `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />` en `index.html`.
  - Cabecera HTTP `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex` en todas las respuestas de `nginx`.
  - `robots.txt` con `Disallow: /`.
- `.dockerignore` excluye `assets/originales` y `.env` de la imagen final.
