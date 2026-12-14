# DERMINA — Database Readiness Report

## Source schema and migration state

The typed schema and source migration journal are present. The source migration sequence contains `0000_initial_users.sql`, `0001_sparkling_stepford_cuckoos.sql`, `0002_last_unus.sql`, and additive `0003_needy_ben_grimm.sql`. `pnpm exec drizzle-kit check` passed with `Everything's fine`.

Migration `0003` adds nullable checkout idempotency and order-access-token columns plus unique indexes. It does not drop tables, delete records, or overwrite existing business rows. It remains unapplied by this task. Live migration state was not queried because the configured managed database is not identified as a separate disposable staging database.

## Status classification

| Area | Result | Detail |
|---|---|---|
| Schema source | PASS | Drizzle schema is present and type-checked. |
| Migration ordering | PASS | Drizzle consistency check passed. |
| Backward-compatible shape review | PASS | Migration 0003 is additive and nullable. |
| Separate staging database | BLOCKED | No staging-specific DSN was configured. |
| Applying migrations | NOT PERFORMED | No migration was applied to shared or production data. |
| Live migration inventory | BLOCKED | Requires an explicitly identified staging database. |
| Restore rehearsal | NOT VERIFIED | No disposable staging database and backup artifact were available. |

## Safe initialization procedure

Create a new, separately named MySQL 8-compatible staging database and a least-privilege staging user. Copy `.env.example` to `.env` only on the staging host, set the staging `DATABASE_URL`, configure the staging OAuth/session values, and take a database backup before any migration. Run `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm exec drizzle-kit check`, and then `pnpm db:migrate` against the staging DSN only. Verify the migration journal and table/index definitions afterward. Never point `pnpm db:migrate` or `pnpm db:push` at a shared or production DSN.

For rollback, stop writes, preserve logs and the current schema version, restore the last verified backup into a separate recovery database first, validate row counts and constraints, and only then perform an owner-approved cutover. The existing `DERMINA_BACKUP_AND_RECOVERY.md` and `DATABASE_SETUP.md` contain the longer runbook.

## Current conclusion

The source is migration-ready, but the application is not database-staging-ready until an isolated database is configured and a backup/restore rehearsal is completed there.
