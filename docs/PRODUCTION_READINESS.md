# DERMINA production readiness

**Verdict: NOT READY for public publication**

## Conditional passes

- React, TypeScript, Express, tRPC, Drizzle, MySQL, and Manus OAuth architecture preserved.
- Checkout pricing and stock are server-authoritative inside a transaction.
- Checkout replay protection is implemented in code and migration `0003_needy_ben_grimm.sql` is generated but unapplied.
- Public order access is token-gated, expiry-checked, data-minimized, and throttled in code.
- Manual stock changes reject negative resulting inventory.
- Cancellation stock restoration is transactional and guarded against repeat restoration.
- SQL access remains Drizzle-based with Zod boundary validation.
- Baseline security headers and runtime SEO endpoints exist.
- `pnpm check` and unit tests passed.

## Blockers before publication

1. Review and apply the additive migration through an owner-approved change window. Confirm the live schema and migration journal afterward.
2. Configure and verify `OWNER_OPEN_ID` in the correct server runtime scope. Do not paste it into client code or logs. Re-authenticate and verify an authenticated `admin.dashboard` request.
3. Add or verify production error monitoring, structured server logs, alerting, and retention policy without recording tokens, addresses, phone numbers, or secrets.
4. Complete the admin UI for product edit/archive/images/categories, order detail and cancellation reason, payment notes/status, inventory movement history/expiry monitoring, content, and settings.
5. Complete isolated integration tests against a disposable database or safe test schema for duplicate checkout, concurrent stock, token privacy, cancellation replay, role authorization, and migration application.
6. Complete keyboard, screen-reader, contrast, and mobile/tablet/desktop browser validation.
7. Configure the real canonical domain, owner-approved policy content, real products/prices/zones/contact details, and any permitted payment method. Do not use demonstration imagery as inventory.
8. Review `pnpm audit` advisories and either remediate or record an owner-approved exception with affected paths and compensating controls.

## Explicitly not performed

No public publication, DNS change, real payment processing, financial transaction, customer message, destructive production SQL, or fabricated business data was performed.
