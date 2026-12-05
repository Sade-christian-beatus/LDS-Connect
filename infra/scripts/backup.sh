#!/usr/bin/env bash
# Sauvegarde complète de LDS Connect : base PostgreSQL (format custom pg_dump) et fichiers
# téléversés du volume `storage` (logos, photos de licence ; les exports régénérables sont exclus).
#
# Les sauvegardes sont CHIFFRÉES avec la clé publique BACKUP_PUBLIC_KEY (fichier .env) : le
# serveur peut chiffrer mais pas relire. Aucune copie en clair n'est écrite sur le disque. La
# clé privée, chez la Ligue, est nécessaire pour restaurer (restore.sh).
# Sans clé publique, la sauvegarde est refusée, sauf avec NON_CHIFFRE=1 (développement).
#
# Usage : ./infra/scripts/backup.sh [dossier_de_sortie]   (défaut : ./backups)
# À planifier quotidiennement (cron) et à copier HORS du serveur.
set -euo pipefail

OUT_DIR="${1:-./backups}"
COMPOSE="${COMPOSE:-docker compose}"
STAMP="$(date +%Y%m%d-%H%M%S)"
umask 077
mkdir -p "$OUT_DIR"
# Un fichier inachevé (erreur, coupure) ne doit pas passer pour une sauvegarde
trap 'rm -f "$OUT_DIR"/lds-*.part' EXIT

KEY="$($COMPOSE exec -T api sh -c 'printf %s "${BACKUP_PUBLIC_KEY:-}"' | tr -d '\r')"
if [ -n "$KEY" ]; then
  EXT=".enc"
  seal() { $COMPOSE exec -T api python -m lds_api.cli backup-encrypt; }
elif [ "${NON_CHIFFRE:-}" = "1" ]; then
  EXT=""
  seal() { cat; }
  echo "ATTENTION : sauvegarde EN CLAIR (NON_CHIFFRE=1). À réserver au développement." >&2
else
  echo "BACKUP_PUBLIC_KEY n'est pas défini : sauvegarde refusée (elle serait en clair)." >&2
  echo "Créer la paire de clés : voir docs/DEPLOIEMENT.md, section « Sauvegardes »." >&2
  echo "En développement seulement : NON_CHIFFRE=1 $0" >&2
  exit 1
fi

FILE="$OUT_DIR/lds-$STAMP.dump$EXT"
$COMPOSE exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' | seal > "$FILE.part"
mv "$FILE.part" "$FILE"
echo "Base sauvegardée : $FILE ($(du -h "$FILE" | cut -f1))"

# Fichiers : seulement avec le stockage sur disque (avec S3, le fournisseur assure la copie)
BACKEND="$($COMPOSE exec -T api sh -c 'echo "${STORAGE_BACKEND:-local}"' | tr -d '\r')"
if [ "$BACKEND" = "local" ]; then
  FILES="$OUT_DIR/lds-files-$STAMP.tar.gz$EXT"
  $COMPOSE exec -T api tar -C /app/var/storage --exclude=./exports -czf - . | seal > "$FILES.part"
  mv "$FILES.part" "$FILES"
  echo "Fichiers sauvegardés : $FILES ($(du -h "$FILES" | cut -f1))"
else
  echo "Stockage $BACKEND : fichiers non archivés ici (copie assurée côté fournisseur)."
fi

# Conservation : 30 sauvegardes les plus récentes de chaque type (réglable via KEEP)
KEEP="${KEEP:-30}"
for pattern in "lds-[0-9]*.dump" "lds-[0-9]*.dump.enc" "lds-files-*.tar.gz" "lds-files-*.tar.gz.enc"; do
  # shellcheck disable=SC2086
  ls -1t "$OUT_DIR"/$pattern 2>/dev/null | tail -n +"$((KEEP + 1))" | xargs -r rm --
done
