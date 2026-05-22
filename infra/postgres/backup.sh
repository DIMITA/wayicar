#!/bin/sh
set -e
TS=$(date +%Y-%m-%d_%H-%M)
OUT="/backups/carpool_${TS}.sql.gz"
pg_dump --clean --if-exists | gzip > "$OUT"
echo "backup: $OUT"
ls -1t /backups/carpool_*.sql.gz | tail -n +8 | xargs -r rm --
