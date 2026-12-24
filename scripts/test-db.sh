#!/usr/bin/env bash
# Runs the real migration and the seed on a local Postgres, then the isolation
# tests. Needs a server: PGURL, or a local Postgres 15+ reachable as "postgres".
set -euo pipefail
cd "$(dirname "$0")/.."
URL="${PGURL:-postgres://postgres:postgres@127.0.0.1:5432}"
DB="dojoburo_test"
psql "$URL/postgres" -qc "drop database if exists $DB with (force)" -c "create database $DB"
for f in scripts/db-stub.sql supabase/migrations/001_init.sql supabase/migrations/002_billing.sql supabase/seed.sql; do psql "$URL/$DB" -q -v ON_ERROR_STOP=1 -f "$f" > /dev/null; done
TEST_DATABASE_URL="$URL/$DB" npx vitest run --config vitest.db.config.mts
