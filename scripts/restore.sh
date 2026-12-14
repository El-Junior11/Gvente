#!/usr/bin/env sh
# Restaure une sauvegarde. ATTENTION : remplace le contenu actuel de la base.
# Usage : ./scripts/restore.sh backups/db-AAAAMMJJ-HHMMSS.dump
set -eu
[ $# -eq 1 ] || { echo "Usage : $0 fichier.dump" >&2; exit 1; }
printf "Cette opération ÉCRASE la base actuelle. Taper OUI pour continuer : "; read -r ans
[ "$ans" = "OUI" ] || { echo "Annulé."; exit 1; }
. ./.env
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner < "$1"
echo "Restauration terminée."
