#!/bin/sh
set -eu

# Si se definen BASIC_AUTH_USER y BASIC_AUTH_PASS, activa HTTP Basic Auth.
# Si se dejan vacías o comentadas, el juego abre directamente sin pedir usuario ni contraseña.
USUARIO="${BASIC_AUTH_USER:-}"
CONTRASENA="${BASIC_AUTH_PASS:-}"

if [ -n "${USUARIO}" ] && [ -n "${CONTRASENA}" ]; then
  htpasswd -bc /etc/nginx/.htpasswd "${USUARIO}" "${CONTRASENA}" >/dev/null 2>&1
  chown root:nginx /etc/nginx/.htpasswd
  chmod 640 /etc/nginx/.htpasswd
  cat > /etc/nginx/auth.conf <<'EOF'
auth_basic "Acceso privado - Departamento I+D+i";
auth_basic_user_file /etc/nginx/.htpasswd;
EOF
else
  rm -f /etc/nginx/.htpasswd
  echo "auth_basic off;" > /etc/nginx/auth.conf
fi

# Arranca el micro-servicio interno de ranking global (persistido en /data/ranking.json)
RANKING_PORT=3001 RANKING_FILE="${RANKING_FILE:-/data/ranking.json}" node /app/server/ranking.mjs &

exec nginx -g "daemon off;"
