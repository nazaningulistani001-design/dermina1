# DERMINA — implementation and design plan

## Product and implementation approach

DERMINA will be implemented as a managed Cloud Web project using the initialized React + TypeScript + Tailwind frontend, Express/tRPC server, Drizzle ORM, and managed MySQL-compatible database. The storefront remains public and usable without an account; Manus OAuth is retained for secure admin authentication, with the existing owner promoted to admin by the starter's user upsert logic. Durable commerce records live in the database. Customer-facing pages use public tRPC procedures, while product, order, inventory, content, and settings mutations use admin-only procedures. The server validates checkout input, snapshots item name/price into order items, calculates delivery fees from persisted zones, and performs stock decrement plus order creation in a transaction to prevent overselling and duplicate submissions.

The first delivery is a complete working foundation rather than a static mockup: public storefront routes, a persistent catalog and category model, cart and guest checkout, order confirmation, admin dashboard, product/category/order/inventory/settings management, database migrations, route manifest, responsive RTL design, metadata, and honest empty states when no catalog data has been entered. No payment gateway, delivery provider, medical claim, certification, or product fact will be invented. Cash on delivery and manual payment status are configurable records, not fake online payment processing.

## Project structure

- `client/src/App.tsx` — public and admin route map.
- `client/src/pages/` — Home, Catalog, Product detail, Cart, Checkout, Order confirmation, Admin, and 404 pages.
- `client/src/components/storefront.tsx` — shared RTL header, footer, logo mark, product cards, empty states, and cart badge.
- `client/src/lib/` — tRPC client, formatting helpers, and cart state.
- `client/src/index.css` — brand tokens, typography, responsive layout, premium editorial composition, and subtle motion.
- `server/routers.ts` — public catalog/checkout procedures and protected admin procedures.
- `server/db.ts` — database access helpers and transaction-safe checkout logic.
- `drizzle/schema.ts` and `drizzle/*.sql` — normalized commerce schema and migrations.
- `public/manus-routes.json` — complete route manifest for the Webdev runtime.
- `app.config.ts` — project logo metadata.
- `TODO.md` — concrete delivery outcomes and acceptance clauses.

## Data model

The schema keeps the starter `users` table and adds `categories`, `products`, `productImages`, `customers`, `deliveryZones`, `orders`, `orderItems`, `payments`, `inventoryMovements`, `storeSettings`, `promotions`, `homepageSections`, and `auditLogs`. Products store SKU, pricing, stock thresholds, optional expiry, active/archive status, verified descriptive fields, and image URLs. Orders store customer contact and delivery details, status, payment status, fees, totals, cancellation reason, notes, timestamps, and a unique order number. Order items preserve product name, SKU, and unit price at purchase time. Indexed foreign keys and uniqueness constraints support reliable filtering and historical accuracy.

## API surface

Public: `catalog.home`, `catalog.list`, `catalog.bySlug`, `catalog.categories`, `catalog.settings`, `orders.create`, and `orders.byNumber`.

Admin: `admin.dashboard`, `admin.products`, `admin.createProduct`, `admin.updateProduct`, `admin.archiveProduct`, `admin.categories`, `admin.createCategory`, `admin.updateCategory`, `admin.deleteCategory`, `admin.orders`, `admin.updateOrder`, `admin.inventory`, `admin.adjustStock`, `admin.deliveryZones`, `admin.updateDeliveryZone`, `admin.settings`, and `admin.updateSettings`.

## Design direction

Three possible movements were considered: `quiet apothecary modernism` (0.06), `editorial botanical utility` (0.07), and `soft clinical commerce` (0.08). The chosen movement is **quiet apothecary modernism**.

- **Design Movement:** quiet apothecary modernism — an editorial, tactile storefront that feels cared for rather than over-produced.
- **Core Principles:** clear information before persuasion; generous whitespace; warm, human utility; every action should feel calm and reversible.
- **Color Philosophy:** deep teal signals steadiness and trust, mint creates a breathable care surface, ivory keeps the store warm and accessible, and restrained gold marks important moments without looking ornamental.
- **Layout Paradigm:** asymmetric editorial bands, offset utility rails, and stacked content blocks rather than a generic centered marketing grid. Product browsing remains efficient but has strong horizontal rhythm.
- **Signature Elements:** a small teal-and-gold DERMINA profile mark; softly rounded “care cards” with thin borders; a vertical teal delivery rail that appears on utility sections.
- **Interaction Philosophy:** clear labels, immediate feedback, no hidden assumptions; empty states explain what is next, and the cart remains visible on mobile.
- **Animation:** 160–220ms opacity/translate transitions, gentle card lift on hover, restrained hero-image breathing and stamp float, scroll reveals where supported, and reduced-motion support.
- **Typography System:** Vazirmatn is the primary UI family for Dari, Estedad strengthens Persian display headlines, and Manrope/Inter are ready for English labels and future localization. Headlines are compact and confident, body text is high-contrast and relaxed.
- **Brand Essence:** an honest everyday-care store for Kabul households that makes responsible selection and convenient ordering feel simple. Personality: grounded, attentive, trustworthy.
- **Brand Voice:** informative, warm, and practical. Example lines: “مراقبت آگاهانه، از انتخاب‌های روشن شروع می‌شود.” and “هر محصول، با اطلاعاتی که برای انتخاب بهتر نیاز دارید.”
- **Wordmark & Logo:** a restrained uppercase DERMINA wordmark paired with a custom circular profile glyph built from two offset care arcs; the Persian name sits beneath in a smaller tracking treatment.
- **Signature Brand Color:** DERMINA Deep Teal `#176B60`.

## Frontend and serving

The Express server serves the Vite-built React app and `/api/trpc`; `/api/health` remains unauthenticated for deployment health. The public route manifest includes `/`, `/catalog`, `/product/:slug`, `/cart`, `/checkout`, `/order/:orderNumber`, `/admin`, and `/404`. The app uses relative URLs so it works in Preview and publication. Metadata, `dir="rtl"`, Persian search normalization, editorial homepage bands, Estedad/Vazirmatn typography, labeled temporary demonstration imagery, lazy images, and no unnecessary account requirement keep the initial experience friendly to mobile and low-bandwidth users.

## Security and operational choices

All admin writes use `adminProcedure`; checkout is server-authoritative and re-reads active product rows inside a transaction. Input schemas are Zod-validated, prices are integer afghanis, order numbers are unique, and audit log entries are created for critical admin changes. Product image fields accept URLs for this first release; the UI explains that an owner-managed storage uploader can be added without exposing secrets. No credentials are committed, and admin access is established through Manus OAuth rather than demo passwords.

## Delivery sequence

1. Replace starter data model, routers, and migrations.
2. Implement storefront shell, routes, cart, checkout, and confirmation.
3. Implement admin dashboard modules and operational settings.
4. Configure diagnostics and resident dev command.
5. Run type checks, tests, migration/build checks, and HTTP route checks.
6. Fix confirmed issues, commit to the canonical `main`, and hand off remaining limitations honestly.
