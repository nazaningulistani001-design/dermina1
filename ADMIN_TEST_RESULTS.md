# DERMINA Admin Test Results

Date: 2026-12-05

## Executed successfully

- `pnpm check` — PASS (`tsc --noEmit`).
- `pnpm test -- --run` — PASS: 4 test files, 18 tests.
  - `server/auth.logout.test.ts`
  - `server/passwordAuth.test.ts`
  - `server/platform.test.ts`
  - `server/security.test.ts`
- `DATABASE_URL=mysql://placeholder:placeholder@127.0.0.1:3306/placeholder pnpm exec drizzle-kit check` — PASS. This used a placeholder URL for static migration consistency and did not connect or apply migrations.
- `pnpm build` — PASS. Vite emitted the existing non-fatal warning that `/api/platform/config.js` lacks `type="module"`.
- `git diff --check` — PASS.

## Covered by automated tests

- Password hash format, salting, verification, and wrong-password rejection.
- Generic credential error behavior and temporary lockout helper.
- Expired/revoked password-session predicates.
- Used/expired recovery-token predicates.
- Secure logout regression for both OAuth and password-session cookies.
- Existing signed-session, order/inventory/security tests.

## Not executed

- No shared or production migration was applied.
- No isolated MySQL database was available for end-to-end CRUD, migration, concurrent inventory, password session persistence, recovery-token atomicity, or real cookie tests.
- No live email-provider recovery delivery was attempted.
- No production OAuth Owner provisioning was verified because `OWNER_OPEN_ID` is not configured in this environment.
- No production browser accessibility or cross-device QA was performed.
