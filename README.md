# DERMINA — درمینا

DERMINA is a real React 19 + TypeScript + Vite storefront with an Express 4 + tRPC 11 backend, Drizzle ORM, MySQL-compatible persistence, and Manus OAuth for administrator authentication. It is a pre-production commerce platform for cosmetics, personal care, and hygiene products; it is not a static mockup.

## Current scope

The current implementation includes the RTL Persian storefront, catalog search/filtering, product details, local cart, guest checkout, delivery zones, order confirmation, secure order tracking tokens, checkout idempotency, atomic stock checks, cancellation stock restoration, admin dashboard, products, product archive, order status/payment updates, inventory adjustment, settings, delivery zones, security tests, migrations, deployment documentation, and honest empty states when no real catalog data has been entered.

Enterprise modules such as procurement, supplier management, finance, CRM, staff permission matrices, advanced analytics, and AI Assist are not claimed complete in this package.

## Quick start

Use Node.js 20 or newer, pnpm 10, and a local MySQL 8-compatible server. Copy `.env.example` to `.env`, point `DATABASE_URL` to a local database, install packages, apply migrations only to that local database, and start the development server:

```powershell
Copy-Item .env.example .env
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev
```

Open `http://localhost:3000`. Full Windows PowerShell steps are in `INSTALLATION_GUIDE.md` and `LOCAL_SETUP_GUIDE.md`.

## Safe database rule

Never use a shared or production `DATABASE_URL` with `pnpm db:migrate` or `pnpm db:push`. The checked-in migration `0003_needy_ben_grimm.sql` is additive but remains owner-controlled and was not applied during this delivery. Local development should use a separately named database and credentials.

## Scripts

- `pnpm dev` — development Express/Vite server.
- `pnpm build` — production client and server build.
- `pnpm start` — serve the built application.
- `pnpm check` — TypeScript check.
- `pnpm test -- --run` — Vitest tests.
- `pnpm exec drizzle-kit check` — migration consistency check.
- `pnpm db:migrate` — apply checked-in migrations to the configured database; local database only.
- `pnpm db:push` — generates and applies schema changes; do not use against shared or production databases.

## Authentication

The application preserves Manus OAuth. It does not add email/password authentication in this phase. The `/admin` route shows the real OAuth entry point and protected admin procedures require a persisted server-side `admin` role. Owner bootstrap is controlled by the server-side `OWNER_OPEN_ID` value and is not verified in the packaged environment.

## Delivery evidence

The current approved source checkpoint is `d90038e74e5084930bdbf4fddcfacf51e073f0c9`. The final staging-preparation run passed 15 tests, TypeScript check, production build, Drizzle migration consistency, browser smoke, and safe unauthenticated-admin denial. Owner OAuth and isolated database staging remain blocked until the required server configuration and separate staging DSN are provided. See `STAGING_DEPLOYMENT_REPORT.md`, `DATABASE_READINESS_REPORT.md`, `OWNER_AUTH_VERIFICATION.md`, `REAL_ORDER_WORKFLOW_REPORT.md`, and `PRODUCTION_BLOCKERS.md`.

## Unified DERMINA-WEBSITE delivery

This repository is delivered as one archive named `DERMINA-WEBSITE.zip`. After extraction, open the `DERMINA-WEBSITE` folder in VS Code. The root `index.html` is a local offline edition: double-click it or open it with `file://` in a modern browser. It uses only local CSS, JavaScript, and the local DERMINA mark; it stores demonstration data in browser `localStorage` and clearly labels simulated checkout, local orders, and local admin actions.

The offline edition is not secure authentication and does not send orders to the real store. For the real full-stack application on Windows 10/11:

```powershell
pnpm install
Copy-Item .env.example .env
# Configure only local DATABASE_URL and local runtime secrets in .env
pnpm check
pnpm test
pnpm build
pnpm dev
```

Never copy production `.env` values, customer data, private keys, `node_modules`, or production database dumps into the delivery archive.
