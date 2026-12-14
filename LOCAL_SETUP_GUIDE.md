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

The package preserves Manus OAuth and adds an optional username/password form. There is no public registration. First sign in with an approved Manus OAuth account that already has the server-side `admin` role, then use the protected `admin.setPasswordCredentials` procedure/UI to set a unique username and a password of at least 12 characters. Passwords are stored only as versioned scrypt hashes; the password session is HTTP-only, short-lived, SameSite=Lax, and revocable.

Password recovery is implemented as hashed, single-use, expiring database tokens, but delivery is intentionally blocked until a reviewed email provider adapter is configured. `DERMINA_RECOVERY_DELIVERY_ENABLED=false` is the safe local default. Do not return recovery tokens from an API response or add them to logs. `OWNER_OPEN_ID` remains server-only and is still required for owner bootstrap; do not bypass server-side role enforcement with client-side edits.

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
