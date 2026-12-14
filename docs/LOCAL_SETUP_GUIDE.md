# DERMINA local setup guide

## 1. Copy the package

Extract the ZIP into a working folder such as `C:\Projects\dermina`. Do not extract it into a folder containing production credentials.

## 2. Create local configuration

```powershell
Set-Location C:\Projects\dermina
Copy-Item .env.example .env
notepad .env
```

Set a long local-only `MANUS_JWT_SECRET` and a local `DATABASE_URL`. Leave owner and platform values blank unless a controlled local OAuth setup has been configured.

## 3. Install and migrate locally

```powershell
pnpm install --frozen-lockfile
pnpm db:migrate
```

Migrations create the local schema. The application does not seed fake products, customers, orders, payments, or financial data. Default category/settings behavior is part of the existing application and should be reviewed before use.

## 4. Start the application

```powershell
pnpm dev
```

Visit `http://localhost:3000`, `/catalog`, `/checkout`, and `/admin`. Empty catalog states are expected until real or explicitly local test data is entered.

## 5. Local admin authentication

The current phase preserves Manus OAuth. There is no email/password form, password reset, or 30-hour password lockout in this package. The admin page uses the actual existing OAuth flow and server-side role enforcement. Do not bypass it with client-side edits. For local-only admin testing, configure an approved development OAuth application and set `OWNER_OPEN_ID` only in the uncommitted local `.env`.

## 6. Safe test data

Use a disposable local database for synthetic test products or orders. Never use real customer records, real payments, or the shared managed database as a test fixture. Delete or recreate the local database when the test run is complete.

## 7. Useful checks

```powershell
pnpm check
pnpm test -- --run
pnpm exec drizzle-kit check
pnpm build
curl http://localhost:3000/api/health
```

PowerShell equivalent for the last command is `Invoke-WebRequest http://localhost:3000/api/health`.
