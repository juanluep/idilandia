# Etapa 1: compilación estática con Node y Vite
FROM node:22-alpine AS compilador

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN npm run build

# Etapa 2: servidor nginx ligero con protección por contraseña y cabeceras noindex
FROM nginx:1.27-alpine

RUN apk add --no-cache apache2-utils

COPY --from=compilador /app/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80

ENTRYPOINT ["/entrypoint.sh"]
