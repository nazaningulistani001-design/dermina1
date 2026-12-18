import {
  boolean,
  date,
  decimal,
  index,
  int,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  username: varchar("username", { length: 120 }),
  passwordHash: varchar("passwordHash", { length: 300 }),
  passwordFailedAttempts: int("passwordFailedAttempts").default(0).notNull(),
  passwordLockedUntil: timestamp("passwordLockedUntil"),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
}, table => ({ usernameIdx: uniqueIndex("users_username_idx").on(table.username) }));

export const passwordSessions = mysqlTable("password_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ tokenIdx: uniqueIndex("password_sessions_token_idx").on(table.tokenHash), userIdx: index("password_sessions_user_idx").on(table.userId) }));

export const recoveryTokens = mysqlTable("recovery_tokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ tokenIdx: uniqueIndex("recovery_tokens_token_idx").on(table.tokenHash), userIdx: index("recovery_tokens_user_idx").on(table.userId) }));

export const categories = mysqlTable("categories", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 140 }).notNull(),
  description: text("description"),
  sortOrder: int("sortOrder").default(0).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ slugIdx: uniqueIndex("categories_slug_idx").on(table.slug) }));

export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  categoryId: int("categoryId").references(() => categories.id),
  name: varchar("name", { length: 220 }).notNull(),
  slug: varchar("slug", { length: 240 }).notNull(),
  brand: varchar("brand", { length: 160 }),
  sku: varchar("sku", { length: 80 }).notNull(),
  costPrice: int("costPrice").default(0).notNull(),
  sellingPrice: int("sellingPrice").notNull(),
  salePrice: int("salePrice"),
  quantityInStock: int("quantityInStock").default(0).notNull(),
  minimumStockLevel: int("minimumStockLevel").default(2).notNull(),
  status: mysqlEnum("status", ["active", "draft", "archived"]).default("draft").notNull(),
  shortDescription: varchar("shortDescription", { length: 300 }),
  description: text("description"),
  specifications: text("specifications"),
  usageInstructions: text("usageInstructions"),
  ingredients: text("ingredients"),
  warnings: text("warnings"),
  expiryDate: timestamp("expiryDate"),
  /** DEMO data: illustrative products that the owner can delete in one step. */
  isDemo: boolean("isDemo").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({
  slugIdx: uniqueIndex("products_slug_idx").on(table.slug),
  skuIdx: uniqueIndex("products_sku_idx").on(table.sku),
  categoryIdx: index("products_category_idx").on(table.categoryId),
  activeIdx: index("products_active_idx").on(table.status),
}));

export const productImages = mysqlTable("product_images", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull().references(() => products.id),
  url: varchar("url", { length: 1000 }).notNull(),
  altText: varchar("altText", { length: 240 }),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ productIdx: index("product_images_product_idx").on(table.productId) }));

export const customers = mysqlTable("customers", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ phoneIdx: index("customers_phone_idx").on(table.phone) }));

export const deliveryZones = mysqlTable("delivery_zones", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 140 }).notNull(),
  fee: int("fee").default(0).notNull(),
  estimatedNote: varchar("estimatedNote", { length: 240 }),
  minimumOrder: int("minimumOrder").default(0).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const orders = mysqlTable("orders", {
  id: int("id").autoincrement().primaryKey(),
  orderNumber: varchar("orderNumber", { length: 32 }).notNull(),
  checkoutRequestKey: varchar("checkoutRequestKey", { length: 128 }),
  accessTokenHash: varchar("accessTokenHash", { length: 64 }),
  accessTokenExpiresAt: timestamp("accessTokenExpiresAt"),
  customerId: int("customerId").notNull().references(() => customers.id),
  deliveryZoneId: int("deliveryZoneId").references(() => deliveryZones.id),
  deliveryArea: varchar("deliveryArea", { length: 160 }).notNull(),
  deliveryAddress: text("deliveryAddress").notNull(),
  deliveryInstructions: text("deliveryInstructions"),
  paymentMethod: varchar("paymentMethod", { length: 100 }).notNull(),
  paymentStatus: mysqlEnum("paymentStatus", ["unpaid", "paid", "partially_paid"]).default("unpaid").notNull(),
  status: mysqlEnum("orderStatus", ["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"]).default("pending").notNull(),
  subtotal: int("subtotal").notNull(),
  deliveryFee: int("deliveryFee").default(0).notNull(),
  couponCode: varchar("couponCode", { length: 40 }),
  discountAmount: int("discountAmount").default(0).notNull(),
  total: int("total").notNull(),
  notes: text("notes"),
  cancellationReason: text("cancellationReason"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({
  orderNumberIdx: uniqueIndex("orders_order_number_idx").on(table.orderNumber),
  checkoutRequestIdx: uniqueIndex("orders_checkout_request_idx").on(table.checkoutRequestKey),
  accessTokenHashIdx: uniqueIndex("orders_access_token_hash_idx").on(table.accessTokenHash),
  statusIdx: index("orders_status_idx").on(table.status),
  customerIdx: index("orders_customer_idx").on(table.customerId),
}));

export const orderItems = mysqlTable("order_items", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull().references(() => orders.id),
  productId: int("productId").notNull().references(() => products.id),
  productName: varchar("productName", { length: 220 }).notNull(),
  sku: varchar("sku", { length: 80 }).notNull(),
  quantity: int("quantity").notNull(),
  unitPrice: int("unitPrice").notNull(),
  lineTotal: int("lineTotal").notNull(),
}, table => ({ orderIdx: index("order_items_order_idx").on(table.orderId) }));

export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull().references(() => orders.id),
  method: varchar("method", { length: 100 }).notNull(),
  status: mysqlEnum("status", ["unpaid", "paid", "partially_paid"]).default("unpaid").notNull(),
  amount: int("amount").default(0).notNull(),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ orderIdx: uniqueIndex("payments_order_idx").on(table.orderId) }));

export const inventoryMovements = mysqlTable("inventory_movements", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull().references(() => products.id),
  quantityChange: int("quantityChange").notNull(),
  reason: varchar("reason", { length: 180 }).notNull(),
  reference: varchar("reference", { length: 100 }),
  createdByUserId: int("createdByUserId").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ productIdx: index("inventory_movements_product_idx").on(table.productId) }));

export const storeSettings = mysqlTable("store_settings", {
  id: int("id").autoincrement().primaryKey(),
  settingKey: varchar("settingKey", { length: 100 }).notNull(),
  settingValue: text("settingValue"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ keyIdx: uniqueIndex("store_settings_key_idx").on(table.settingKey) }));

export const promotions = mysqlTable("promotions", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 180 }).notNull(),
  body: text("body"),
  code: varchar("code", { length: 80 }),
  discountType: mysqlEnum("discountType", ["fixed", "percentage"]).default("fixed").notNull(),
  discountValue: int("discountValue").default(0).notNull(),
  isActive: boolean("isActive").default(false).notNull(),
  startsAt: timestamp("startsAt"),
  endsAt: timestamp("endsAt"),
});

export const homepageSections = mysqlTable("homepage_sections", {
  id: int("id").autoincrement().primaryKey(),
  sectionKey: varchar("sectionKey", { length: 100 }).notNull(),
  title: varchar("title", { length: 180 }),
  body: text("body"),
  isVisible: boolean("isVisible").default(true).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
}, table => ({ keyIdx: uniqueIndex("homepage_sections_key_idx").on(table.sectionKey) }));

export const auditLogs = mysqlTable("audit_logs", {
  id: int("id").autoincrement().primaryKey(),
  actorUserId: int("actorUserId").references(() => users.id),
  action: varchar("action", { length: 160 }).notNull(),
  entityType: varchar("entityType", { length: 80 }).notNull(),
  entityId: varchar("entityId", { length: 80 }),
  details: text("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ createdIdx: index("audit_logs_created_idx").on(table.createdAt) }));

export const suppliers = mysqlTable("suppliers", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  phone: varchar("phone", { length: 40 }),
  terms: text("terms"),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ nameIdx: uniqueIndex("suppliers_name_idx").on(table.name) }));

export const inventoryBatches = mysqlTable("inventory_batches", {
  id: int("id").autoincrement().primaryKey(),
  supplierId: int("supplierId").notNull().references(() => suppliers.id),
  productId: int("productId").notNull().references(() => products.id),
  batchCode: varchar("batchCode", { length: 80 }),
  expiryDate: date("expiryDate", { mode: "string" }),
  unitCost: int("unitCost").notNull(),
  receivedQuantity: int("receivedQuantity").notNull(),
  remainingQuantity: int("remainingQuantity").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  productIdx: index("inventory_batches_product_idx").on(table.productId, table.expiryDate),
  supplierIdx: index("inventory_batches_supplier_idx").on(table.supplierId),
}));

/** Which batch each sold unit came from; unitCost is frozen for gross-profit reporting. */
export const orderAllocations = mysqlTable("order_allocations", {
  id: int("id").autoincrement().primaryKey(),
  orderItemId: int("orderItemId").notNull().references(() => orderItems.id),
  batchId: int("batchId").notNull().references(() => inventoryBatches.id),
  quantity: int("quantity").notNull(),
  unitCost: int("unitCost").notNull(),
  releasedAt: timestamp("releasedAt"),
}, table => ({ itemIdx: index("order_allocations_item_idx").on(table.orderItemId) }));

/** Positive amount = we owe the supplier more; negative = payment or return. */
export const supplierLedger = mysqlTable("supplier_ledger", {
  id: int("id").autoincrement().primaryKey(),
  supplierId: int("supplierId").notNull().references(() => suppliers.id),
  batchId: int("batchId").references(() => inventoryBatches.id),
  type: mysqlEnum("type", ["purchase", "payment", "return"]).notNull(),
  amount: int("amount").notNull(),
  note: varchar("note", { length: 240 }),
  requestKey: varchar("requestKey", { length: 64 }).notNull(),
  createdByUserId: int("createdByUserId").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  requestIdx: uniqueIndex("supplier_ledger_request_idx").on(table.requestKey),
  supplierIdx: index("supplier_ledger_supplier_idx").on(table.supplierId),
}));

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Product = typeof products.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type DeliveryZone = typeof deliveryZones.$inferSelect;

/** Product photos uploaded from the admin panel (kept in the database: no external file service). */
export const uploadedImages = mysqlTable("uploaded_images", {
  id: int("id").autoincrement().primaryKey(),
  publicId: varchar("publicId", { length: 40 }).notNull(),
  mime: varchar("mime", { length: 40 }).notNull(),
  data: mediumtext("data").notNull(),
  createdByUserId: int("createdByUserId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ publicIdIdx: uniqueIndex("uploaded_images_public_id_idx").on(table.publicId) }));

export const contactMessages = mysqlTable("contact_messages", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  subject: varchar("subject", { length: 200 }).notNull(),
  message: text("message").notNull(),
  status: mysqlEnum("messageStatus", ["new", "read"]).default("new").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ statusIdx: index("contact_messages_status_idx").on(table.status) }));

/** Customer reviews. isDemo rows are labelled sample content on the site until real, authorised reviews replace them. */
export const reviews = mysqlTable("reviews", {
  id: int("id").autoincrement().primaryKey(),
  displayName: varchar("displayName", { length: 120 }).notNull(),
  rating: int("rating").notNull(),
  body: text("body").notNull(),
  isDemo: boolean("isDemo").default(false).notNull(),
  status: mysqlEnum("reviewStatus", ["published", "hidden"]).default("published").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ statusIdx: index("reviews_status_idx").on(table.status, table.sortOrder) }));


export const coupons = mysqlTable("coupons", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 40 }).notNull(),
  discountType: mysqlEnum("discountType", ["fixed", "percent"]).notNull(),
  discountValue: int("discountValue").notNull(),
  maxDiscount: int("maxDiscount"),
  minimumOrder: int("minimumOrder").default(0).notNull(),
  startsAt: timestamp("startsAt"),
  expiresAt: timestamp("expiresAt"),
  usageLimit: int("usageLimit"),
  perCustomerLimit: int("perCustomerLimit"),
  usedCount: int("usedCount").default(0).notNull(),
  productIds: text("productIds"),
  categoryIds: text("categoryIds"),
  isActive: boolean("isActive").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({ codeIdx: uniqueIndex("coupons_code_idx").on(table.code) }));

export const couponRedemptions = mysqlTable("coupon_redemptions", {
  id: int("id").autoincrement().primaryKey(),
  couponId: int("couponId").notNull().references(() => coupons.id),
  orderId: int("orderId").notNull().references(() => orders.id),
  customerId: int("customerId").notNull().references(() => customers.id),
  discountAmount: int("discountAmount").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ orderIdx: uniqueIndex("coupon_redemptions_order_idx").on(table.orderId), couponCustomerIdx: index("coupon_redemptions_cc_idx").on(table.couponId, table.customerId) }));

export const consultationRequests = mysqlTable("consultation_requests", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  whatsapp: varchar("whatsapp", { length: 40 }).notNull(),
  subject: varchar("subject", { length: 160 }).notNull(),
  message: text("message"),
  consent: boolean("consent").default(false).notNull(),
  requestStatus: mysqlEnum("requestStatus", ["new", "contacted", "closed"]).default("new").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ statusIdx: index("consultation_status_idx").on(table.requestStatus) }));

export const orderNotifications = mysqlTable("order_notifications", {
  id: int("id").autoincrement().primaryKey(),
  orderNumber: varchar("orderNumber", { length: 64 }).notNull(),
  channel: varchar("channel", { length: 20 }).notNull(),
  notifyStatus: mysqlEnum("notifyStatus", ["sent", "failed", "skipped"]).notNull(),
  detail: varchar("detail", { length: 120 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ orderIdx: index("order_notifications_order_idx").on(table.orderNumber) }));
