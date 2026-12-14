# DERMINA installation guide

## Requirements

Install Node.js 20 or newer, Git, pnpm 10, and MySQL 8 or a compatible local server. Windows users can install Node.js from the official Node.js installer and then enable pnpm with `corepack enable` followed by `corepack prepare pnpm@10.18.0 --activate`.

## PowerShell installation

From the extracted project directory:

```powershell
Copy-Item .env.example .env
corepack enable
corepack prepare pnpm@10.18.0 --activate
pnpm install --frozen-lockfile
```

Open `.env` and set only local values. In particular, set `DATABASE_URL` to a local database. Do not copy production credentials into the file.

## Local database

Create a separate local database and user. One example from a MySQL client is:

```sql
CREATE DATABASE dermina_local CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'dermina_local'@'localhost' IDENTIFIED BY 'use-a-local-password';
GRANT ALL PRIVILEGES ON dermina_local.* TO 'dermina_local'@'localhost';
FLUSH PRIVILEGES;
```

Set `DATABASE_URL=mysql://dermina_local:use-a-local-password@127.0.0.1:3306/dermina_local` in `.env`, then run:

```powershell
pnpm db:migrate
```

This command must never be pointed at the shared or production database.

## Run and verify

```powershell
pnpm check
pnpm test -- --run
pnpm build
pnpm dev
```

Open `http://localhost:3000`. The public storefront works without an account when the local database is empty. The admin route uses Manus OAuth; a local OAuth callback requires the appropriate authorized development configuration. No password login was added in this phase.

## Production-like local run

```powershell
pnpm build
$env:NODE_ENV="production"
$env:PORT="3000"
pnpm start
```

The health endpoint is `http://localhost:3000/api/health`. Stop the process with `Ctrl+C`.
