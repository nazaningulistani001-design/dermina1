# DERMINA — Owner Action Checklist

## Staging access and infrastructure

- [ ] Create a separately named MySQL-compatible staging database and least-privilege staging user.
- [ ] Provide a staging-only `DATABASE_URL`; never reuse a production or shared DSN for test writes.
- [ ] Configure staging `MANUS_PROJECT_ID`, OAuth values, session secret, and server-only variables.
- [ ] Set the exact stable Owner identity in server-scoped `OWNER_OPEN_ID`.
- [ ] Provide an approved HTTPS staging host if a remote staging deployment is required.

## Database and recovery

- [ ] Back up the empty or existing staging database before migration.
- [ ] Run `pnpm exec drizzle-kit check` and `pnpm db:migrate` only against staging.
- [ ] Verify the migration journal, indexes, nullable columns, foreign keys, and row counts.
- [ ] Perform a restore rehearsal into a separate recovery database and record the result.

## Authentication and operations

- [ ] Re-authenticate the Owner and verify the persisted `admin` role and `admin.dashboard` access.
- [ ] Verify a separate ordinary OAuth user receives HTTP 403 for administrative procedures.
- [ ] Confirm audit entries for Owner bootstrap and sensitive mutations.
- [ ] Configure error monitoring and alerting with tokens, addresses, phone numbers, and secrets redacted.

## Store data and workflow

- [ ] Enter only verified products, images, prices, stock, categories, warnings, and usage information.
- [ ] Configure real delivery zones and fees.
- [ ] Enable only payment methods the business actually supports; no fake gateway is implied.
- [ ] Add owner-approved privacy, return/refund, cancellation, support, and operating-hour policies.
- [ ] Run isolated duplicate-checkout, concurrent-stock, order-status, cancellation-restore, and replay tests with clearly marked fixtures.

## Release approval

- [ ] Review accessibility, mobile RTL, performance, dependency advisories, backup, monitoring, and rollback evidence.
- [ ] Confirm no demonstration imagery or test records remain in launch data.
- [ ] Give separate explicit approval before publication, DNS, live payments, customer messaging, or production migration.
