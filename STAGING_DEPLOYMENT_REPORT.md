# DERMINA — Staging Deployment Report

## Baseline verification

The supplied baseline was verified before work began. The repository was clean at commit `27938397dfe2560173b1dde470357b59002bca59`. The supplied `DERMINA-WEBSITE.zip` matched SHA-256 `5eb9ba229eb1a6293bf2f8ff8ad2c84d6ae0b12d40f731797226dc4f4206004a`, and `unzip -t` passed.

## Current environment

The managed project has server and database features enabled, a Docker health path at `/api/health`, and a development command on port 3000. The Webdev configuration has `auto_publish: false`. The environment exposes a managed `DATABASE_URL`, but no separate staging database URL and no `OWNER_OPEN_ID` declaration were present. Secrets were not printed or copied into this report.

A genuine public staging deployment was **not launched**. The available managed Preview origin is not represented as a production-like staging URL and must not be treated as one. No DNS, publication, payment integration, or production migration was performed.

## Read-only verification

| Check | Result | Evidence |
|---|---|---|
| Repository/checkpoint match | PASS | Expected commit matched exactly. |
| Package checksum/integrity | PASS | Supplied SHA-256 matched; ZIP test passed. |
| Health endpoint | PASS | `/api/health` returned HTTP 200 and `{"status":"ok"}`. |
| Route manifest | PASS | `/manus-routes.json` returned HTTP 200 valid JSON. |
| RTL storefront browser smoke | PASS | Local browser render contained RTL direction, DERMINA, storefront, and cart markers. |
| Unauthenticated admin denial | PASS | `admin.dashboard` returned HTTP 403. |
| Separate staging database | BLOCKED | No separate staging DSN was configured. |
| Owner OAuth verification | BLOCKED | `OWNER_OPEN_ID` and an owner-authenticated session were unavailable. |
| HTTPS staging URL | NOT VERIFIED | No staging deployment was launched. |

## Required to create a real staging environment

The Owner must provide or configure a disposable staging MySQL database, a server-scoped `OWNER_OPEN_ID`, a staging-only `DATABASE_URL`, a staging session secret and OAuth configuration, and an approved HTTPS host or managed deployment target. The staging database must be distinct from any production or shared database. Only after those values exist should the local migration, authenticated admin, isolated order workflow, and HTTPS cookie checks be repeated.
