#!/usr/bin/env bash
set -euo pipefail

: "${DERMINA_STAGING_DATABASE_URL:?Set an explicitly identified disposable staging URL}"
: "${DERMINA_STAGING_DATABASE_NAME:?Set the staging database name}"
: "${DERMINA_STAGING_CONFIRM:?Set the staging confirmation token}"
: "${DERMINA_STAGING_DISPOSABLE:?Set DERMINA_STAGING_DISPOSABLE=true}"
: "${DERMINA_STAGING_RESTORE_DATABASE_URL:?Set an explicitly identified empty restore URL}"
: "${DERMINA_STAGING_RESTORE_DATABASE_NAME:?Set the restore database name}"
: "${DERMINA_STAGING_RESTORE_CONFIRM:?Set the restore confirmation token}"
: "${DERMINA_STAGING_RESTORE_EMPTY:?Set DERMINA_STAGING_RESTORE_EMPTY=true for a pre-created empty database}"
: "${DERMINA_STAGING_BACKUP_PATH:?Set a local backup path outside the repository}"

if [[ "$DERMINA_STAGING_DISPOSABLE" != "true" || "$DERMINA_STAGING_RESTORE_EMPTY" != "true" ]]; then
  echo "Refusing to run: both targets must be explicitly confirmed disposable/empty." >&2
  exit 1
fi

pnpm exec tsx scripts/validate-staging.ts >/tmp/dermina-staging-targets.json
mkdir -p "$(dirname "$DERMINA_STAGING_BACKUP_PATH")"
echo "Validated dedicated staging and restore targets; credentials were not printed."

echo "Creating backup before migration..."
mysqldump --single-transaction --routines --triggers "$DERMINA_STAGING_DATABASE_URL" > "$DERMINA_STAGING_BACKUP_PATH"
test -s "$DERMINA_STAGING_BACKUP_PATH"

echo "Applying existing migrations to staging..."
DATABASE_URL="$DERMINA_STAGING_DATABASE_URL" pnpm exec drizzle-kit migrate

echo "Inspecting migrated schema..."
DATABASE_URL="$DERMINA_STAGING_DATABASE_URL" pnpm exec tsx scripts/inspect-staging-schema.ts

echo "Running real MySQL integration and concurrency tests..."
DERMINA_STAGING_DATABASE_URL="$DERMINA_STAGING_DATABASE_URL" DERMINA_STAGING_DATABASE_NAME="$DERMINA_STAGING_DATABASE_NAME" DERMINA_STAGING_CONFIRM="$DERMINA_STAGING_CONFIRM" DERMINA_STAGING_DISPOSABLE=true DATABASE_URL="$DERMINA_STAGING_DATABASE_URL" pnpm exec vitest run server/mysql.integration.test.ts

echo "Restoring backup into the second pre-created disposable database..."
mysql "$DERMINA_STAGING_RESTORE_DATABASE_URL" < "$DERMINA_STAGING_BACKUP_PATH"

echo "Verifying restored schema counts..."
DERMINA_STAGING_DATABASE_URL="$DERMINA_STAGING_RESTORE_DATABASE_URL" DERMINA_STAGING_DATABASE_NAME="$DERMINA_STAGING_RESTORE_DATABASE_NAME" DERMINA_STAGING_CONFIRM="$DERMINA_STAGING_RESTORE_CONFIRM" DERMINA_STAGING_DISPOSABLE=true pnpm exec tsx scripts/inspect-staging-schema.ts
mysql --batch --skip-column-names "$DERMINA_STAGING_RESTORE_DATABASE_URL" -e "SELECT COUNT(*) AS product_count FROM products; SELECT COUNT(*) AS order_count FROM orders;"

echo "PASS: guarded staging verification and restore workflow completed."
