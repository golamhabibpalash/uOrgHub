#!/usr/bin/env bash
# =============================================================================
#  Restore (or just check) a backup made by backup.sh. Run as root on the app server.
#
#    restore.sh <instance> --list                    archives here and on the backup server
#    restore.sh <instance> <archive>                 verify only: checksum, dump, manifest
#    restore.sh <instance> <archive> --db --target-db <name>
#                                                    restore into a NEW database beside the
#                                                    live one (safe; for checking/recovering)
#    restore.sh <instance> <archive> --db --yes      REPLACE the live database
#    restore.sh <instance> <archive> --uploads --yes REPLACE the live uploaded files
#
#  <archive> is a path, or a bare file name (e.g. cfelbd-dev_2026-12-18_230000.tar)
#  looked up in LOCAL_DIR and, failing that, downloaded from the backup server.
#  Replacing live data stops the API container first and starts it again after;
#  the current uploads are saved to LOCAL_DIR/pre-restore-*.tar.gz before replacing.
# =============================================================================
set -Eeuo pipefail
umask 077

CONF_DIR="${UORGHUB_BACKUP_CONF_DIR:-/etc/uorghub-backup}"
die() { echo "[✘] $*" >&2; exit 1; }
ok()  { echo "[✔] $*"; }

INSTANCE="${1:-}"
[[ -n "$INSTANCE" && "$INSTANCE" != -* ]] || die "Usage: $0 <instance> (--list | <archive> [--db] [--uploads] [--target-db NAME] [--yes])"
shift
ARCHIVE_ARG=""; DO_DB=0; DO_UPLOADS=0; TARGET_DB=""; YES=0; LIST=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --list)      LIST=1 ;;
    --db)        DO_DB=1 ;;
    --uploads)   DO_UPLOADS=1 ;;
    --target-db) TARGET_DB="${2:?--target-db needs a name}"; shift ;;
    --yes)       YES=1 ;;
    -*)          die "Unknown option: $1" ;;
    *)           ARCHIVE_ARG="$1" ;;
  esac
  shift
done

CONF="$CONF_DIR/$INSTANCE.conf"
[[ -f "$CONF" ]] || die "No config $CONF."
# shellcheck disable=SC1090
source "$CONF"
: "${INSTANCE_ENV:=}" "${LOCAL_DIR:=/var/backups/uorghub/$INSTANCE}" "${DB_USER:=postgres}"
: "${REMOTE_ENABLED:=true}" "${REMOTE_HOST:=}" "${REMOTE_PORT:=22}" "${REMOTE_USER:=uorghub-backup}"
: "${REMOTE_DIR:=/srv/backups/uorghub/$INSTANCE}" "${SSH_KEY:=/root/.ssh/uorghub_backup_ed25519}"
env_get() {
  [[ -n "$INSTANCE_ENV" && -f "$INSTANCE_ENV" ]] || return 0
  grep -E "^$1=" "$INSTANCE_ENV" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true
}
: "${DB_CONTAINER:=$(env_get DB_CONTAINER)}" "${DB_NAME:=$(env_get DB_NAME)}"
: "${UPLOADS_VOLUME:=$(env_get UPLOADS_VOLUME)}" "${API_CONTAINER:=$(env_get API_CONTAINER)}"
SSH_OPTS=(-i "$SSH_KEY" -p "$REMOTE_PORT" -o BatchMode=yes -o ConnectTimeout=20)
HAS_REMOTE=0; [[ "$REMOTE_ENABLED" == true && -n "$REMOTE_HOST" && -f "$SSH_KEY" ]] && HAS_REMOTE=1

if [[ $LIST -eq 1 ]]; then
  echo "Local ($LOCAL_DIR):"
  ls -lh "$LOCAL_DIR"/"${INSTANCE}"_20*.tar 2>/dev/null | awk '{print "  " $5 "\t" $NF}' || true
  if [[ $HAS_REMOTE -eq 1 ]]; then
    echo "Backup server ($REMOTE_HOST:$REMOTE_DIR):"
    ssh "${SSH_OPTS[@]}" "$REMOTE_USER@$REMOTE_HOST" \
      "ls -lh $(printf %q "$REMOTE_DIR")/$(printf %q "$INSTANCE")_20*.tar 2>/dev/null" | awk '{print "  " $5 "\t" $NF}' || true
  fi
  exit 0
fi
[[ -n "$ARCHIVE_ARG" ]] || die "Name an archive (see --list)."
[[ $EUID -eq 0 ]] || die "Run as root."

# ── Locate the archive (download it if only the backup server has it) ────────
if [[ -f "$ARCHIVE_ARG" ]]; then
  ARCHIVE="$(cd "$(dirname "$ARCHIVE_ARG")" && pwd)/$(basename "$ARCHIVE_ARG")"
elif [[ -f "$LOCAL_DIR/$ARCHIVE_ARG" ]]; then
  ARCHIVE="$LOCAL_DIR/$ARCHIVE_ARG"
else
  [[ $HAS_REMOTE -eq 1 ]] || die "Archive '$ARCHIVE_ARG' not found locally and no backup server configured."
  mkdir -p "$LOCAL_DIR"
  rsync -t -e "ssh ${SSH_OPTS[*]}" \
    "$REMOTE_USER@$REMOTE_HOST:$REMOTE_DIR/$ARCHIVE_ARG" "$REMOTE_USER@$REMOTE_HOST:$REMOTE_DIR/$ARCHIVE_ARG.sha256" \
    "$LOCAL_DIR/"
  ARCHIVE="$LOCAL_DIR/$ARCHIVE_ARG"
  ok "Downloaded $ARCHIVE_ARG from $REMOTE_HOST."
fi

# ── Verify ───────────────────────────────────────────────────────────────────
if [[ -f "$ARCHIVE.sha256" ]]; then
  ( cd "$(dirname "$ARCHIVE")" && sha256sum -c --quiet "$(basename "$ARCHIVE").sha256" ) || die "Checksum mismatch: $ARCHIVE is damaged."
  ok "Checksum matches."
else
  echo "[!] No .sha256 beside the archive; checksum not verified."
fi
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
tar -C "$WORK" -xf "$ARCHIVE"
[[ -f "$WORK/db.dump" && -f "$WORK/uploads.tar.gz" ]] || die "Archive is missing db.dump or uploads.tar.gz."
docker exec -i "$DB_CONTAINER" pg_restore --list < "$WORK/db.dump" > /dev/null || die "db.dump is unreadable."
gzip -t "$WORK/uploads.tar.gz" || die "uploads.tar.gz is damaged."
ok "Database dump and uploads archive are readable."
sed 's/^/    /' "$WORK/manifest.txt"

[[ $DO_DB -eq 1 || $DO_UPLOADS -eq 1 ]] || { echo "Verify only. Add --db and/or --uploads to restore."; exit 0; }

psql_admin() { docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 -qtAc "$1"; }
API_STOPPED=0
stop_api() {
  if [[ $API_STOPPED -eq 0 && -n "$API_CONTAINER" ]]; then
    docker stop "$API_CONTAINER" > /dev/null && API_STOPPED=1 && ok "Stopped $API_CONTAINER."
  fi
}
trap 'rm -rf "$WORK"; [[ $API_STOPPED -eq 1 ]] && docker start "$API_CONTAINER" > /dev/null && echo "[✔] Started $API_CONTAINER."' EXIT

# ── Database ─────────────────────────────────────────────────────────────────
if [[ $DO_DB -eq 1 ]]; then
  DB="${TARGET_DB:-$DB_NAME}"
  [[ "$DB" =~ ^[a-zA-Z0-9_]+$ ]] || die "Bad database name '$DB'."
  if [[ "$DB" == "$DB_NAME" ]]; then
    [[ $YES -eq 1 ]] || die "This REPLACES the live database '$DB_NAME'. Re-run with --yes, or use --target-db <new name>."
    stop_api
    psql_admin "DROP DATABASE IF EXISTS \"$DB\" WITH (FORCE);"
  else
    [[ -z "$(psql_admin "SELECT 1 FROM pg_database WHERE datname = '$DB'")" ]] || die "Database '$DB' already exists; pick another --target-db."
  fi
  psql_admin "CREATE DATABASE \"$DB\";"
  docker exec -i "$DB_CONTAINER" pg_restore -U "$DB_USER" -d "$DB" --no-owner --exit-on-error < "$WORK/db.dump"
  ok "Database restored into '$DB'."
fi

# ── Uploads ──────────────────────────────────────────────────────────────────
if [[ $DO_UPLOADS -eq 1 ]]; then
  [[ $YES -eq 1 ]] || die "This REPLACES the live uploaded files. Re-run with --yes."
  MOUNT="$(docker volume inspect -f '{{.Mountpoint}}' "$UPLOADS_VOLUME")"
  stop_api
  SAVED="$LOCAL_DIR/pre-restore-uploads_$(date +%Y-%m-%d_%H%M%S).tar.gz"
  tar -C "$MOUNT" -czf "$SAVED" .
  ok "Current uploads saved to $SAVED."
  find "$MOUNT" -mindepth 1 -delete
  tar -C "$MOUNT" -xzf "$WORK/uploads.tar.gz"
  ok "Uploads restored into volume $UPLOADS_VOLUME."
fi
