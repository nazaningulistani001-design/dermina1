# DERMINA Admin Security Report

Date: 2026-12-05

## Implemented controls

- Manus OAuth remains available and its server-side signed session architecture was not replaced.
- `OWNER_OPEN_ID` remains server-only and continues to control owner bootstrap; client input cannot assign admin role.
- Passwords use salted, versioned `scrypt` hashes with timing-safe verification. No password, token, API key, or customer record is written to logs.
- Password sessions use random opaque tokens, SHA-256 token storage, expiration, HTTP-only cookies, SameSite=Lax, and server-side revocation.
- Login errors are intentionally generic to reduce username enumeration. Login throttling is applied independently by source address and normalized account name. Repeated failures update persisted lockout state.
- Recovery tokens are random, hashed at rest, expiring, single-use, and consumed atomically before the password update. Existing password sessions are revoked after recovery.
- State-changing tRPC requests enforce same-origin checks when an Origin header is present and reject explicit cross-site Fetch Metadata requests. Cookie policy remains an additional CSRF boundary.
- Public product projections continue to exclude cost and minimum-stock fields; admin procedures remain server-side protected.
- Existing checkout idempotency, atomic inventory checks, cancellation restoration guard, and order-access-token expiration were preserved.

## Recovery delivery configuration

Recovery delivery is intentionally blocked by default. The current environment template contains:

- `DERMINA_RECOVERY_DELIVERY_ENABLED=false`
- `DERMINA_RECOVERY_BASE_URL=https://admin.example.invalid/recover`

Before enabling delivery, implement and review a server-only provider adapter that reads provider credentials from a secret manager, validates HTTPS and recipient handling, sends only a short-lived tokenized recovery link, redacts provider errors, and has delivery rate limits. Do not put provider API keys in `.env.example`, browser code, URLs outside the recovery link, or logs. Until that adapter exists, recovery requests return a generic response and do not expose a usable token.

## Remaining security work

- Add granular Owner/Admin/Staff permission tables and per-module permission middleware.
- Add isolated MySQL integration tests for migration application, concurrent lockout/session behavior, recovery-token race handling, and cookie persistence.
- Add audit entries for credential setup, login lockout, session revocation, and recovery completion without storing secrets.
- Complete production observability, backup rehearsal, and owner identity verification before launch.
