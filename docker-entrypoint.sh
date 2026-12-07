#!/bin/sh
set -eu

DATA_DIR="${DATA_DIR:-/var/data}"
if [ -n "${RAILWAY_ENVIRONMENT_ID:-}" ] && [ "${RAILWAY_VOLUME_MOUNT_PATH:-}" != "$DATA_DIR" ]; then
  echo "Railway: mount the feed volume at $DATA_DIR before starting the API." >&2
  exit 1
fi
mkdir -p "$DATA_DIR" "$DATA_DIR/uploads" "$DATA_DIR/backups"
chown -R node:node "$DATA_DIR"

exec gosu node "$@"
