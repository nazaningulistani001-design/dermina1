# DERMINA deployment guide

## Current state

The application is prepared as a pre-production checkpoint. It has not been published and no DNS or payment configuration was changed.

## Required server configuration

- `DATABASE_URL`: managed MySQL-compatible database connection.
- `MANUS_PROJECT_ID`, `MANUS_JWT_SECRET`, `MANUS_OAUTH_API_URL`, and other Manus runtime values supplied by the platform.
- `OWNER_OPEN_ID`: exact stable owner OAuth identity, server scope only.
- `PORT`: normally 3000 in the container.
- Never expose `DATABASE_URL`, `MANUS_JWT_SECRET`, OAuth credentials, or owner identity in browser configuration, logs, screenshots, or client code.

## Pre-deploy sequence

1. Review the intended commit and `DERMINA_PRODUCTION_READINESS.md`.
2. Run `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test -- --run`, `pnpm build`, and `pnpm exec drizzle-kit check`.
3. Review `pnpm audit --prod --audit-level high`; remediate or document every accepted advisory.
4. Back up the database and verify the backup artifact before schema change.
5. Review and apply `drizzle/0003_needy_ben_grimm.sql` using the approved migration mechanism. Do not improvise destructive SQL.
6. Confirm `/api/health` returns HTTP 200, `/manus-routes.json` returns valid JSON, and `/robots.txt` / `/sitemap.xml` return the expected content.
7. Verify owner admin access and ordinary-user denial with safe accounts.
8. Configure real catalog, zones, contact, policy, and payment records in the admin workflow.
9. Obtain explicit owner approval for publication. Publication remains a separate action from code checkpointing.

## Container contract

The existing `Dockerfile` builds the Vite client and bundled Express server and starts `dist/index.js`. The app listens on `0.0.0.0` and honors `PORT`. The deployment health path is `/api/health`.

## Rollback

For an application-only regression, roll back to the prior approved code checkpoint after checking schema compatibility. Do not roll back application code below the first version that expects migration 0003 unless the new nullable columns are retained. For a migration failure, stop the rollout, preserve logs with secrets redacted, restore from the verified backup only through the owner-approved database recovery process, and document the incident.

## Not allowed without explicit approval

Do not publish publicly, change DNS, activate real payment processing, start financial transactions, purchase services/domains, send customer messages, or run destructive production database operations.
