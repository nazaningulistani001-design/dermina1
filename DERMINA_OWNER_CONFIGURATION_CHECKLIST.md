# DERMINA owner configuration checklist

Complete these items in the managed configuration and admin environment before launch. Keep secrets server-side and never enter them into product descriptions, logs, screenshots, or client bundles.

## Identity and access

- [ ] Set the exact stable Manus OAuth identity in server-scoped `OWNER_OPEN_ID`.
- [ ] Re-authenticate after configuration and verify the owner receives `admin` from the server-side role check.
- [ ] Verify an ordinary OAuth user receives a 403 from admin procedures.
- [ ] Review the audit log for the owner bootstrap record.
- [ ] Decide who else may be an administrator and use a controlled, auditable server-side process; never accept a role from browser input.

## Store identity and policies

- [ ] Set the real store name, Dari/Persian and English labels if used, phone, WhatsApp, Instagram, support hours, and service area.
- [ ] Add owner-approved privacy, returns/refunds, cancellation, damaged/incorrect item, payment, and support policies.
- [ ] Set the canonical production domain and verify title, description, Open Graph, canonical, robots, and sitemap behavior.

## Catalog and inventory

- [ ] Enter only real products, SKU, category, prices in AFN, stock, minimum stock, expiry, images, usage information, ingredients, warnings, and descriptions.
- [ ] Verify every medical, authenticity, certification, ingredient, and availability statement before publishing it.
- [ ] Distinguish every temporary demonstration image from real inventory; replace or remove demonstrations before launch.
- [ ] Configure category order and active/archive state.
- [ ] Review low-stock and expiry workflows.

## Delivery and payment

- [ ] Create real Kabul delivery zones, fees, and owner-approved expectation notes.
- [ ] Enable only payment methods the business actually supports. Cash/manual payment is configuration, not a fake gateway.
- [ ] Confirm payment status changes are made by authorized staff and are auditable.

## Operational verification

- [ ] Apply and verify migration `0003_needy_ben_grimm.sql` through the approved process.
- [ ] Run a disposable-data checkout/idempotency/concurrency/cancellation test; do not use real customers or real payment.
- [ ] Configure database backups, restore rehearsal, error monitoring, alerts, and log redaction.
- [ ] Review the deployment guide and rollback steps.
- [ ] Obtain explicit owner approval before publication and DNS changes.
