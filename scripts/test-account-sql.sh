#!/usr/bin/env bash
# Pruebas de RLS y RPC de las cuentas vinculadas contra Postgres local.
# No usa ningún proyecto Supabase alojado ni ninguna clave.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
db="${PICTOMARU_TEST_DB:-pictomaru_accounts_test}"
psql_as() {
  if command -v sudo >/dev/null 2>&1 && id postgres >/dev/null 2>&1; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 "$@"
  else
    psql -v ON_ERROR_STOP=1 "$@"
  fi
}
psql_as -d postgres -c "DROP DATABASE IF EXISTS ${db};"
psql_as -d postgres -c "CREATE DATABASE ${db};"
psql_as -d "$db" -f "$root/supabase/tests/00_local_auth.sql"
psql_as -d "$db" -f "$root/supabase/migrations/20261203100000_account_linking.sql"
psql_as -d "$db" -f "$root/supabase/migrations/20261203100000_account_linking.sql"
psql_as -d "$db" -f "$root/supabase/tests/account_linking_rls.sql"
echo "Pruebas SQL de cuentas vinculadas: correctas"
