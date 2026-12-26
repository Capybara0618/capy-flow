#!/bin/sh
# Runs only when the official Postgres image creates a fresh data directory.
set -eu
psql -v ON_ERROR_STOP=1 --username postgres --dbname capy_studio --set=pass="$APP_PASSWORD" <<'SQL'
CREATE ROLE capy LOGIN PASSWORD :'pass';
ALTER DATABASE capy_studio OWNER TO capy;
ALTER SCHEMA public OWNER TO capy;
SQL
