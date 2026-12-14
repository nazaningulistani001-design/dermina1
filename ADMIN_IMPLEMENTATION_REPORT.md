# DERMINA Admin Implementation Report

Date: 2026-12-05
Baseline: `634f8a111486e90f11593766b0a34f0f0b943250`
Recovery tag: `dermina-recovery-admin-baseline`

## Completed

- Added optional username/password authentication alongside Manus OAuth.
- Added versioned salted Node `scrypt` password hashing; plaintext passwords are never stored.
- Added protected admin credential setup; public administrator registration is not present.
- Added short-lived password sessions stored server-side with hashed opaque tokens and revocation support.
- Added generic credential failure messages, per-source and per-account throttling, and persisted temporary lockout after repeated failures.
- Added same-origin validation for state-changing tRPC requests and kept secure HTTP-only cookie handling. Password cookies use `Secure` in production/HTTPS and support local HTTP development only in non-production.
- Added recovery-token schema and generic request/complete procedures. Tokens are hashed, expiring, single-use, and session-revoking when consumed.
- Added RTL Persian Admin login experience with password login, Manus OAuth fallback, loading/error states, recovery request notice, and secure logout control.
- Preserved existing product, order, inventory, settings, checkout idempotency, public-order-token, and OAuth functionality.
- Updated Windows/local setup guidance and safe `.env.example` variables.

## Partially completed

- The current Admin Panel supports dashboard, product creation/archive, category reads, order status/payment updates, inventory adjustments, store settings, and delivery-zone creation. Full edit/restore/detail workflows, customer screens, date-filtered reports, promotion/homepage management, and richer audit views still require implementation.
- The existing authorization model remains `user`/`admin` with server-side checks. Owner identity is still controlled by `OWNER_OPEN_ID`; granular Owner/Admin/Staff permission tables are not yet implemented.
- Password recovery storage and validation are implemented, but delivery is blocked until a reviewed email provider adapter is configured. No recovery token is returned or logged.

## Not verified

- No migration was applied to a shared or production database.
- No isolated MySQL integration run verified the new tables, concurrent password login, recovery-token race behavior, or end-to-end cookie persistence.
- `OWNER_OPEN_ID` provisioning remains unverified in this environment because it is not configured.
- No production publish, DNS, payment activation, or customer notification was performed.
