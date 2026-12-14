#!/usr/bin/env sh
# Sauvegarde PostgreSQL + images téléversées. Usage : ./scripts/backup.sh [dossier_destination]
# À planifier (cron) et à copier HORS du serveur. Testez régulièrement la restauration !
set -eu
DEST="${1:-./backups}"; STAMP="$(date +%Y%m%d-%H%M%S)"; mkdir -p "$DEST"
. ./.env
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$DEST/db-$STAMP.dump"
docker compose cp api:/srv/uploads - > "$DEST/uploads-$STAMP.tar"
echo "Sauvegarde créée : $DEST/db-$STAMP.dump et $DEST/uploads-$STAMP.tar"
