# DERMINA final implementation report

**Scope:** pre-production hardening checkpoint, 2026-12-03  
**Project:** `/home/ubuntu/dermina`  
**Publication:** not performed  
**Database writes:** no shared-database migration or business-data mutation performed

## Executive result

DERMINA remains a managed React/TypeScript + Express/tRPC + Drizzle/MySQL commerce application with the approved Persian RTL editorial storefront. This checkpoint implements the highest-risk backend controls identified by the audit, but it is not a production-approval record.

## Implemented in this checkpoint

- Public order retrieval now requires a cryptographically derived bearer access token, verifies a SHA-256 token hash with a constant-time comparison, checks a 30-day expiry, applies an in-memory per-IP lookup throttle, and returns only minimum tracking fields. Customer name, phone, address, delivery instructions, payment method, and other private fields are not returned.
- Checkout now requires a client-generated idempotency key. The database stores it under a unique nullable column for additive migration safety. A repeated request returns the original order result rather than creating another order or decrementing stock again.
- The returned order access token is carried only in the confirmation URL after successful checkout. It is not logged or persisted in plaintext.
- Manual inventory adjustment uses an atomic lower-bound predicate and rejects any update that would make stock negative.
- Cancellation compensation is transactional and one-time: each order item is restored once, a compensating inventory movement is recorded, and the transition is audited. Cancelled orders cannot be moved back into an active state.
- Owner bootstrap is server-controlled: incoming role data is ignored, only a configured `OWNER_OPEN_ID` can receive the initial admin role, existing admin roles are preserved, and the first owner promotion creates an audit record.
- Product create/update/archive writes now create audit records in the same transaction.
- Express adds baseline security headers without `X-Frame-Options` or restrictive `frame-ancestors`, preserving embedded Preview behavior.
- Host-aware runtime `robots.txt` and `sitemap.xml` endpoints were added, with static deployment fallbacks. The canonical domain remains owner-configurable and was not invented.
- Unit tests cover token binding, expiry, constant-time matching behavior, public-order privacy projection, throttling, nonnegative inventory rules, order transitions, cancellation eligibility, and owner identity matching.

## Additive migration

`drizzle/0003_needy_ben_grimm.sql` adds nullable `checkoutRequestKey`, `accessTokenHash`, and `accessTokenExpiresAt` columns to `orders`, plus unique indexes for the first two fields. It does not drop, rewrite, or delete existing rows. It has not been applied to the managed database in this task.

## Evidence executed

- `pnpm check` — passed.
- `pnpm test -- --run` — passed: 3 files, 15 tests (the prior baseline was 2 files / 8 tests).
- `pnpm exec drizzle-kit generate` — passed and produced the additive migration.
- Existing protected-admin and platform tests remain passing.
- Static migration review — passed: nullable additive columns, no destructive statements, ordered journal, and backward-compatible nullable unique fields.

## Not claimed complete

The owner identity was not guessed or promoted blindly. `OWNER_OPEN_ID` is not configured in the current environment, so owner provisioning is implemented but not verified. The runtime must have the correct stable OAuth identity in `OWNER_OPEN_ID`, followed by a fresh authentication/upsert and a protected admin query. The new migration must be reviewed and applied through the owner-approved migration process before checkout is enabled against a database without these columns.

The admin UI, full product media workflow, promotions/homepage editor, customer privacy policy pages, observability, isolated database integration tests for concurrent MySQL behavior, and browser-based responsive/accessibility validation remain open work. No payment gateway, courier integration, customer message, financial transaction, publication, or DNS action was performed.
