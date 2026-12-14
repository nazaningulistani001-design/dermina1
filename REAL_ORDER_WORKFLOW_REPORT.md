# DERMINA — Real Order Workflow Report

## Source-verified workflow controls

The checkout path validates input with Zod, re-reads active product prices and stock inside a database transaction, calculates the total server-side, snapshots item data, creates the order/payment/inventory records, and conditionally decrements stock. The checkout request key has a unique database constraint and concurrent duplicate-key replay handling. Public order confirmation requires an expiring access token, hashes the stored token, minimizes the public projection, and throttles lookups. Manual stock changes use a nonnegative atomic predicate. Eligible cancellations restore stock transactionally with guarded one-time compensation and audit movements.

## Actual verification status

| Workflow step | Result | Detail |
|---|---|---|
| Storefront route and RTL render | PASS | Local browser smoke test passed. |
| Server price/stock authority | PASS | Source inspection and focused security tests support the control. |
| Checkout idempotency rule | PASS | Focused rule coverage and source path are present; live DB race not run. |
| Public order privacy rule | PASS | Focused projection/token tests passed; live order not created. |
| Owner viewing a real order | BLOCKED | Requires Owner OAuth and isolated staging data. |
| Order status update | NOT VERIFIED | No staging order fixture was created. |
| Cancellation stock restoration | NOT VERIFIED end-to-end | Rule is source-tested; real transactional restore requires isolated DB. |
| Concurrent checkout/inventory race | BLOCKED | No disposable staging database was configured. |
| Customer notification/payment | NOT PERFORMED | Prohibited by release controls. |

The existing automated suite completed with 15 passing tests across three files. It does not replace an isolated MySQL integration run. No fake product, customer, order, payment, or financial record was inserted.

## Required next test run

After a disposable staging database is configured, seed only clearly marked test fixtures, run two concurrent checkout requests with one request key, run competing inventory decrements, verify one order and one stock deduction, perform an eligible cancellation, verify one restoration movement, replay the cancellation, and confirm no second restoration. Remove the fixtures only inside that staging database after retaining test evidence. Do not run these tests against shared or production data.
