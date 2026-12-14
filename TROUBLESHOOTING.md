# DERMINA troubleshooting

## `pnpm` is not recognized

Install Node.js, run `corepack enable`, and activate the pinned package manager:

```powershell
corepack prepare pnpm@10.18.0 --activate
```

Restart PowerShell after installation.

## Database connection fails

Confirm MySQL is running, the database exists, the local user has privileges, and `.env` contains a local `DATABASE_URL`. Do not solve this by copying a production connection string.

## Migration fails

Stop the application, inspect the first error, and verify that the connection points to the intended local database. Do not rerun against a shared database. Preserve the error text without including credentials, then inspect the migration SQL and local schema.

## Public site loads but catalog is empty

An empty catalog is expected when no local products exist. The package does not fabricate products. Enter explicit local test fixtures through an authorized local workflow if needed.

## Admin login does not complete

The current package uses Manus OAuth, not email/password. Confirm the local OAuth application callback configuration and platform variables. Confirm the session secret is local-only. `OWNER_OPEN_ID` must match the approved stable OAuth identity exactly; never guess it or print it.

## Build warning about `/api/platform/config.js`

The current Vite build emits a known warning because the platform config script is intentionally served by Express. The build still completes successfully. Do not replace the script with a fake static configuration.

## Port already in use

Choose another local port:

```powershell
$env:PORT="3100"
pnpm dev
```

Then open `http://localhost:3100`.

## Never include in bug reports

Do not attach `.env`, database URLs, passwords, access tokens, OAuth codes, session cookies, customer phone numbers, addresses, or production screenshots containing private information.
