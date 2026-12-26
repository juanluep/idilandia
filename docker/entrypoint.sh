#!/bin/sh
set -eu

# Genera el fichero .htpasswd en el arranque a partir de variables de entorno
USUARIO="${BASIC_AUTH_USER:-idilandia}"
CONTRASENA="${BASIC_AUTH_PASS:-actualizacion2026}"

if [ "${CONTRASENA}" = "actualizacion2026" ]; then
  echo "AVISO: usando contraseña por defecto. Define BASIC_AUTH_USER y BASIC_AUTH_PASS antes de publicar." >&2
fi

htpasswd -bc /etc/nginx/.htpasswd "${USUARIO}" "${CONTRASENA}" >/dev/null 2>&1
chown root:nginx /etc/nginx/.htpasswd
chmod 640 /etc/nginx/.htpasswd

exec nginx -g "daemon off;"
