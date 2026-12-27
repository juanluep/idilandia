# Etapa 1: compilación estática con Node y Vite
FROM node:22-alpine AS compilador

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY server ./server
COPY src ./src

RUN npm run build

# Etapa 2: servidor nginx ligero + micro-API Node para el ranking global persistente
FROM nginx:1.27-alpine

RUN apk add --no-cache apache2-utils nodejs && mkdir -p /app/server /data

COPY --from=compilador /app/dist /usr/share/nginx/html
COPY server/ranking.mjs /app/server/ranking.mjs
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80

ENTRYPOINT ["/entrypoint.sh"]
