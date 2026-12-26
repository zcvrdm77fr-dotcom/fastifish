#!/bin/sh
set -eu
umask 077

DATA_DIR="${DATA_DIR:-/var/data}"
if [ -n "${RAILWAY_ENVIRONMENT_ID:-}" ] && [ "${RAILWAY_VOLUME_MOUNT_PATH:-}" != "$DATA_DIR" ]; then
  echo "Railway: mount the feed volume at $DATA_DIR before starting the API." >&2
  exit 1
fi
if [ "${REQUIRE_EXISTING_DB:-0}" = "1" ] && { [ ! -s "$DATA_DIR/fastfishing.db" ] || [ ! -d "$DATA_DIR/uploads" ]; }; then
  echo "FastFishing: tietokanta tai kuvahakemisto puuttuu. Tarkista levyn liitos." >&2
  exit 1
fi
mkdir -p "$DATA_DIR" "$DATA_DIR/uploads" "$DATA_DIR/backups"
chown -R node:node "$DATA_DIR"
chmod 0700 "$DATA_DIR" "$DATA_DIR/uploads" "$DATA_DIR/backups"

exec gosu node "$@"
