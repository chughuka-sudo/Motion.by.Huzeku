#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
mkdir -p backups
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
container_tmp="/tmp/studio-backup-$stamp.db"
host_file="backups/studio-$stamp.db"
docker compose exec -T studio sqlite3 /app/data/studio.db ".backup '$container_tmp'"
docker compose cp "studio:$container_tmp" "$host_file"
docker compose exec -T studio rm -f "$container_tmp"
chmod 600 "$host_file"
printf 'Database backup created: %s\n' "$host_file"
printf 'Securely back up .env separately; it contains the key needed to decrypt provider credentials.\n'
