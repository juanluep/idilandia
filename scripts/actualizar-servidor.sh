#!/usr/bin/env sh
set -eu

# Script de actualización en un paso dentro del servidor destino
cd "$(dirname "$0")/.."

if [ -d .git ] && git remote get-url origin >/dev/null 2>&1; then
  echo ">> Descargando últimos cambios desde git..."
  git pull --ff-only
fi

echo ">> Recompilando y reiniciando el contenedor con Docker Compose..."
docker compose up -d --build --remove-orphans

echo ">> Limpiando imágenes antiguas sin uso..."
docker image prune -f >/dev/null 2>&1 || true

echo ">> Estado actual:"
docker compose ps
