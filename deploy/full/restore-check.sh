#!/bin/sh
# Run inside db, feeding a custom-format pg_dump on stdin. Never touch the active DB.
set -eu
db="check_$(date +%s)_$$"
createdb -U postgres -O capy "$db"
trap 'dropdb -U postgres "$db"' EXIT
pg_restore -U postgres --role=capy --no-owner --no-acl --exit-on-error --single-transaction -d "$db"
psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 -c \
 'SELECT (SELECT count(*) FROM articles) AS articles, (SELECT count(*) FROM media) AS images, (SELECT max(installed_rank) FROM flyway_schema_history) AS migrations'
