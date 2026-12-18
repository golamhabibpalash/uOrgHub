#!/usr/bin/env bash
# =============================================================================
#  One-time setup of the BACKUP server (the one that receives the archives).
#
#      sudo ./remote-setup.sh '<public key from install.sh>' [user] [base dir]
#
#  Creates a dedicated, non-root account (default uorghub-backup) that owns the
#  backup folder (default /srv/backups/uorghub) and lets the app server's backup
#  key log in as it, for commands only (no port forwarding, no terminal).
#  The app server therefore never needs root on this machine. Safe to re-run;
#  the same key is not added twice.
# =============================================================================
set -euo pipefail

die() { echo "[✘] $*" >&2; exit 1; }

PUBKEY="${1:-}"
USER_NAME="${2:-uorghub-backup}"
BASE_DIR="${3:-/srv/backups/uorghub}"
[[ $EUID -eq 0 ]] || die "Run as root."
[[ "$PUBKEY" =~ ^ssh-(ed25519|rsa)\  ]] || die "Usage: $0 '<ssh public key>' [user] [base dir]"

if ! id "$USER_NAME" > /dev/null 2>&1; then
  useradd --system --create-home --home-dir "$BASE_DIR" --shell /bin/bash "$USER_NAME"
  echo "[✔] Created user $USER_NAME (home $BASE_DIR)."
fi
install -d -m 700 -o "$USER_NAME" -g "$USER_NAME" "$BASE_DIR" "$BASE_DIR/.ssh"

AUTH="$BASE_DIR/.ssh/authorized_keys"
touch "$AUTH"
KEY_BODY="$(awk '{print $2}' <<< "$PUBKEY")"
if grep -qF "$KEY_BODY" "$AUTH"; then
  echo "[✔] Key already authorised."
else
  echo "no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty $PUBKEY" >> "$AUTH"
  echo "[✔] Key authorised for $USER_NAME."
fi
chown "$USER_NAME:$USER_NAME" "$AUTH"
chmod 600 "$AUTH"

command -v rsync > /dev/null || { apt-get update -qq && apt-get install -y -qq rsync; }
echo "[✔] Backup server ready: archives land in $BASE_DIR/<instance>/"
