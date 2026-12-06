#!/usr/bin/env sh
# ============================================================
#  Vakilay — start the local development stack
#  usage:  sh scripts/dev-up.sh
# ============================================================
set -e
cd "$(dirname "$0")/.."
echo "==> building (only the first time / when files change)..."
docker compose -f docker-compose.dev.yml build
echo "==> starting Vakilay on http://localhost:3000"
docker compose -f docker-compose.dev.yml up
