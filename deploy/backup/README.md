# Nightly backups

Every night each instance's **database** and **uploaded files** (the
`wwwroot/uploads` volume: images, attachments) are packed into one dated
archive on the app server, copied to a separate backup server, checked there,
and archives older than the retention window are deleted. Application code and
containers are *not* backed up — they are rebuilt from git by `deploy.sh`.

| | |
|---|---|
| Schedule | daily 23:00 Asia/Dhaka (`BACKUP_TIME`, `BACKUP_TZ`) via systemd timer `uorghub-backup-<instance>.timer` |
| Archive | `<instance>_<YYYY-MM-DD_HHMMSS>.tar` + `.tar.sha256` |
| Contents | `db.dump` (pg_dump custom format, compressed), `uploads.tar.gz`, `instance.env` (secrets: needed to run a restored copy), `manifest.txt` |
| Off-site | `uorghub-backup@<REMOTE_HOST>:/srv/backups/uorghub/<instance>/`, kept `RETENTION_DAYS` (7) days |
| On the app server | `/var/backups/uorghub/<instance>/`, kept `LOCAL_RETENTION_DAYS` (2) days |
| History | `history.log` in both folders — one line per run (OK / PARTIAL / FAILED), never pruned |
| Settings | `/etc/uorghub-backup/<instance>.conf` (from `backup.conf.example`) |

Current setup: `cfelbd-dev` on 62.84.181.246 → backup server 217.216.112.54.

## In the app: Settings → Backups

A read-only page (claim `Settings.Backups.View`, Admin has it) shows health,
last and next run, retention and the history. The API reads `history.log` and
`backup-info.env` from the backup folder, which `deploy/docker-compose.yml`
mounts read-only at `/app/backups`. The folder is `BACKUP_DIR` in the instance
env, defaulting to `/var/backups/uorghub/<COMPOSE_PROJECT_NAME>`, which is the
default `LOCAL_DIR`. The archives in that folder are never read or served.
There is deliberately no "back up now" button and no download.

## Everyday commands (app server, as root)

```bash
/opt/uorghub-backup/backup.sh cfelbd-dev --history     # what ran, when, sizes, result
systemctl start uorghub-backup-cfelbd-dev.service      # run a backup now
systemctl list-timers 'uorghub-backup-*'               # next scheduled run
journalctl -u uorghub-backup-cfelbd-dev.service        # full log of each run
/opt/uorghub-backup/restore.sh cfelbd-dev --list       # archives here + on the backup server
```

## Changing settings

Edit `/etc/uorghub-backup/<instance>.conf`. Retention, hosts and paths apply on
the next run. After changing `BACKUP_TIME` / `BACKUP_TZ`, re-run the installer
so the timer is rewritten.

A run counts as successful only when the copy's checksum matches on the backup
server. Only then are old archives deleted, so a failed night never removes a
good backup. If the upload fails, the run is recorded as `PARTIAL`, the local
archive is kept, and the systemd unit is marked failed. Set `HEALTHCHECK_URL`,
for example to an Uptime Kuma *Push* monitor with a 25h heartbeat, to be
alerted when a night is missed.

## Restoring

```bash
R=/opt/uorghub-backup/restore.sh
$R cfelbd-dev cfelbd-dev_2026-12-18_230000.tar                    # verify only
$R cfelbd-dev <archive> --db --target-db orghub_check             # into a NEW db, live untouched
$R cfelbd-dev <archive> --db --yes                                # REPLACE the live database
$R cfelbd-dev <archive> --uploads --yes                           # REPLACE the live uploads
```

A bare archive name is looked up locally first, then downloaded from the
backup server. Replacing live data stops the API container and restarts it
afterwards. Current uploads are saved to `pre-restore-uploads_*.tar.gz` first.
To restore on a fresh server, deploy the instance with the archive's
`instance.env` (same `JWT_SECRET` / `SMS_CREDENTIAL_KEY`) and then restore.

## Setting up another instance or a new server

1. **Backup server**, as root (once per app server key):
   `./remote-setup.sh '<public key printed by install.sh>'`. This creates the
   non-root `uorghub-backup` account that owns `/srv/backups/uorghub`.
2. **App server**, from the repo checkout, as root:
   `./deploy/backup/install.sh <instance>`. This installs the scripts into
   `/opt/uorghub-backup` (outside the checkout, so a deploy never touches
   them), creates the config if missing, creates the SSH key and enables the
   timer. Re-run it after pulling new script versions.
