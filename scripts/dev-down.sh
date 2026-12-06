#!/usr/bin/env sh
# ============================================================
#  Vakilay — stop the local development stack
#  usage:  sh scripts/dev-down.sh
# ============================================================
cd "$(dirname "$0")/.."
docker compose -f docker-compose.dev.yml down
echo "==> stopped.  Your db/vakilay.db is untouched (it lives on the host)."
