#!/bin/sh
set -eu
PORT=3000 node /app/web/apps/web/server.js &
web=$!
PORT=3001 node /app/admin/apps/admin/server.js &
admin=$!
trap 'kill "$web" "$admin" 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT
while kill -0 "$web" 2>/dev/null && kill -0 "$admin" 2>/dev/null; do
    sleep 1
done
exit 1
