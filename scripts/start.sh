#!/bin/sh
# Railway start: migrations, then the trading worker in the background, then the website.
# The worker holds a DB lease, so a separately deployed worker service never runs twice.
set -e
npx prisma migrate deploy
if [ "${RUN_WORKER_IN_WEB:-true}" = "true" ]; then
  (
    while true; do
      npx tsx scripts/worker.ts || true
      echo "[start] worker exited, restarting in 5 s"
      sleep 5
    done
  ) &
fi
exec npx next start -p "${PORT:-3000}"
