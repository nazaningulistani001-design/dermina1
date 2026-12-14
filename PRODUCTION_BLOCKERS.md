# DERMINA — Production Blockers

## Release verdict

**NOT SAFE FOR production release.** The current source is a credible pre-production commerce foundation, but the staging and Owner verification prerequisites are not complete.

## Blocking items

1. No separate staging database is configured. The managed database variables are present but are not an approved staging isolation boundary.
2. `OWNER_OPEN_ID` is not configured, so Owner role provisioning and authenticated admin access cannot be verified.
3. Migration `0003_needy_ben_grimm.sql` has not been applied and verified in an owner-approved staging change window.
4. Checkout concurrency, cancellation restoration, migration execution, and backup/restore have not been run against a disposable MySQL database.
5. Real catalog, delivery zones, contact details, payment rules, and owner-approved policies are not present as verified launch data. No business data was fabricated.
6. Production monitoring, alerting, log retention, and redaction need Owner-approved configuration and a rehearsal.
7. Browser accessibility, keyboard, screen-reader, and real-device mobile validation remain incomplete.
8. Dependency advisories and the existing Vite platform-config warning require review before launch.
9. Admin workflows remain partial in the full-stack application; the source package does not claim procurement, finance, CRM, staff permission matrices, or AI Assist as complete.

## Confirmed improvement in this staging pass

Unauthenticated administrative access remains HTTP 403, and the tRPC error formatter now removes stack traces and filesystem paths from error responses. TypeScript, the 15-test suite, production build, and Drizzle check passed after this change.

## Prohibited until explicit approval

Do not publish, change DNS, connect live payments, send customer messages, delete or overwrite production data, or apply migrations to production. These remain Owner-controlled actions.
