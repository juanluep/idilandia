# Guía completa de implantación y actualización — `idilandia.mosaico-web.com`

Esta guía explica **qué subir**, **cómo implantar el juego paso a paso** en tu servidor con **Traefik** y **cómo actualizarlo en segundos** cada vez que cambies textos, personajes, sprites o mecánicas.

---

## 1. Requisitos previos en el servidor

1. **DNS:** crea un registro `A` (o `CNAME`) para `idilandia.mosaico-web.com` apuntando a la IP pública de tu servidor.
2. **Docker + Docker Compose** instalados (`docker compose version`).
3. **Traefik** funcionando en el servidor con HTTPS (Let's Encrypt). Anota estos 3 nombres exactos de tu configuración actual de Traefik:
   - Nombre de la **red Docker** de Traefik (ejemplo habitual: `traefik`, `proxy` o `web`). Puedes verlo con:
     ```bash
     docker network ls
     ```
   - Nombre del **entrypoint HTTPS** (habitualmente `websecure` o `https`).
   - Nombre del **certresolver** de certificados TLS (habitualmente `letsencrypt` o `myresolver`).

---

## 2. Qué archivos hay que subir (y cuáles NO)

### SÍ hay que subir al servidor (por ejemplo a `/opt/idilandia`)
- `Dockerfile`
- `docker-compose.yml`
- `.dockerignore`
- `.env.example`
- `package.json` y `package-lock.json`
- `tsconfig.json`, `vite.config.ts`, `index.html`
- Carpeta `docker/` (`nginx.conf`, `entrypoint.sh`)
- Carpeta `src/` (código y todos los JSON editables en `src/data/`)
- Carpeta `public/` (`sprites/`, `mapa/`, `iconos/`, `manifest.webmanifest`, `sw.js`, `robots.txt`)
- Carpeta `scripts/` (incluye `actualizar-servidor.sh`)

### NO hace falta subir (y conviene excluir)
- `node_modules/` (se instala limpio dentro de Docker al compilar)
- `dist/` (se genera limpio dentro de Docker con `npm run build`)
- `assets/originales/` (dibujos en bruto con fondo magenta; el juego solo usa los PNG ya procesados en `public/sprites/`)
- `.env` (se crea directamente en el servidor con tu contraseña real)
- `.DS_Store`

> **Nota sobre seguridad:** incluso si subieras todo el repositorio por git, `.dockerignore` ya impide que `assets/originales/` o `.env` entren en la imagen Docker final.

---

## 3. Primera implantación paso a paso

### Paso 1: Subir el proyecto al servidor

Elige **uno** de estos dos métodos (el **Método A** con Git privado es el más cómodo si vas a actualizar a menudo):

#### Método A — Con repositorio Git privado (GitHub / GitLab / Gitea) *(recomendado)*
1. En este Mac, sube el repositorio a un **repo privado**:
   ```bash
   git remote add origin <URL_DE_TU_REPO_PRIVADO>
   git push -u origin main
   ```
2. En el servidor destino:
   ```bash
   sudo mkdir -p /opt/idilandia
   sudo chown "$USER:$USER" /opt/idilandia
   git clone <URL_DE_TU_REPO_PRIVADO> /opt/idilandia
   cd /opt/idilandia
   ```

#### Método B — Sin Git remoto (subida directa desde tu Mac con `rsync` por SSH)
1. En el servidor destino, crea la carpeta una sola vez:
   ```bash
   sudo mkdir -p /opt/idilandia
   sudo chown "$USER:$USER" /opt/idilandia
   ```
2. Desde este Mac, en la carpeta del proyecto, ejecuta:
   ```bash
   rsync -avz --delete \
     --exclude '.git' \
     --exclude 'node_modules' \
     --exclude 'dist' \
     --exclude '.env' \
     --exclude '.DS_Store' \
     --exclude 'assets/originales' \
     ./ usuario@TU_SERVIDOR:/opt/idilandia/
   ```

---

### Paso 2: Crear el fichero `.env` en el servidor (solo la primera vez)

Dentro de `/opt/idilandia` en el servidor:

```bash
cd /opt/idilandia
cp .env.example .env
nano .env
```

Rellena con tus datos reales:

```env
DOMINIO=idilandia.mosaico-web.com

# Usuario y contraseña que pedirá el navegador al departamento
BASIC_AUTH_USER=idilandia
BASIC_AUTH_PASS=PON_AQUI_UNA_CLAVE_SEGURA

# Ajusta estos 3 valores a los de tu Traefik
TRAEFIK_NETWORK=traefik
TRAEFIK_ENTRYPOINT_HTTPS=websecure
TRAEFIK_CERTRESOLVER=letsencrypt
```

Guarda y protege el archivo para que solo lo lea tu usuario:

```bash
chmod 600 .env
```

---

### Paso 3: Construir y arrancar el contenedor

```bash
cd /opt/idilandia
docker compose up -d --build
```

Comprueba que arranca sano (`healthy`) y sin errores:

```bash
docker compose ps
docker compose logs --tail 30
```

---

### Paso 4: Verificar que todo funciona bien

1. **Bloqueo sin contraseña** (debe responder `401 Unauthorized` y cabecera `X-Robots-Tag: noindex...`):
   ```bash
   curl -sI https://idilandia.mosaico-web.com/
   ```
2. **Bloqueo de buscadores** (`robots.txt` debe responder `200` con `Disallow: /`):
   ```bash
   curl -s https://idilandia.mosaico-web.com/robots.txt
   ```
3. **Acceso desde tu móvil:**
   - Abre `https://idilandia.mosaico-web.com/`.
   - Introduce `BASIC_AUTH_USER` y `BASIC_AUTH_PASS`.
   - Verifica portada, intro, catálogo, sonido 8-bit y partida.
   - **Instalar como app (PWA):**
     - Android (Chrome): menú `⋮` → **«Instalar aplicación»**.
     - iPhone (Safari): **Compartir** (`□↑`) → **«Añadir a pantalla de inicio»**.

---

## 4. Cómo actualizar la webapp cuando hagas cambios

Gracias a la arquitectura montada:
- **Vite** versiona automáticamente los bundles JS/CSS con hash nuevo en cada build (`assets/index-<hash>.js`).
- **nginx** sirve `index.html`, `sw.js` y `manifest.webmanifest` con `no-cache`, y revalida imágenes (`sprites/`, `mapa/`) por `ETag`.
- **El Service Worker (`public/sw.js`)** usa estrategia **red primero** para HTML, sprites y mapa (y caché solo si no hay conexión).
- **Resultado:** en cuanto actualizas el contenedor, **todos los móviles reciben la nueva versión automáticamente al recargar**, sin tener que reinstalar la PWA ni borrar caché.

### Si haces cambios en textos, equilibrio, código o sprites:

1. *(Solo si has tocado dibujos nuevos en `assets/originales/`)* ejecuta primero en este Mac:
   ```bash
   npm run procesar-sprites
   ```
2. **Si usas Método A (Git privado):**
   - En este Mac:
     ```bash
     git add -A
     git commit -m "feat: describir cambio"
     git push
     ```
   - En el servidor (un solo comando):
     ```bash
     /opt/idilandia/scripts/actualizar-servidor.sh
     ```
     *(Hace `git pull`, `docker compose up -d --build`, y limpia imágenes antiguas; tarda unos 10–15 s gracias a la caché de capas de Docker.)*

3. **Si usas Método B (`rsync` sin Git):**
   - En este Mac (un solo comando que sube solo lo modificado y reconstruye en remoto):
     ```bash
     rsync -avz --delete \
       --exclude '.git' --exclude 'node_modules' --exclude 'dist' \
       --exclude '.env' --exclude '.DS_Store' --exclude 'assets/originales' \
       ./ usuario@TU_SERVIDOR:/opt/idilandia/ \
     && ssh usuario@TU_SERVIDOR "/opt/idilandia/scripts/actualizar-servidor.sh"
     ```

### Si solo quieres cambiar la contraseña de acceso
No hace falta recompilar la imagen: edita `.env` en el servidor y recrea el contenedor:
```bash
cd /opt/idilandia
nano .env
docker compose up -d --force-recreate
```

---

## 5. Solución rápida de problemas frecuentes

- **Error `network traefik declared as external, but could not be found`:** el nombre de la red de tu Traefik no es `traefik`. Ejecuta `docker network ls`, mira el nombre real y ponlo en `TRAEFIK_NETWORK` dentro de `.env`.
- **Error `404 page not found` de Traefik:** revisa que `TRAEFIK_ENTRYPOINT_HTTPS` coincida con el entrypoint HTTPS de tu Traefik (por ejemplo `websecure` o `https`) y que el contenedor aparezca en el dashboard/logs de Traefik.
- **Certificado autofirmado / aviso HTTPS:** revisa que `TRAEFIK_CERTRESOLVER` coincida con el `certificatesResolvers` definido en tu Traefik y que el DNS de `idilandia.mosaico-web.com` apunte ya a la IP del servidor.
- **No se ven cambios tras actualizar en iPhone:** cierra por completo la app instalada (deslizando hacia arriba) y vuélvela a abrir; el Service Worker descargará el nuevo `index.html` y el nuevo bundle al instante.
