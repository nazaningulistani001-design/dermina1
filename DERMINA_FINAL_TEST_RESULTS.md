# DERMINA final test results

**Checkpoint date:** 2026-12-03  
**Environment:** managed Sandbox project directory `/home/ubuntu/dermina`  
**Shared database mutations:** none

## Executed and passed

| Check | Result | Evidence |
|---|---|---|
| TypeScript | PASS | `pnpm check` completed with exit code 0 |
| Unit/platform/security tests | PASS | `pnpm test -- --run`: 3 files, 15 tests passed |
| Production build | PASS with existing warning | `pnpm build` completed; Vite retained the existing classic `/api/platform/config.js` warning |
| Drizzle migration generation | PASS | `pnpm exec drizzle-kit generate` produced `drizzle/0003_needy_ben_grimm.sql` |
| Drizzle migration chain | PASS | `pnpm exec drizzle-kit check` returned “Everything's fine” |
| Additive migration inspection | PASS | Only nullable order columns and unique indexes are generated |
| Runtime HTTP smoke | PASS | Built server returned health 200, route manifest 200, robots 200, and sitemap 200 on an isolated local port |
| Migration backward-compatibility review | PASS | Static review confirmed nullable additions, no DROP/DELETE statements, ordered journal entry, and MySQL-compatible nullable unique columns |
| Source-level admin boundary | PASS from prior audit | Existing `adminProcedure` denial test and server-side role check remain in place |

## Required before launch, not executed against shared production data

- Disposable-database integration tests for repeated checkout, concurrent stock, token privacy, cancellation replay, and migration application.
- Owner bootstrap verification with the actual configured `OWNER_OPEN_ID` (not configured in this environment; the value was not exposed or guessed).
- Browser-based RTL/mobile/keyboard/screen-reader/contrast checks.
- Dependency audit review and remediation/exception record.

## Dependency audit

`pnpm audit --prod --audit-level high` reported 4 advisories: 2 low and 2 moderate. They remain an owner-review item; no blind dependency upgrade was applied during this hardening checkpoint.

## P0/P1 verification boundary

The token expiry, public-field minimization, rate limit, nonnegative inventory predicate, explicit order transition, eligible cancellation restoration, and configured-owner matching rules are covered by deterministic tests. A real concurrent MySQL transaction test was not executed because no isolated MySQL service is available and using the shared managed database would violate the safety constraint. The SQL implementation uses a unique idempotency constraint and conditional stock updates; those require an owner-approved isolated database test before launch.

No test creates a production order, customer, payment, or financial transaction. Any future integration suite must use a disposable database or isolated test schema.
