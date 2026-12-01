#!/bin/bash
# -----------------------------------------------------------------------------
# Inicializa la base de datos ejecutando los scripts en orden.
# Lo usa el servicio "db-init" de docker-compose (se ejecuta una vez y termina).
# Todos los scripts son idempotentes: re-ejecutarlo no duplica datos.
# -----------------------------------------------------------------------------
set -euo pipefail

: "${MSSQL_SA_PASSWORD:?Falta MSSQL_SA_PASSWORD}"
: "${APP_DB_USER:?Falta APP_DB_USER}"
: "${APP_DB_PASSWORD:?Falta APP_DB_PASSWORD}"

DB_HOST="${DB_HOST:-db}"
SCRIPTS_DIR="${SCRIPTS_DIR:-/scripts}"
SQLCMD="/opt/mssql-tools18/bin/sqlcmd"

# -C confía en el certificado autofirmado del contenedor, -b aborta ante errores,
# -I activa QUOTED_IDENTIFIER (necesario para índices filtrados y funciones JSON).
run_sql() {
  "$SQLCMD" -S "$DB_HOST" -U sa -P "$MSSQL_SA_PASSWORD" -C -b -I "$@"
}

echo ">> Esperando a SQL Server en ${DB_HOST}..."
for i in $(seq 1 60); do
  if run_sql -Q "SELECT 1" > /dev/null 2>&1; then
    break
  fi
  if [ "$i" -eq 60 ]; then
    echo "SQL Server no respondió a tiempo" >&2
    exit 1
  fi
  sleep 2
done

for script in 00_base_datos.sql 01_tablas.sql 02_funciones_y_procedimientos.sql 03_seguridad.sql; do
  echo ">> Ejecutando ${script}"
  run_sql -i "${SCRIPTS_DIR}/${script}"
done

echo ">> Ejecutando 04_usuario_app.sql (usuario: ${APP_DB_USER})"
run_sql -i "${SCRIPTS_DIR}/04_usuario_app.sql" \
  -v APP_DB_USER="${APP_DB_USER}" APP_DB_PASSWORD="${APP_DB_PASSWORD}"

echo ">> Ejecutando 05_datos_prueba.sql"
run_sql -i "${SCRIPTS_DIR}/05_datos_prueba.sql"

echo ">> Base de datos lista."
