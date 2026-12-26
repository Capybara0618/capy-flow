#!/bin/sh
set -eu
umask 077
while :; do
  path="/backups/flow-$(date -u +%Y%m%dT%H%M%SZ).dump"
  pg_dump -Fc --no-owner --no-acl -f "$path.part"
  pg_restore --list "$path.part" >/dev/null
  mv "$path.part" "$path"
  echo "Backup complete: $path"
  if [ "${1:-}" = once ]; then exit 0; fi
  find /backups -maxdepth 1 -type f -name 'flow-*.dump' -mtime +13 -delete
  sleep 86400
done
