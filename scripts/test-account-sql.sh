#!/usr/bin/env bash
# Pruebas de RLS y RPC de las cuentas vinculadas contra Postgres local.
# No usa ningún proyecto Supabase alojado ni ninguna clave.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
db="${PICTOMARU_TEST_DB:-pictomaru_accounts_test}"
# En GitHub Actions el usuario postgres no puede leer el directorio del job.
# Se copian los SQL a un temporal legible y psql sigue mostrando el nombre del archivo.
stage="$(mktemp -d)"
chmod 755 "$stage"
trap 'rm -rf "$stage"' EXIT
install -m 644 "$root/supabase/tests/00_local_auth.sql" "$stage/00_local_auth.sql"
install -m 644 "$root/supabase/migrations/20261203100000_account_linking.sql" "$stage/account_linking.sql"
install -m 644 "$root/supabase/migrations/20261224120000_account_reencrypt.sql" "$stage/account_reencrypt_mig.sql"
install -m 644 "$root/supabase/tests/account_linking_rls.sql" "$stage/account_linking_rls.sql"
install -m 644 "$root/supabase/tests/account_reencrypt.sql" "$stage/account_reencrypt_test.sql"
psql_as() {
  if command -v sudo >/dev/null 2>&1 && id postgres >/dev/null 2>&1; then
    sudo -u postgres psql -v ON_ERROR_STOP=1 "$@"
  else
    psql -v ON_ERROR_STOP=1 "$@"
  fi
}
psql_as -d postgres -c "DROP DATABASE IF EXISTS ${db};"
psql_as -d postgres -c "CREATE DATABASE ${db};"
psql_as -d "$db" -f "$stage/00_local_auth.sql"
psql_as -d "$db" -f "$stage/account_linking.sql"
psql_as -d "$db" -f "$stage/account_linking.sql"
psql_as -d "$db" -f "$stage/account_reencrypt_mig.sql"
psql_as -d "$db" -f "$stage/account_reencrypt_mig.sql"
psql_as -d "$db" -f "$stage/account_linking_rls.sql"
psql_as -d "$db" -f "$stage/account_reencrypt_test.sql"
echo "Pruebas SQL de cuentas vinculadas: correctas"
