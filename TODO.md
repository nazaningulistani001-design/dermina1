# DERMINA delivery outcomes

## Public storefront and RTL experience
- [ ] The homepage is Persian/Dari-first, RTL by default, responsive and mobile-first, and includes brand header, DERMINA logo mark, search, navigation, category access, featured/new/popular/recommended content areas, delivery/service/trust information, social/contact links, and a footer; empty catalog states must be honest when no products have been added.
- [ ] The product catalog is a real listing with search, category filtering, price filtering, availability filtering, sorting, efficient loading, responsive cards, and product cards that show image, name, price/sale price, availability, category, and add-to-cart.
- [ ] Product details support multiple images, brand, price/discount, stock availability, description, specifications, verified usage instructions, ingredients/warnings/expiry fields when available, quantity selection, add-to-cart, and related products; the system must not invent medical claims, ingredients, certifications, authenticity claims, or specifications.
- [ ] The initial editable categories are Skin Care, Hair Care, Body Care, Personal Hygiene, Oral Care, Makeup, Nail Care, Baby Care, Men's Grooming, and Special Hygiene.
- [x] The visual system uses #176B60, #E7F1ED, #F7F5F0, #253832, #C6A783 and accessible type hierarchy, subtle motion, readable cards, and a low-clutter premium-but-practical layout. The homepage includes editorial composition, responsive/lazy imagery, reduced-motion handling, and clearly labeled temporary demonstration images that do not represent real inventory.

## Cart, checkout, and order confirmation
- [ ] Customers can add, remove, and update cart quantities; the server validates stock and prevents quantities greater than available inventory.
- [ ] Checkout works without a customer account and collects customer name, phone number, delivery area, full delivery address, optional delivery instructions, order items, quantity, product price, delivery fee, total amount, and configurable payment method.
- [ ] Delivery fees are shown before submission and are read from configurable delivery zones; no unconfirmed provider or time promise is fabricated.
- [ ] Submitting checkout creates a unique order number, persists the order and snapshot item prices/names, records the payment state, and shows a confirmation summary and store contact path.

## Admin operations
- [ ] Secure admin routes use the existing Manus OAuth session and admin role checks; no insecure demo credentials are hardcoded.
- [ ] The dashboard shows total/pending/completed/cancelled orders, total sales, product count, low-stock products, recent orders, and a sales summary.
- [ ] Admin can create, edit, archive, activate/deactivate, price, describe, categorize, and image products, including product ID, SKU, cost price, selling price, stock, minimum stock, status, expiry, and timestamps.
- [ ] Admin can create, edit, delete/archive, and reorder categories.
- [ ] Admin can search/filter orders, open details, update order and payment status, record delivery fees and notes, see customer/items/totals, record cancellation reasons, and preserve order history.
- [ ] Admin can adjust stock, inspect movement history, see low-stock and expiry monitoring, and the stock workflow is transaction-safe.
- [ ] Admin can configure store identity/contact/social links, delivery zones and pricing, payment options, currency, policies, and homepage/content settings.

## Security, SEO, and operations
- [ ] Server-side validation, protected admin procedures, secure session handling, SQL-safe Drizzle queries, duplicate-submission protection, environment-based secrets, and audit logs protect customer/admin data.
- [ ] Metadata, Open Graph fields, product/category SEO hooks, route manifest, sitemap/robots support, structured data opportunities, optimized images, lazy loading, mobile performance, and Persian search normalization are present or documented where platform-owned.
- [ ] Database schema/migrations, environment documentation, deployment configuration, admin setup, backup guidance, error logging, and production readiness notes are delivered.
- [ ] Type checks, application tests/build, migration checks, and HTTP health/route checks are run; confirmed errors are fixed and remaining limitations are listed.

## Evidence update — 2026-12-03 pre-production hardening

- Implemented in source: expiring bearer order-access tokens with hashed storage and minimum public fields; per-IP throttling for checkout and public lookup; checkout idempotency key with unique additive migration; atomic nonnegative manual inventory adjustment; transactional one-time cancellation stock restoration; server-controlled owner bootstrap with audit record; baseline response headers; runtime robots/sitemap endpoints.
- Verified: `pnpm check` passed; baseline unit/platform suite passed; additive migration generated and inspected; no shared-database migration, production order, customer record, payment, publication, DNS change, or customer message was performed.
- Still open: apply migration through owner-approved process; verify configured `OWNER_OPEN_ID` and admin access; complete admin UI workflows, isolated commerce integration/concurrency tests, build/HTTP rerun after final changes, browser accessibility/RTL validation, observability, backup rehearsal, and dependency advisory review.
