#!/usr/bin/env bash
# Restauration d'une sauvegarde produite par backup.sh.
# Usage : ./infra/scripts/restore.sh backups/lds-AAAAMMJJ-HHMMSS.dump[.enc] [archive des fichiers]
# CHECK_ONLY=1 : vérifie seulement la sauvegarde (clé, intégrité), sans rien restaurer.
# Sans second argument, l'archive des fichiers du même horodatage est utilisée si elle existe.
#
# Sauvegarde chiffrée (.enc) : indiquer la clé privée de la Ligue avec KEY=chemin ; la phrase
# secrète est demandée au clavier. La clé n'est pas copiée sur le serveur : retirer la clé USB
# après la restauration. Les fichiers sont d'abord vérifiés en entier (clé, intégrité) avant
# que quoi que ce soit ne soit effacé.
# ATTENTION : remplace le contenu actuel de la base (et des fichiers restaurés).
set -euo pipefail

FILE="${1:?Indiquer le fichier de sauvegarde à restaurer}"
COMPOSE="${COMPOSE:-docker compose}"
[ -f "$FILE" ] || { echo "Fichier introuvable : $FILE" >&2; exit 1; }
BASE="$(basename "$FILE")"
case "$BASE" in
  *.dump.enc) EXT=".enc"; STAMP="${BASE%.dump.enc}" ;;
  *.dump) EXT=""; STAMP="${BASE%.dump}" ;;
  *) echo "Fichier inattendu : $FILE (lds-….dump ou lds-….dump.enc)" >&2; exit 1 ;;
esac
STAMP="${STAMP#lds-}"
FILES="${2:-$(dirname "$FILE")/lds-files-$STAMP.tar.gz$EXT}"
[ -f "$FILES" ] || FILES=""

if [ -n "$EXT" ]; then
  KEY="${KEY:?Sauvegarde chiffrée : indiquer la clé privée, ex. KEY=/media/usb/lds-sauvegardes.key}"
  [ -f "$KEY" ] || { echo "Clé privée introuvable : $KEY" >&2; exit 1; }
  BACKUP_PRIVATE_KEY="$(cat "$KEY")"
  read -r -s -p "Phrase secrète de la clé de sauvegarde : " BACKUP_KEY_PASSPHRASE
  echo
  export BACKUP_PRIVATE_KEY BACKUP_KEY_PASSPHRASE
  open_() {
    $COMPOSE run --rm --no-deps -T -e BACKUP_PRIVATE_KEY -e BACKUP_KEY_PASSPHRASE api \
      python -m lds_api.cli backup-decrypt "$@"
  }
  echo "Vérification de la sauvegarde (clé et intégrité)…"
  open_ --check < "$FILE"
  [ -z "$FILES" ] || open_ --check < "$FILES"
  if [ "${CHECK_ONLY:-}" = "1" ]; then echo "Vérification terminée : rien n'a été restauré."; exit 0; fi
else
  open_() { cat; }
  echo "ATTENTION : sauvegarde non chiffrée." >&2
fi

echo "Base : $FILE"
echo "Fichiers : ${FILES:-aucune archive (les fichiers actuels sont conservés)}"
read -r -p "Restaurer et ÉCRASER les données actuelles ? Taper OUI pour confirmer : " ok
[ "$ok" = "OUI" ] || { echo "Annulé."; exit 1; }

$COMPOSE stop api web
open_ < "$FILE" | $COMPOSE exec -T postgres sh -c \
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner'
if [ -n "$FILES" ]; then
  open_ < "$FILES" | $COMPOSE run --rm --no-deps -T --entrypoint tar api -C /app/var/storage -xzf -
fi
$COMPOSE start api web
echo "Restauration terminée. Étapes suivantes : service migrate puis verify-audit (docs/DEPLOIEMENT.md)."
