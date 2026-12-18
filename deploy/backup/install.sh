#!/usr/bin/env bash
# =============================================================================
#  Install / update the nightly backup of one instance on the APP server.
#
#      sudo ./deploy/backup/install.sh <instance>
#
#  Safe to re-run (after changing BACKUP_TIME / BACKUP_TZ, or to pick up new
#  script versions). It:
#    1. copies backup.sh + restore.sh to /opt/uorghub-backup/ (outside the git
#       checkout, so a deploy's `git reset --hard` never touches them);
#    2. creates /etc/uorghub-backup/<instance>.conf from backup.conf.example if
#       it does not exist yet (an existing config is never overwritten);
#    3. creates the SSH key the backup uses to reach the backup server;
#    4. writes + enables the systemd timer uorghub-backup-<instance>.timer.
#  Then it prints the public key to authorise on the backup server
#  (remote-setup.sh) and tests the connection.
# =============================================================================
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_DIR=/opt/uorghub-backup
CONF_DIR=/etc/uorghub-backup

die() { echo "[✘] $*" >&2; exit 1; }
ok()  { echo "[✔] $*"; }

INSTANCE="${1:-}"
[[ -n "$INSTANCE" && "$INSTANCE" =~ ^[a-zA-Z0-9_-]+$ ]] || die "Usage: sudo $0 <instance>"
[[ $EUID -eq 0 ]] || die "Run as root."
for cmd in docker rsync ssh ssh-keygen flock sha256sum systemctl; do
  command -v "$cmd" > /dev/null || die "Missing command: $cmd"
done

# 1. Scripts
install -d -m 755 "$BIN_DIR"
install -m 750 "$SRC/backup.sh"  "$BIN_DIR/backup.sh"
install -m 750 "$SRC/restore.sh" "$BIN_DIR/restore.sh"
ok "Scripts installed in $BIN_DIR."

# 2. Config
install -d -m 700 "$CONF_DIR"
CONF="$CONF_DIR/$INSTANCE.conf"
if [[ -f "$CONF" ]]; then
  ok "Keeping existing config $CONF."
else
  sed "s/__INSTANCE__/$INSTANCE/g" "$SRC/backup.conf.example" > "$CONF"
  chmod 600 "$CONF"
  ok "Created $CONF — review it."
fi
# shellcheck disable=SC1090
source "$CONF"
: "${BACKUP_TIME:=23:00}" "${BACKUP_TZ:=}" "${SSH_KEY:=/root/.ssh/uorghub_backup_ed25519}"
: "${REMOTE_ENABLED:=true}" "${REMOTE_PORT:=22}" "${REMOTE_USER:=uorghub-backup}" "${REMOTE_HOST:=}"
[[ "$BACKUP_TIME" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || die "BACKUP_TIME must be HH:MM (24h), got '$BACKUP_TIME'."
if [[ -n "$BACKUP_TZ" ]]; then
  [[ -f "/usr/share/zoneinfo/$BACKUP_TZ" ]] || die "Unknown BACKUP_TZ '$BACKUP_TZ'."
fi

# 3. SSH key
if [[ ! -f "$SSH_KEY" ]]; then
  install -d -m 700 "$(dirname "$SSH_KEY")"
  ssh-keygen -q -t ed25519 -N '' -C "uorghub-backup@$(hostname)" -f "$SSH_KEY"
  ok "Created SSH key $SSH_KEY."
fi

# 4. systemd service + timer
UNIT="uorghub-backup-$INSTANCE"
cat > "/etc/systemd/system/$UNIT.service" <<EOF
[Unit]
Description=uOrgHub backup ($INSTANCE): database + uploads, copied off-site
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=$BIN_DIR/backup.sh $INSTANCE
Nice=10
IOSchedulingClass=idle
TimeoutStartSec=3h
EOF

cat > "/etc/systemd/system/$UNIT.timer" <<EOF
[Unit]
Description=Nightly uOrgHub backup ($INSTANCE) at $BACKUP_TIME ${BACKUP_TZ:-server time}

[Timer]
OnCalendar=*-*-* $BACKUP_TIME:00${BACKUP_TZ:+ $BACKUP_TZ}
# Run at the next boot if the server was off at backup time.
Persistent=true
AccuracySec=1min

[Install]
WantedBy=timers.target
EOF
# The app's Backups page reads the schedule from here; refresh it now that it may have changed.
"$BIN_DIR/backup.sh" "$INSTANCE" --write-info
systemctl daemon-reload
systemctl enable --now "$UNIT.timer" > /dev/null
systemctl restart "$UNIT.timer"
ok "Timer enabled: $(systemctl list-timers "$UNIT.timer" --no-legend | awk '{print "next run", $1, $2, $3, $4}')"

# 5. Backup-server access
if [[ "$REMOTE_ENABLED" == true ]]; then
  echo ""
  echo "Public key (authorise it on $REMOTE_HOST with remote-setup.sh):"
  cat "$SSH_KEY.pub"
  echo ""
  if ssh -i "$SSH_KEY" -p "$REMOTE_PORT" -o BatchMode=yes -o ConnectTimeout=15 \
       -o StrictHostKeyChecking=accept-new "$REMOTE_USER@$REMOTE_HOST" true 2> /dev/null; then
    ok "Backup server $REMOTE_USER@$REMOTE_HOST reachable."
  else
    echo "[!] Cannot log in to $REMOTE_USER@$REMOTE_HOST yet. On the backup server, as root:"
    echo "      ./remote-setup.sh '$(cat "$SSH_KEY.pub")'"
  fi
fi

echo ""
echo "Run one now:   sudo systemctl start $UNIT.service   (or $BIN_DIR/backup.sh $INSTANCE)"
echo "History:       sudo $BIN_DIR/backup.sh $INSTANCE --history"
echo "Logs:          journalctl -u $UNIT.service"
