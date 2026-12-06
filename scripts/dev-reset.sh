#!/usr/bin/env sh
# ============================================================
#  Vakilay — nuclear reset of the container caches
#  (node_modules + .next volumes).  The host database is NOT
#  touched.  Use only when the container behaves strangely.
#  usage:  sh scripts/dev-reset.sh
# ============================================================
cd "$(dirname "$0")/.."
docker compose -f docker-compose.dev.yml down -v
echo "==> caches removed.  Next 'up' will rebuild node_modules (~2-4 min)."
