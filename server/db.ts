import { and, asc, count, desc, eq, gte, gt, inArray, isNull, like, lte, or, sql, sum } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  auditLogs,
  categories,
  couponRedemptions,
  customers,
  deliveryZones,
  homepageSections,
  inventoryMovements,
  orderItems,
  orders,
  passwordSessions,
  payments,
  productImages,
  products,
  recoveryTokens,
  storeSettings,
  InsertUser,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { calculateDiscount, findCoupon, redeemCoupon, type CouponLine } from "./coupons";
import { toPublicOrderView } from "./_core/publicOrder";
import {
  createOrderAccessToken,
  hashOrderAccessToken,
  isOrderAccessTokenFresh,
  matchesOrderAccessToken,
  ORDER_ACCESS_TOKEN_TTL_MS,
  canRestoreStockForCancellation,
  canTransitionOrderStatus,
  isConfiguredOwner,
} from "./_core/security";
import { affectedRows } from "./_core/affectedRows";
import { allocateBatches, releaseAllocations, trimBatchesToStock } from "./batches";

// Netlify closes outbound connections after 60 s of silence, so it sets a lower value.
const IDLE_TIMEOUT_MS = Number(process.env.DB_IDLE_TIMEOUT_MS) || 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);
/** [English key used in the web address, Persian name shown to customers] */
const DEFAULT_CATEGORIES = [
  ["Skin Care", "مراقبت پوست"],
  ["Hair Care", "مراقبت مو"],
  ["Body Care", "مراقبت بدن"],
  ["Personal Hygiene", "بهداشت شخصی"],
  ["Oral Care", "دهان و دندان"],
  ["Makeup", "آرایش"],
  ["Nail Care", "مراقبت ناخن"],
  ["Baby Care", "مراقبت کودک"],
  ["Men's Grooming", "مراقبت آقایان"],
  ["Special Hygiene", "بهداشت ویژه"],
] as const;

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sqlText = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sqlText === "string" && /^\s*(select|show)\b/i.test(sqlText);
}

function createDb(uri: string) {
  const pool = mysql.createPool({ uri, connectionLimit: 10, maxIdle: 5, idleTimeout: IDLE_TIMEOUT_MS });
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }
  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const ownerMatch = isConfiguredOwner(user.openId, ENV.ownerOpenId);
  const existing = (await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.openId, user.openId)).limit(1))[0];
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] === undefined) continue;
    const normalized = user[field] ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  }
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  // Role is never accepted from OAuth/client data. Only the server-side,
  // explicitly configured owner identity can receive the initial admin role.
  if (ownerMatch) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  values.lastSignedIn ??= new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  if (ownerMatch && existing?.role !== "admin") {
    const owner = await getUserByOpenId(user.openId);
    await db.insert(auditLogs).values({ actorUserId: owner?.id, action: "user.owner_bootstrap", entityType: "user", entityId: owner ? String(owner.id) : undefined, details: JSON.stringify({ source: "OWNER_OPEN_ID" }) });
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function ensureDefaults() {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select({ id: categories.id }).from(categories).limit(1);
  if (existing.length === 0) {
    await db.insert(categories).values(DEFAULT_CATEGORIES.map(([key, name], index) => ({
      name,
      slug: slugify(key),
      sortOrder: index,
      isActive: true,
    })));
  }
  const defaultSettings = [
    ["store_name", "DERMINA — درمینا"],
    ["store_slogan", "مراقبت آگاهانه، زیبایی سالم."],
    ["currency", "AFN"],
    ["phone", ""],
    ["whatsapp", ""],
    ["instagram", ""],
    ["payment_methods", "Cash on delivery"],
  ] as const;
  const existingSettings = new Set((await db.select({ settingKey: storeSettings.settingKey }).from(storeSettings)).map(row => row.settingKey));
  const missingSettings = defaultSettings
    .filter(([settingKey]) => !existingSettings.has(settingKey))
    .map(([settingKey, settingValue]) => ({ settingKey, settingValue }));
  if (missingSettings.length) await db.insert(storeSettings).values(missingSettings);
}

export function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/(^-|-$)/g, "");
}

/** Folds Arabic letter variants and Persian/Arabic digits so «كرم ٢٠٠» finds «کرم 200». */
function normalizeSearch(value: string) {
  return value.trim().replaceAll("ي", "ی").replaceAll("ى", "ی").replaceAll("ك", "ک").replaceAll("ة", "ه")
    .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06f0)).replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).toLowerCase();
}
function digitVariants(token: string) {
  const persian = token.replace(/[0-9]/g, d => String.fromCharCode(0x06f0 + Number(d)));
  return persian === token ? [token] : [token, persian];
}
function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, ch => `\\${ch}`);
}

export async function listCategories() {
  const db = await getDb();
  if (!db) return [];
  await ensureDefaults();
  return db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function listProducts(filters: { query?: string; categorySlug?: string; brand?: string; minPrice?: number; maxPrice?: number; inStock?: boolean; sort?: "newest" | "price_asc" | "price_desc" | "popular" }) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(products.status, "active")];
  if (filters.categorySlug) {
    const category = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, filters.categorySlug)).limit(1);
    if (category[0]) conditions.push(eq(products.categoryId, category[0].id));
  }
  if (filters.minPrice !== undefined) conditions.push(gte(sql`COALESCE(${products.salePrice}, ${products.sellingPrice})`, filters.minPrice));
  if (filters.maxPrice !== undefined) conditions.push(lte(sql`COALESCE(${products.salePrice}, ${products.sellingPrice})`, filters.maxPrice));
  if (filters.inStock) conditions.push(gte(products.quantityInStock, 1));
  if (filters.brand) conditions.push(eq(products.brand, filters.brand));
  const tokens = filters.query ? normalizeSearch(filters.query).split(/\s+/).filter(Boolean).slice(0, 6) : [];
  const fold = (column: any) => sql`LOWER(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(${column}, ''), 'ي', 'ی'), 'ك', 'ک'), 'ى', 'ی'), 'ة', 'ه'))`;
  for (const token of tokens) {
    const patterns = digitVariants(token).map(value => `%${escapeLike(value)}%`);
    const columns = [products.name, products.brand, products.sku, products.shortDescription, products.description, products.specifications, categories.name];
    conditions.push(or(...columns.flatMap(column => patterns.map(pattern => sql`${fold(column)} LIKE ${pattern}`)))!);
  }
  const popularity = sql`(SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi JOIN orders o ON o.id = oi.orderId WHERE oi.productId = ${products.id} AND o.orderStatus = 'delivered')`;
  const firstToken = tokens[0] ? `${escapeLike(digitVariants(tokens[0])[0])}%` : null;
  const orderBy = filters.sort === "price_asc"
    ? asc(sql`COALESCE(${products.salePrice}, ${products.sellingPrice})`)
    : filters.sort === "price_desc"
      ? desc(sql`COALESCE(${products.salePrice}, ${products.sellingPrice})`)
      : filters.sort === "popular"
        ? desc(popularity)
        : filters.sort === "newest" || !firstToken
          ? desc(products.createdAt)
          : asc(sql`CASE WHEN ${fold(products.name)} LIKE ${firstToken} THEN 0 WHEN ${fold(products.brand)} LIKE ${firstToken} THEN 1 ELSE 2 END`);
  const rows = await db.select({ product: products, category: categories }).from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...conditions)).orderBy(orderBy);
  return withImages(db, rows);
}

/** Adds each product's photos, which the product cards need. */
async function withImages<T extends { product: { id: number } }>(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, rows: T[]) {
  if (!rows.length) return rows.map(row => ({ ...row, images: [] as Array<{ url: string }> }));
  const found = await db.select({ productId: productImages.productId, url: productImages.url }).from(productImages)
    .where(inArray(productImages.productId, rows.map(row => row.product.id))).orderBy(asc(productImages.sortOrder));
  return rows.map(row => ({ ...row, images: found.filter(image => image.productId === row.product.id) }));
}

export async function getProductBySlug(slug: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select({ product: products, category: categories }).from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.slug, slug), eq(products.status, "active"))).limit(1);
  if (!rows[0]) return null;
  const images = await db.select().from(productImages).where(eq(productImages.productId, rows[0].product.id)).orderBy(asc(productImages.sortOrder));
  const related = rows[0].category?.id
    ? await db.select({ product: products, category: categories }).from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.categoryId, rows[0].category.id), eq(products.status, "active")))
      .orderBy(desc(products.createdAt)).limit(4)
    : [];
  return { ...rows[0], images, related: await withImages(db, related) };
}

export async function getPublicSettings() {
  const db = await getDb();
  if (!db) return {};
  const rows = await db.select().from(storeSettings);
  const publicKeys = new Set(["store_name", "store_slogan", "currency", "phone", "whatsapp", "instagram", "email", "facebook", "payment_methods"]);
  return Object.fromEntries(rows.filter(row => publicKeys.has(row.settingKey)).map(row => [row.settingKey, row.settingValue ?? ""]));
}

export async function getHomeData() {
  const [categoryRows, productRows, settings] = await Promise.all([
    listCategories(),
    listProducts({ sort: "newest" }),
    getPublicSettings(),
  ]);
  return { categories: categoryRows, products: productRows.slice(0, 8), settings };
}

export type CreateOrderInput = {
  checkoutRequestKey: string;
  customer: { name: string; phone: string };
  deliveryArea: string;
  deliveryAddress: string;
  deliveryInstructions?: string;
  deliveryZoneId?: number;
  couponCode?: string;
  paymentMethod: string;
  items: Array<{ productId: number; quantity: number }>;
};

export async function createOrder(input: CreateOrderInput) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  if (input.items.length === 0) throw new Error("سبد خرید خالی است.");
  const run = () => db.transaction(async tx => {
    const existing = (await tx.select({ order: orders }).from(orders).where(eq(orders.checkoutRequestKey, input.checkoutRequestKey)).limit(1))[0];
    if (existing) {
      const accessToken = createOrderAccessToken(existing.order.orderNumber, input.checkoutRequestKey);
      return { orderNumber: existing.order.orderNumber, total: existing.order.total, deliveryFee: existing.order.deliveryFee, accessToken };
    }
    const orderNumber = `DRM-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 90 + 10)}`;
    const accessToken = createOrderAccessToken(orderNumber, input.checkoutRequestKey);
    let customer = (await tx.select().from(customers).where(eq(customers.phone, input.customer.phone)).limit(1))[0];
    if (customer) {
      await tx.update(customers).set({ name: input.customer.name }).where(eq(customers.id, customer.id));
    } else {
      const created = await tx.insert(customers).values(input.customer).$returningId();
      customer = { id: created[0].id, ...input.customer, createdAt: new Date(), updatedAt: new Date() };
    }
    if (!input.deliveryZoneId) throw new Error("محدوده تحویل معتبر انتخاب نشده است.");
    const zone = (await tx.select().from(deliveryZones).where(and(eq(deliveryZones.id, input.deliveryZoneId), eq(deliveryZones.isActive, true))).limit(1))[0];
    if (!zone) throw new Error("محدوده تحویل انتخاب‌شده فعال یا معتبر نیست.");
    const paymentSetting = (await tx.select({ settingValue: storeSettings.settingValue }).from(storeSettings).where(eq(storeSettings.settingKey, "payment_methods")).limit(1))[0]?.settingValue;
    const allowedPaymentMethods = (paymentSetting || "Cash on delivery").split(",").map(value => value.trim()).filter(Boolean);
    if (!allowedPaymentMethods.includes(input.paymentMethod.trim())) throw new Error("روش پرداخت انتخاب‌شده فعال نیست.");
    const productRows = [] as Array<{ product: typeof products.$inferSelect; quantity: number; unitPrice: number }>;
    for (const item of input.items) {
      const row = (await tx.select().from(products).where(and(eq(products.id, item.productId), eq(products.status, "active"))).limit(1))[0];
      if (!row) throw new Error("یکی از محصولات دیگر در دسترس نیست.");
      if (item.quantity < 1 || row.quantityInStock < item.quantity) throw new Error(`موجودی «${row.name}» کافی نیست.`);
      const unitPrice = row.salePrice ?? row.sellingPrice;
      productRows.push({ product: row, quantity: item.quantity, unitPrice });
    }
    const subtotal = productRows.reduce((sumValue, item) => sumValue + item.quantity * item.unitPrice, 0);
    if (subtotal < zone.minimumOrder) throw new Error(`حداقل مبلغ سفارش برای این محدوده ${zone.minimumOrder} افغانی است.`);
    const deliveryFee = zone.fee;
    let discount = 0; let appliedCoupon: { couponId: number; code: string } | undefined;
    if (input.couponCode?.trim()) {
      const lines: CouponLine[] = productRows.map(item => ({ productId: item.product.id, categoryId: item.product.categoryId ?? null, lineTotal: item.quantity * item.unitPrice }));
      const redeemed = await redeemCoupon(tx, { code: input.couponCode, lines, subtotal, customerId: customer.id });
      discount = redeemed.discount; appliedCoupon = redeemed;
    }
    const [createdOrder] = await tx.insert(orders).values({
      orderNumber,
      checkoutRequestKey: input.checkoutRequestKey,
      accessTokenHash: hashOrderAccessToken(accessToken),
      accessTokenExpiresAt: new Date(Date.now() + ORDER_ACCESS_TOKEN_TTL_MS),
      customerId: customer.id,
      deliveryZoneId: zone.id,
      deliveryArea: input.deliveryArea,
      deliveryAddress: input.deliveryAddress,
      deliveryInstructions: input.deliveryInstructions,
      paymentMethod: input.paymentMethod,
      subtotal,
      deliveryFee,
      couponCode: appliedCoupon?.code ?? null,
      discountAmount: discount,
      total: subtotal - discount + deliveryFee,
    }).$returningId();
    if (appliedCoupon) await tx.insert(couponRedemptions).values({ couponId: appliedCoupon.couponId, orderId: createdOrder.id, customerId: customer.id, discountAmount: discount });
    for (const item of productRows) {
      const updateResult = await tx.update(products).set({ quantityInStock: sql`${products.quantityInStock} - ${item.quantity}` }).where(and(eq(products.id, item.product.id), gte(products.quantityInStock, item.quantity), eq(products.status, "active")));
      if (affectedRows(updateResult) === 0) throw new Error(`موجودی «${item.product.name}» تغییر کرده است. دوباره تلاش کنید.`);
      const [createdItem] = await tx.insert(orderItems).values({
        orderId: createdOrder.id,
        productId: item.product.id,
        productName: item.product.name,
        sku: item.product.sku,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.quantity * item.unitPrice,
      }).$returningId();
      await allocateBatches(tx, { productId: item.product.id, productName: item.product.name, orderItemId: createdItem.id, quantity: item.quantity });
      await tx.insert(inventoryMovements).values({ productId: item.product.id, quantityChange: -item.quantity, reason: "Order placed", reference: orderNumber });
    }
    await tx.insert(payments).values({ orderId: createdOrder.id, method: input.paymentMethod, status: "unpaid", amount: 0 });
    return { orderNumber, total: subtotal - discount + deliveryFee, deliveryFee, accessToken, isNew: true as const };
  });
  try {
    return await run();
  } catch (error) {
    // Two concurrent requests can both observe no existing key. The unique
    // constraint makes one transaction win; replay the winner for the loser.
    // Drizzle wraps driver errors, so the MySQL code is on `cause`. A deadlock
    // here is the same race: the winner has committed, so replay it.
    const wrapped = error as { code?: string; cause?: { code?: string } } | null;
    const code = wrapped?.cause?.code ?? wrapped?.code;
    if (code !== "ER_DUP_ENTRY" && code !== "ER_LOCK_DEADLOCK") throw error;
    const existing = (await db.select({ order: orders }).from(orders).where(eq(orders.checkoutRequestKey, input.checkoutRequestKey)).limit(1))[0];
    if (!existing) throw error;
    const accessToken = createOrderAccessToken(existing.order.orderNumber, input.checkoutRequestKey);
    return { orderNumber: existing.order.orderNumber, total: existing.order.total, deliveryFee: existing.order.deliveryFee, accessToken };
  }
}

export async function getOrderByAccessToken(orderNumber: string, accessToken: string) {
  const db = await getDb();
  if (!db) return null;
  const order = (await db.select({ order: orders, zone: deliveryZones }).from(orders)
    .leftJoin(deliveryZones, eq(orders.deliveryZoneId, deliveryZones.id))
    .where(eq(orders.orderNumber, orderNumber)).limit(1))[0];
  if (!order) return null;
  if (!matchesOrderAccessToken(accessToken, order.order.accessTokenHash) || !isOrderAccessTokenFresh(order.order.accessTokenExpiresAt)) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.order.id));
  return toPublicOrderView(
    order.order,
    items.map(item => ({ productName: item.productName, quantity: item.quantity, unitPrice: item.unitPrice, lineTotal: item.lineTotal })),
    order.zone ? { name: order.zone.name, estimatedNote: order.zone.estimatedNote } : null,
  );
}

export async function listDeliveryZones() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(deliveryZones).where(eq(deliveryZones.isActive, true)).orderBy(asc(deliveryZones.name));
}

export async function adminDashboard() {
  const db = await getDb();
  if (!db) return { orders: 0, pending: 0, completed: 0, cancelled: 0, sales: 0, products: 0, lowStock: 0, recent: [] };
  const [orderCount, pending, completed, cancelled, sales, productCount, lowStock, recent] = await Promise.all([
    db.select({ value: count() }).from(orders),
    db.select({ value: count() }).from(orders).where(eq(orders.status, "pending")),
    db.select({ value: count() }).from(orders).where(eq(orders.status, "delivered")),
    db.select({ value: count() }).from(orders).where(eq(orders.status, "cancelled")),
    db.select({ value: sum(orders.total) }).from(orders).where(eq(orders.status, "delivered")),
    db.select({ value: count() }).from(products).where(eq(products.status, "active")),
    db.select({ value: count() }).from(products).where(and(eq(products.status, "active"), sql`${products.quantityInStock} <= ${products.minimumStockLevel}`)),
    db.select().from(orders).orderBy(desc(orders.createdAt)).limit(6),
  ]);
  return { orders: Number(orderCount[0]?.value ?? 0), pending: Number(pending[0]?.value ?? 0), completed: Number(completed[0]?.value ?? 0), cancelled: Number(cancelled[0]?.value ?? 0), sales: Number(sales[0]?.value ?? 0), products: Number(productCount[0]?.value ?? 0), lowStock: Number(lowStock[0]?.value ?? 0), recent };
}

export async function adminListProducts() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({ product: products, category: categories }).from(products).leftJoin(categories, eq(products.categoryId, categories.id)).orderBy(desc(products.updatedAt));
  const images = await db.select({ productId: productImages.productId, url: productImages.url }).from(productImages).orderBy(asc(productImages.sortOrder));
  return rows.map(row => ({ ...row, imageUrl: images.find(image => image.productId === row.product.id)?.url ?? null }));
}

export async function adminListOrders() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ order: orders, customer: customers }).from(orders).leftJoin(customers, eq(orders.customerId, customers.id)).orderBy(desc(orders.createdAt));
}

export async function adminOrderDetail(id: number) {
  const db = await getDb();
  if (!db) return null;
  const row = (await db.select({ order: orders, customer: customers, zone: deliveryZones })
    .from(orders)
    .leftJoin(customers, eq(orders.customerId, customers.id))
    .leftJoin(deliveryZones, eq(orders.deliveryZoneId, deliveryZones.id))
    .where(eq(orders.id, id)).limit(1))[0];
  if (!row) return null;
  const [items, payment] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(payments).where(eq(payments.orderId, id)).limit(1),
  ]);
  return { ...row, items, payment: payment[0] ?? null };
}

export async function adminListInventory() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ product: products, category: categories }).from(products).leftJoin(categories, eq(products.categoryId, categories.id)).orderBy(asc(products.quantityInStock), asc(products.name));
}

export async function adminInventoryMovements(productId?: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ movement: inventoryMovements, product: products, user: users })
    .from(inventoryMovements)
    .leftJoin(products, eq(inventoryMovements.productId, products.id))
    .leftJoin(users, eq(inventoryMovements.createdByUserId, users.id))
    .where(productId ? eq(inventoryMovements.productId, productId) : undefined)
    .orderBy(desc(inventoryMovements.createdAt))
    .limit(200);
}

export async function createProduct(input: typeof products.$inferInsert, imageUrls: string[] = [], actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const created = await db.transaction(async tx => {
    const [row] = await tx.insert(products).values({ ...input, slug: input.slug || slugify(input.name) }).$returningId();
    if (imageUrls.length) await tx.insert(productImages).values(imageUrls.map((url, index) => ({ productId: row.id, url, sortOrder: index, altText: input.name })));
    if (input.quantityInStock && input.quantityInStock > 0) {
      await tx.insert(inventoryMovements).values({ productId: row.id, quantityChange: input.quantityInStock, reason: "Initial stock", reference: "product.create", createdByUserId: actorUserId });
    }
    await tx.insert(auditLogs).values({ actorUserId, action: "product.create", entityType: "product", entityId: String(row.id), details: JSON.stringify({ name: input.name, sku: input.sku, status: input.status }) });
    return row;
  });
  return created;
}

export async function updateProduct(id: number, input: Partial<typeof products.$inferInsert>, imageUrls?: string[], actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    const current = (await tx.select({ quantityInStock: products.quantityInStock }).from(products).where(eq(products.id, id)).limit(1))[0];
    if (!current) throw new Error("محصول پیدا نشد.");
    if (input.quantityInStock !== undefined && input.quantityInStock < 0) throw new Error("موجودی نمی‌تواند منفی باشد.");
    const updateWhere = input.quantityInStock !== undefined
      ? and(eq(products.id, id), eq(products.quantityInStock, current.quantityInStock))
      : eq(products.id, id);
    const updateResult = await tx.update(products).set(input).where(updateWhere);
    if (input.quantityInStock !== undefined && input.quantityInStock !== current.quantityInStock && affectedRows(updateResult) !== 1) {
      throw new Error("موجودی محصول هم‌زمان تغییر کرده است. دوباره تلاش کنید.");
    }
    if (input.quantityInStock !== undefined && input.quantityInStock !== current.quantityInStock) {
      await tx.insert(inventoryMovements).values({ productId: id, quantityChange: input.quantityInStock - current.quantityInStock, reason: "Product update stock correction", reference: "product.update", createdByUserId: actorUserId });
      await trimBatchesToStock(tx, id);
    }
    if (imageUrls) {
      await tx.delete(productImages).where(eq(productImages.productId, id));
      if (imageUrls.length) await tx.insert(productImages).values(imageUrls.map((url, index) => ({ productId: id, url, sortOrder: index, altText: input.name ?? "Product" })));
    }
    await tx.insert(auditLogs).values({ actorUserId, action: input.status === "archived" ? "product.archive" : "product.update", entityType: "product", entityId: String(id), details: JSON.stringify(input) });
  });
}

export async function adjustInventory(productId: number, quantityChange: number, reason: string, userId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    const result = await tx.update(products).set({ quantityInStock: sql`${products.quantityInStock} + ${quantityChange}` }).where(and(eq(products.id, productId), sql`${products.quantityInStock} + ${quantityChange} >= 0`));
    if (affectedRows(result) !== 1) throw new Error("موجودی نمی‌تواند منفی شود و محصول باید وجود داشته باشد.");
    await tx.insert(inventoryMovements).values({ productId, quantityChange, reason, createdByUserId: userId });
    if (quantityChange < 0) await trimBatchesToStock(tx, productId);
  });
}

export async function updateOrder(id: number, input: Partial<typeof orders.$inferInsert>, actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    const current = (await tx.select().from(orders).where(eq(orders.id, id)).limit(1))[0];
    if (!current) throw new Error("سفارش پیدا نشد.");
    const nextStatus = input.status ?? current.status;
    if (!canTransitionOrderStatus(current.status, nextStatus)) throw new Error("این تغییر وضعیت سفارش مجاز نیست.");
    const updateResult = await tx.update(orders).set(input).where(and(eq(orders.id, id), eq(orders.status, current.status)));
    if (affectedRows(updateResult) !== 1) throw new Error("سفارش هم‌زمان تغییر کرده است. دوباره تلاش کنید.");
    if (canRestoreStockForCancellation(current.status, nextStatus)) {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
      for (const item of items) {
        await tx.update(products).set({ quantityInStock: sql`${products.quantityInStock} + ${item.quantity}` }).where(eq(products.id, item.productId));
        await tx.insert(inventoryMovements).values({ productId: item.productId, quantityChange: item.quantity, reason: "Order cancelled — stock restored", reference: current.orderNumber, createdByUserId: actorUserId });
        await releaseAllocations(tx, item.id);
      }
    }
    await tx.insert(auditLogs).values({ actorUserId, action: nextStatus === "cancelled" && current.status !== "cancelled" ? "order.cancel" : "order.update", entityType: "order", entityId: String(id), details: JSON.stringify(input) });
  });
}

export async function getAdminSettings() {
  const db = await getDb();
  if (!db) return { settings: {}, zones: [] };
  const [settings, zones] = await Promise.all([db.select().from(storeSettings), db.select().from(deliveryZones).orderBy(asc(deliveryZones.name))]);
  return { settings: Object.fromEntries(settings.map(row => [row.settingKey, row.settingValue ?? ""])), zones };
}

export async function updateSettings(values: Record<string, string>, actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    for (const [settingKey, settingValue] of Object.entries(values)) {
      await tx.insert(storeSettings).values({ settingKey, settingValue }).onDuplicateKeyUpdate({ set: { settingValue } });
    }
    await tx.insert(auditLogs).values({ actorUserId, action: "settings.update", entityType: "store_settings", details: JSON.stringify(values) });
  });
}

export async function upsertDeliveryZone(input: { id?: number; name: string; fee: number; estimatedNote?: string; minimumOrder?: number; isActive?: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  if (input.id) {
    await db.update(deliveryZones).set({ name: input.name, fee: input.fee, estimatedNote: input.estimatedNote, minimumOrder: input.minimumOrder ?? 0, isActive: input.isActive ?? true }).where(eq(deliveryZones.id, input.id));
    return input.id;
  }
  const [created] = await db.insert(deliveryZones).values({ name: input.name, fee: input.fee, estimatedNote: input.estimatedNote, minimumOrder: input.minimumOrder ?? 0, isActive: input.isActive ?? true }).$returningId();
  return created.id;
}

export async function getUserByUsername(username: string) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(users).where(eq(users.username, username)).limit(1))[0];
}

export async function updatePasswordUser(id: number, values: Partial<typeof users.$inferInsert>) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set(values).where(eq(users.id, id));
}

export async function createPasswordSession(userId: number, tokenHash: string, expiresAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(passwordSessions).values({ userId, tokenHash, expiresAt });
}

export async function getPasswordSession(tokenHash: string) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select({ session: passwordSessions, user: users }).from(passwordSessions).innerJoin(users, eq(passwordSessions.userId, users.id)).where(eq(passwordSessions.tokenHash, tokenHash)).limit(1))[0];
}

export async function revokePasswordSession(tokenHash: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(passwordSessions).set({ revokedAt: new Date() }).where(eq(passwordSessions.tokenHash, tokenHash));
}

export async function revokePasswordSessionsForUser(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(passwordSessions).set({ revokedAt: new Date() }).where(and(eq(passwordSessions.userId, userId), isNull(passwordSessions.revokedAt)));
}

export async function createRecoveryToken(userId: number, tokenHash: string, expiresAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(recoveryTokens).values({ userId, tokenHash, expiresAt });
}

export async function getRecoveryToken(tokenHash: string) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select({ token: recoveryTokens, user: users }).from(recoveryTokens).innerJoin(users, eq(recoveryTokens.userId, users.id)).where(eq(recoveryTokens.tokenHash, tokenHash)).limit(1))[0];
}

export async function consumeRecoveryToken(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(recoveryTokens).set({ usedAt: new Date() }).where(eq(recoveryTokens.id, id));
}

/** Atomically consumes a live recovery token before changing the password. */
export async function completePasswordRecovery(tokenHash: string, passwordHash: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db.transaction(async tx => {
    const now = new Date();
    const token = (await tx.select().from(recoveryTokens).where(and(eq(recoveryTokens.tokenHash, tokenHash), isNull(recoveryTokens.usedAt), gt(recoveryTokens.expiresAt, now))).limit(1))[0];
    if (!token) return false;
    const result = await tx.update(recoveryTokens).set({ usedAt: now }).where(and(eq(recoveryTokens.id, token.id), isNull(recoveryTokens.usedAt)));
    if (affectedRows(result) !== 1) return false;
    await tx.update(users).set({ passwordHash, passwordFailedAttempts: 0, passwordLockedUntil: null }).where(eq(users.id, token.userId));
    await tx.update(passwordSessions).set({ revokedAt: now }).where(and(eq(passwordSessions.userId, token.userId), isNull(passwordSessions.revokedAt)));
    return true;
  });
}

/** Brands of active products, for the shop filter. */
export async function listBrands() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.selectDistinct({ brand: products.brand }).from(products).where(eq(products.status, "active")).orderBy(asc(products.brand));
  return rows.map(row => row.brand).filter((brand): brand is string => Boolean(brand));
}

/** Active products by id, for the wishlist (the ids live in the visitor's browser). */
export async function listProductsByIds(ids: number[]) {
  const db = await getDb();
  if (!db || !ids.length) return [];
  const rows = await db.select({ product: products, category: categories }).from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.status, "active"), inArray(products.id, ids.slice(0, 60))));
  return withImages(db, rows);
}

const lastDigits = (value: string) => value.replace(/\D/g, "").slice(-9);

/** Order tracking: the order number alone is not enough, the buyer's phone must match too. */
export async function trackOrder(orderNumber: string, phone: string) {
  const db = await getDb();
  if (!db) return null;
  const row = (await db.select({ order: orders, zone: deliveryZones, customerPhone: customers.phone }).from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .leftJoin(deliveryZones, eq(orders.deliveryZoneId, deliveryZones.id))
    .where(eq(orders.orderNumber, orderNumber)).limit(1))[0];
  const wanted = lastDigits(phone);
  if (!row || wanted.length < 7 || lastDigits(row.customerPhone) !== wanted) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, row.order.id));
  return toPublicOrderView(
    row.order,
    items.map(item => ({ productName: item.productName, quantity: item.quantity, unitPrice: item.unitPrice, lineTotal: item.lineTotal })),
    row.zone ? { name: row.zone.name, estimatedNote: row.zone.estimatedNote } : null,
  );
}

/**
 * Best sellers, counted on the server from delivered orders only (cancelled, pending and unfinished orders never count)
 * and only for real products. Until at least 4 real products have sales, a clearly labelled sample selection is returned.
 */
export async function getBestSellers() {
  const db = await getDb();
  if (!db) return { mode: "sample" as const, items: [] };
  const sold = await db.select({ productId: orderItems.productId, units: sum(orderItems.quantity).mapWith(Number) }).from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id)).innerJoin(products, eq(orderItems.productId, products.id))
    .where(and(eq(orders.status, "delivered"), eq(products.status, "active"), eq(products.isDemo, false)))
    .groupBy(orderItems.productId).orderBy(desc(sum(orderItems.quantity))).limit(10);
  const base = () => db.select({ product: products, category: categories }).from(products).leftJoin(categories, eq(products.categoryId, categories.id));
  if (sold.length >= 4) {
    const rows = await base().where(and(eq(products.status, "active"), inArray(products.id, sold.map(row => row.productId))));
    const order = new Map(sold.map((row, index) => [row.productId, index]));
    rows.sort((a, b) => (order.get(a.product.id) ?? 0) - (order.get(b.product.id) ?? 0));
    return { mode: "real" as const, items: await withImages(db, rows) };
  }
  const rows = await base().where(and(eq(products.status, "active"), gte(products.quantityInStock, 1))).orderBy(asc(products.id)).limit(10);
  return { mode: "sample" as const, items: await withImages(db, rows) };
}


/** First `perCategory` active, in-stock products of every category, for the home page strips. */
export async function getCategoryShowcase(perCategory = 3) {
  const db = await getDb();
  if (!db) return [];
  const cats = await db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder), asc(categories.id));
  return Promise.all(cats.map(async category => {
    const rows = await db.select({ product: products, category: categories }).from(products).leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.status, "active"), eq(products.categoryId, category.id), gte(products.quantityInStock, 1))).orderBy(asc(products.id)).limit(perCategory);
    return { category, items: await withImages(db, rows) };
  }));
}

/** One calculation for the cart, the delivery estimator and the order itself. */
export async function quoteOrder(input: { items: Array<{ productId: number; quantity: number }>; deliveryZoneId?: number; couponCode?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = input.items.length ? await db.select().from(products).where(and(inArray(products.id, input.items.map(item => item.productId)), eq(products.status, "active"))) : [];
  const byId = new Map(rows.map(row => [row.id, row]));
  const lines: CouponLine[] = [];
  let subtotal = 0;
  for (const item of input.items) {
    const row = byId.get(item.productId);
    if (!row) continue;
    const lineTotal = item.quantity * (row.salePrice ?? row.sellingPrice);
    subtotal += lineTotal;
    lines.push({ productId: row.id, categoryId: row.categoryId ?? null, lineTotal });
  }
  const zone = input.deliveryZoneId ? (await db.select().from(deliveryZones).where(and(eq(deliveryZones.id, input.deliveryZoneId), eq(deliveryZones.isActive, true))).limit(1))[0] : undefined;
  let discount = 0; let couponMessage: string | undefined; let couponOk: boolean | undefined;
  if (input.couponCode?.trim()) {
    const coupon = await findCoupon(db, input.couponCode);
    const result = coupon ? calculateDiscount(coupon, lines, subtotal) : ({ ok: false, reason: "کد تخفیف معتبر نیست." } as const);
    couponOk = result.ok;
    if (result.ok) discount = result.discount; else couponMessage = result.reason;
  }
  const deliveryFee = zone?.fee ?? 0;
  return { subtotal, discount, deliveryFee, total: subtotal - discount + deliveryFee, couponOk, couponMessage, zone: zone ? { id: zone.id, name: zone.name, estimatedNote: zone.estimatedNote, minimumOrder: zone.minimumOrder } : null, minimumOk: zone ? subtotal >= zone.minimumOrder : null };
}
