#!/usr/bin/env bash
# =============================================================================
#  uOrgHub — instance backup (database + uploaded files) with off-site copy.
#
#  One run makes ONE archive, named with its date and time:
#      <instance>_<YYYY-MM-DD_HHMMSS>.tar          (+ .tar.sha256 beside it)
#  containing
#      db.dump          pg_dump custom format, compressed (-Z 9) — pg_restore it
#      uploads.tar.gz   the instance's uploads volume (wwwroot/uploads: images, attachments)
#      instance.env     the deploy env file (DB password, JWT/SMS keys) — optional
#      manifest.txt     what/when/where, sizes, app commit
#
#  It then copies the archive to the backup server, checks the checksum there,
#  deletes archives older than RETENTION_DAYS on both sides, and appends one line
#  to history.log (locally and on the backup server) whatever the outcome.
#
#  Usage (as root, on the app server):
#      backup.sh <instance>              run a backup now
#      backup.sh <instance> --no-remote  local archive only (no upload, no remote prune)
#      backup.sh <instance> --history    show the backup history
#      backup.sh <instance> --write-info refresh backup-info.env (schedule/retention for the app)
#
#  Settings: /etc/uorghub-backup/<instance>.conf   (see backup.conf.example)
#  Scheduled by: uorghub-backup-<instance>.timer   (see install.sh)
# =============================================================================
set -Eeuo pipefail
umask 077

CONF_DIR="${UORGHUB_BACKUP_CONF_DIR:-/etc/uorghub-backup}"

die()  { echo "[✘] $*" >&2; exit 1; }

INSTANCE="${1:-}"
[[ -n "$INSTANCE" && "$INSTANCE" != -* ]] || die "Usage: $0 <instance> [--no-remote | --history]"
shift
MODE=run; DO_REMOTE_FLAG=1
for arg in "$@"; do
  case "$arg" in
    --history)   MODE=history ;;
    --write-info) MODE=info ;;
    --no-remote) DO_REMOTE_FLAG=0 ;;
    *) die "Unknown option: $arg" ;;
  esac
done

CONF="$CONF_DIR/$INSTANCE.conf"
[[ -f "$CONF" ]] || die "No config for '$INSTANCE'. Expected $CONF (copy backup.conf.example)."
# shellcheck disable=SC1090
source "$CONF"

# ── Defaults (anything here can be set in the .conf) ─────────────────────────
: "${INSTANCE_ENV:=}"
: "${BACKUP_TZ:=}"
: "${LOCAL_DIR:=/var/backups/uorghub/$INSTANCE}"
: "${LOCAL_RETENTION_DAYS:=2}"
: "${RETENTION_DAYS:=7}"
: "${REMOTE_ENABLED:=true}"
: "${REMOTE_HOST:=}"
: "${REMOTE_PORT:=22}"
: "${REMOTE_USER:=uorghub-backup}"
: "${REMOTE_DIR:=/srv/backups/uorghub/$INSTANCE}"
: "${SSH_KEY:=/root/.ssh/uorghub_backup_ed25519}"
: "${UPLOAD_RETRIES:=3}"
: "${DB_USER:=postgres}"
: "${INCLUDE_INSTANCE_ENV:=true}"
: "${HEALTHCHECK_URL:=}"

[[ -n "$BACKUP_TZ" ]] && export TZ="$BACKUP_TZ"
HISTORY_FILE="$LOCAL_DIR/history.log"
HISTORY_HEADER=$'started\tfinished\tstatus\tarchive\tsize\tdb_dump\tupload_files\tremote\tpruned_local\tpruned_remote\tsha256\tmessage'

if [[ $MODE == history ]]; then
  [[ -f "$HISTORY_FILE" ]] || die "No history yet ($HISTORY_FILE)."
  column -t -s $'\t' "$HISTORY_FILE"
  exit 0
fi

# backup-info.env: the schedule and retention, for the app's Backups page (which sees
# LOCAL_DIR read-only and cannot read this root-only config). Rewritten on every run.
write_info() {
  mkdir -p "$LOCAL_DIR"
  cat > "$LOCAL_DIR/backup-info.env.tmp" <<INFO
INSTANCE=$INSTANCE
BACKUP_TIME=${BACKUP_TIME:-23:00}
BACKUP_TZ=$BACKUP_TZ
RETENTION_DAYS=$RETENTION_DAYS
LOCAL_RETENTION_DAYS=$LOCAL_RETENTION_DAYS
REMOTE_ENABLED=$REMOTE_ENABLED
REMOTE_HOST=$REMOTE_HOST
INFO
  chmod 644 "$LOCAL_DIR/backup-info.env.tmp"
  mv "$LOCAL_DIR/backup-info.env.tmp" "$LOCAL_DIR/backup-info.env"
}
if [[ $MODE == info ]]; then write_info; exit 0; fi

[[ $EUID -eq 0 ]] || die "Run as root (needs docker and the volume's files)."
[[ "$RETENTION_DAYS" =~ ^[0-9]+$ && "$RETENTION_DAYS" -ge 1 ]] || die "RETENTION_DAYS must be a whole number ≥ 1."
[[ "$LOCAL_RETENTION_DAYS" =~ ^[0-9]+$ && "$LOCAL_RETENTION_DAYS" -ge 1 ]] || die "LOCAL_RETENTION_DAYS must be a whole number ≥ 1."

# ── Instance facts: from the .conf, else from the deploy env file ────────────
env_get() {
  [[ -n "$INSTANCE_ENV" && -f "$INSTANCE_ENV" ]] || return 0
  grep -E "^$1=" "$INSTANCE_ENV" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true
}
: "${DB_CONTAINER:=$(env_get DB_CONTAINER)}"
: "${DB_NAME:=$(env_get DB_NAME)}"
: "${UPLOADS_VOLUME:=$(env_get UPLOADS_VOLUME)}"
if [[ -z "$UPLOADS_VOLUME" ]]; then
  project="$(env_get COMPOSE_PROJECT_NAME)"
  [[ -n "$project" ]] && UPLOADS_VOLUME="${project}_uploads"
fi
[[ -n "$DB_CONTAINER" ]]   || die "DB_CONTAINER unknown: set it or INSTANCE_ENV in $CONF."
[[ -n "$DB_NAME" ]]        || die "DB_NAME unknown: set it or INSTANCE_ENV in $CONF."
[[ -n "$UPLOADS_VOLUME" ]] || die "UPLOADS_VOLUME unknown: set it or INSTANCE_ENV in $CONF."

DO_REMOTE=0
if [[ $DO_REMOTE_FLAG -eq 1 && "$REMOTE_ENABLED" == true ]]; then
  [[ -n "$REMOTE_HOST" ]] || die "REMOTE_ENABLED=true but REMOTE_HOST is empty."
  [[ -f "$SSH_KEY" ]]     || die "SSH key $SSH_KEY missing (install.sh creates it)."
  DO_REMOTE=1
fi
SSH_OPTS=(-i "$SSH_KEY" -p "$REMOTE_PORT" -o BatchMode=yes -o ConnectTimeout=20
          -o ServerAliveInterval=15 -o StrictHostKeyChecking=accept-new)
remote() { ssh "${SSH_OPTS[@]}" "$REMOTE_USER@$REMOTE_HOST" "$@"; }

# ── One run at a time per instance ───────────────────────────────────────────
mkdir -p "$LOCAL_DIR"
exec 9>"/run/lock/uorghub-backup-$INSTANCE.lock"
flock -n 9 || die "Another backup of '$INSTANCE' is already running."
write_info

LOG_FILE="$LOCAL_DIR/backup.log"
log() { local line; line="$(date '+%F %T %:z') [$INSTANCE] $*"; echo "$line"; echo "$line" >> "$LOG_FILE"; }

STARTED="$(date '+%F %T %:z')"
STAMP="$(date +%Y-%m-%d_%H%M%S)"
NAME="${INSTANCE}_${STAMP}"
ARCHIVE="$LOCAL_DIR/$NAME.tar"
WORK="$(mktemp -d "$LOCAL_DIR/.work.XXXXXX")"
STEP="starting"; REMOTE_STATUS="skipped"; PRUNED_LOCAL=0; PRUNED_REMOTE=0
SIZE="-"; DB_SIZE="-"; UPLOAD_FILES="-"; SHA="-"

human() { numfmt --to=iec --suffix=B "$1" 2>/dev/null || echo "${1}B"; }

record() {  # status message
  local line
  line="$(printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s' \
    "$STARTED" "$(date '+%F %T %:z')" "$1" "$NAME.tar" "$SIZE" "$DB_SIZE" "$UPLOAD_FILES" \
    "$REMOTE_STATUS" "$PRUNED_LOCAL" "$PRUNED_REMOTE" "$SHA" "$2")"
  [[ -s "$HISTORY_FILE" ]] || echo "$HISTORY_HEADER" > "$HISTORY_FILE"
  echo "$line" >> "$HISTORY_FILE"
  if [[ $DO_REMOTE -eq 1 ]]; then
    # Best effort: the remote copy of the history is a convenience, never a reason to fail.
    echo "$line" | remote "mkdir -p $(printf %q "$REMOTE_DIR") && f=$(printf %q "$REMOTE_DIR/history.log") \
      && { [ -s \"\$f\" ] || printf '%s\n' $(printf %q "$HISTORY_HEADER") > \"\$f\"; } && cat >> \"\$f\"" \
      2>/dev/null || true
  fi
}

cleanup() { rm -rf "$WORK"; rm -f "$ARCHIVE.partial"; }
on_error() {
  local rc=$?
  trap - ERR
  log "FAILED during: $STEP (exit $rc)"
  record FAILED "failed during: $STEP"
  cleanup
  exit "$rc"
}
trap on_error ERR
trap cleanup EXIT

log "Backup started → $NAME.tar"

# ── 1. Database ──────────────────────────────────────────────────────────────
STEP="database dump"
[[ "$(docker inspect -f '{{.State.Running}}' "$DB_CONTAINER" 2>/dev/null)" == true ]] \
  || { log "DB container $DB_CONTAINER is not running"; false; }
docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -Fc -Z 9 "$DB_NAME" > "$WORK/db.dump"
STEP="database dump check"
# A dump pg_restore cannot read is no backup: list its table of contents to prove it parses.
docker exec -i "$DB_CONTAINER" pg_restore --list < "$WORK/db.dump" > "$WORK/db.toc"
TOC_ENTRIES="$(grep -cv '^;' "$WORK/db.toc" || true)"
rm -f "$WORK/db.toc"
DB_SIZE="$(human "$(stat -c %s "$WORK/db.dump")")"
log "Database $DB_NAME dumped ($DB_SIZE, $TOC_ENTRIES objects)."

# ── 2. Uploaded files (wwwroot/uploads volume) ───────────────────────────────
STEP="uploads archive"
MOUNT="$(docker volume inspect -f '{{.Mountpoint}}' "$UPLOADS_VOLUME")"
[[ -d "$MOUNT" ]] || { log "Volume path $MOUNT missing"; false; }
UPLOAD_FILES="$(find "$MOUNT" -type f | wc -l | tr -d ' ')"
tar -C "$MOUNT" -czf "$WORK/uploads.tar.gz" .
gzip -t "$WORK/uploads.tar.gz"
log "Uploads volume $UPLOADS_VOLUME archived ($UPLOAD_FILES files, $(human "$(stat -c %s "$WORK/uploads.tar.gz")"))."

# ── 3. Instance env (secrets needed to run a restored copy) ──────────────────
STEP="instance env"
if [[ "$INCLUDE_INSTANCE_ENV" == true && -n "$INSTANCE_ENV" && -f "$INSTANCE_ENV" ]]; then
  cp "$INSTANCE_ENV" "$WORK/instance.env"
fi

# ── 4. Manifest + archive ────────────────────────────────────────────────────
STEP="archive"
REPO_DIR=""
[[ -n "$INSTANCE_ENV" ]] && REPO_DIR="$(cd "$(dirname "$INSTANCE_ENV")/../.." 2>/dev/null && pwd || true)"
{
  echo "instance:        $INSTANCE"
  echo "created:         $STARTED"
  echo "host:            $(hostname)"
  echo "database:        $DB_NAME  (container $DB_CONTAINER)"
  echo "pg_dump:         $(docker exec "$DB_CONTAINER" pg_dump --version)"
  echo "db_dump_size:    $DB_SIZE  ($TOC_ENTRIES objects)"
  echo "uploads_volume:  $UPLOADS_VOLUME  ($UPLOAD_FILES files)"
  echo "app_commit:      $( [[ -n "$REPO_DIR" ]] && git -C "$REPO_DIR" log -1 --format='%h %s' 2>/dev/null || echo unknown)"
  echo "includes:        $(cd "$WORK" && ls | tr '\n' ' ')"
} > "$WORK/manifest.txt"
tar -C "$WORK" -cf "$ARCHIVE.partial" .
mv "$ARCHIVE.partial" "$ARCHIVE"
( cd "$LOCAL_DIR" && sha256sum "$NAME.tar" > "$NAME.tar.sha256" )
SHA="$(cut -c1-16 "$ARCHIVE.sha256")"
SIZE="$(human "$(stat -c %s "$ARCHIVE")")"
log "Archive written: $ARCHIVE ($SIZE)."

# ── 5. Off-site copy, verified on arrival ────────────────────────────────────
remote_ok=1
if [[ $DO_REMOTE -eq 1 ]]; then
  STEP="upload"
  remote_ok=0
  for ((try = 1; try <= UPLOAD_RETRIES; try++)); do
    if remote "mkdir -p '$REMOTE_DIR'" \
       && rsync -t --partial -e "ssh ${SSH_OPTS[*]}" "$ARCHIVE" "$ARCHIVE.sha256" \
            "$REMOTE_USER@$REMOTE_HOST:$REMOTE_DIR/" \
       && remote "cd '$REMOTE_DIR' && sha256sum -c --quiet '$NAME.tar.sha256'"; then
      remote_ok=1; break
    fi
    log "Upload attempt $try/$UPLOAD_RETRIES failed."
    (( try < UPLOAD_RETRIES )) && sleep $((try * 30))
  done
  if [[ $remote_ok -eq 1 ]]; then
    REMOTE_STATUS="ok"
    log "Copied and verified on $REMOTE_HOST:$REMOTE_DIR."
  else
    REMOTE_STATUS="FAILED"
  fi
fi

# ── 6. Retention: delete archives older than the window ──────────────────────
# Ages come from file mtimes (rsync -t keeps the original time on the copy). The window is
# shortened by an hour so that yesterday-a-week's run, a few seconds short of exactly N days
# old when tonight's run prunes, still goes: N nightly runs → exactly N archives kept.
# Only runs after a good backup, so the newest archive always survives.
# Same snippet runs here and on the backup server: args are dir, instance, max age in minutes;
# deletes each old archive with its .sha256 and prints how many archives went.
PRUNE='n=0; for f in $(find "$1" -maxdepth 1 -type f -name "$2_20*.tar" -mmin +"$3"); do
  rm -f "$f" "$f.sha256"; n=$((n + 1)); done; echo "$n"'
if [[ $remote_ok -eq 1 ]]; then
  STEP="local retention"
  PRUNED_LOCAL="$(bash -c "$PRUNE" _ "$LOCAL_DIR" "$INSTANCE" $((LOCAL_RETENTION_DAYS * 1440 - 60)))"
  if [[ $DO_REMOTE -eq 1 ]]; then
    STEP="remote retention"
    PRUNED_REMOTE="$(remote "bash -c $(printf %q "$PRUNE") _ $(printf %q "$REMOTE_DIR") $(printf %q "$INSTANCE") $((RETENTION_DAYS * 1440 - 60))")"
  fi
  log "Retention: removed $PRUNED_LOCAL local (> ${LOCAL_RETENTION_DAYS}d), $PRUNED_REMOTE remote (> ${RETENTION_DAYS}d)."
else
  log "Upload failed — skipping retention so the local copy is kept."
fi

# ── 7. Result ────────────────────────────────────────────────────────────────
trap - ERR
if [[ $remote_ok -eq 1 ]]; then
  record OK "$( [[ $DO_REMOTE -eq 1 ]] && echo "local + $REMOTE_HOST" || echo "local only (remote disabled)")"
  [[ -n "$HEALTHCHECK_URL" ]] && curl -fsS -m 15 --retry 3 "$HEALTHCHECK_URL" > /dev/null || true
  log "Backup finished OK."
else
  record PARTIAL "archive kept locally; upload to $REMOTE_HOST failed"
  log "Backup finished, but the off-site copy FAILED."
  exit 1
fi
