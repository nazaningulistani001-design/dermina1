# DERMINA database setup

## Local-only database

Use a dedicated local MySQL database such as `dermina_local`. Keep its credentials separate from any managed or production credentials. Configure the connection in an untracked `.env` file.

Example:

```text
DATABASE_URL=mysql://dermina_local:local-password@127.0.0.1:3306/dermina_local
```

## Apply migrations locally

```powershell
pnpm db:migrate
pnpm exec drizzle-kit check
```

The migration chain is `0000_initial_users.sql`, `0001_sparkling_stepford_cuckoos.sql`, `0002_last_unus.sql`, and additive `0003_needy_ben_grimm.sql`. Migration 0003 adds nullable checkout idempotency and order-token fields plus unique indexes. It does not delete or rewrite existing rows.

## Production/shared safety

Do not run `pnpm db:migrate` or `pnpm db:push` while `DATABASE_URL` points to the shared or production database. Production migration requires a verified backup, an approved change window, and explicit owner approval. No migration was applied by this package delivery.

## Local reset

For a disposable local database only, stop the app and recreate the local schema through your local MySQL administration tool. Do not use destructive reset commands against a shared database. Preserve any local backup needed for debugging.

## Data boundaries

The package contains schema and migrations, not production data. It intentionally does not include customer records, orders, payment records, database dumps, credentials, API keys, or session tokens.
