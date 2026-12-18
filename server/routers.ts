import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME, PASSWORD_SESSION_COOKIE } from "@shared/const";
import { getPasswordSessionCookieOptions, getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { createCoupon, listCoupons, setCouponActive } from "./coupons";
import { notifyNewOrder, listOrderNotifications } from "./notify";
import { createConsultation, listConsultations, setConsultationStatus } from "./consultations";
import { addReview, deleteReview, demoStatus, listAllReviews, listPublishedReviews, removeDemo, seedDemo, setReviewStatus } from "./demo";
import { PAGE_SLUGS, createContactMessage, getFaq, getPage, listContactMessages, listEditableContent, markMessagesRead, saveFaq, savePage, type PageSlug } from "./content";
import { adminProcedure, csrfProcedure, publicProcedure, router } from "./_core/trpc";
import {
  adminDashboard,
  adminListInventory,
  adminListOrders,
  adminListProducts,
  createOrder,
  createProduct,
  ensureDefaults,
  getAdminSettings,
  getHomeData,
  getOrderByAccessToken,
  getProductBySlug,
  getPublicSettings,
  listCategories,
  listDeliveryZones,
  listProducts,
  adjustInventory,
  slugify,
  updateOrder,
  updateProduct,
  updateSettings,
  listBrands,
  getBestSellers,
  listProductsByIds,
  getCategoryShowcase,
  quoteOrder,
  trackOrder,
  upsertDeliveryZone,
} from "./db";
import { profitReport, supplierStatement } from "./reports";
import { createSupplier, paySupplier, receiveStock, returnToSupplier, supplierOverview } from "./suppliers";
import { categories, products } from "../drizzle/schema";
import { getDb } from "./db";
import { asc, eq } from "drizzle-orm";
import { consumeRateLimit, getRequestAddress } from "./_core/security";
import { dashboardInsights } from "./dashboard";
import { IMAGE_PATH, saveImage, setProductImage } from "./images";
import { createOpaqueToken, GENERIC_CREDENTIAL_ERROR, hashOpaqueToken, hashPassword, isPasswordAccountLocked, isPasswordSessionActive, isRecoveryTokenActive, nextPasswordFailure, PASSWORD_SESSION_TTL_MS, RECOVERY_TOKEN_TTL_MS, verifyPassword } from "./_core/passwordAuth";
import * as passwordDb from "./db";

const money = z.number().int().nonnegative();
const id = z.number().int().positive();
const quantity = z.number().int().positive().max(100_000);
const requestKey = z.string().min(16).max(64);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => { const d = new Date(`${value}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value); }, "تاریخ معتبر نیست.");
const imageUrl = z.union([z.string().url().max(1000), z.string().regex(IMAGE_PATH)]);
const productPayload = z.object({
  categoryId: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(2).max(220),
  slug: z.string().trim().max(240).optional(),
  brand: z.string().trim().max(160).nullable().optional(),
  sku: z.string().trim().min(1).max(80),
  costPrice: money.default(0),
  sellingPrice: money,
  salePrice: money.nullable().optional(),
  quantityInStock: z.number().int().nonnegative().default(0),
  minimumStockLevel: z.number().int().nonnegative().default(2),
  status: z.enum(["active", "draft", "archived"]).default("draft"),
  shortDescription: z.string().trim().max(300).nullable().optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  specifications: z.string().trim().max(10000).nullable().optional(),
  usageInstructions: z.string().trim().max(10000).nullable().optional(),
  ingredients: z.string().trim().max(10000).nullable().optional(),
  warnings: z.string().trim().max(10000).nullable().optional(),
  expiryDate: z.coerce.date().nullable().optional(),
  imageUrls: z.array(imageUrl).max(8).default([]),
});

// A partial update must never fill in defaults: that would silently reset stock, price or status.
const productUpdate = z.object({
  ...productPayload.shape,
  costPrice: money,
  quantityInStock: z.number().int().nonnegative(),
  minimumStockLevel: z.number().int().nonnegative(),
  status: z.enum(["active", "draft", "archived"]),
  imageUrls: z.array(imageUrl).max(8),
}).partial();

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => {
      if (!opts.ctx.user) return null;
      // Never send the password hash or lockout counters to the browser.
      const { passwordHash, passwordFailedAttempts, passwordLockedUntil, ...safeUser } = opts.ctx.user;
      return safeUser;
    }),
    logout: csrfProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      const passwordToken = ctx.req.headers.cookie?.match(/(?:^|;\s*)dermina_password_session=([^;]+)/)?.[1];
      if (passwordToken) void passwordDb.revokePasswordSession(hashOpaqueToken(decodeURIComponent(passwordToken)));
      ctx.res.clearCookie(PASSWORD_SESSION_COOKIE, { ...getPasswordSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true } as const;
    }),
    passwordLogin: csrfProcedure.input(z.object({ username: z.string().trim().min(3).max(120), password: z.string().min(8).max(200), remember: z.boolean().default(true) })).mutation(async ({ input, ctx }) => {
      const username = input.username.toLowerCase();
      const sourceThrottle = consumeRateLimit(`password-login:source:${getRequestAddress(ctx.req)}`, 10, 60_000);
      const accountThrottle = consumeRateLimit(`password-login:account:${username}`, 5, 15 * 60_000);
      if (!sourceThrottle.allowed || !accountThrottle.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: GENERIC_CREDENTIAL_ERROR });
      const user = await passwordDb.getUserByUsername(username);
      if (!user || isPasswordAccountLocked(user.passwordLockedUntil) || !(await verifyPassword(input.password, user.passwordHash))) {
        if (user && !isPasswordAccountLocked(user.passwordLockedUntil)) {
          const failure = nextPasswordFailure(user.passwordFailedAttempts);
          await passwordDb.updatePasswordUser(user.id, { passwordFailedAttempts: failure.failedCount, passwordLockedUntil: failure.lockedUntil });
        }
        throw new TRPCError({ code: "UNAUTHORIZED", message: GENERIC_CREDENTIAL_ERROR });
      }
      const token = createOpaqueToken();
      await passwordDb.createPasswordSession(user.id, hashOpaqueToken(token), new Date(Date.now() + PASSWORD_SESSION_TTL_MS));
      await passwordDb.updatePasswordUser(user.id, { passwordFailedAttempts: 0, passwordLockedUntil: null, lastSignedIn: new Date() });
      ctx.res.cookie(PASSWORD_SESSION_COOKIE, token, { ...getPasswordSessionCookieOptions(ctx.req), ...(input.remember ? { maxAge: PASSWORD_SESSION_TTL_MS } : {}) });
      return { success: true } as const;
    }),
    changePassword: adminProcedure.input(z.object({ currentPassword: z.string().min(8).max(200), newPassword: z.string().min(12).max(200) })).mutation(async ({ input, ctx }) => {
      const throttle = consumeRateLimit(`password-change:${ctx.user.id}`, 5, 15 * 60_000);
      if (!throttle.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "تلاش زیاد بود. چند دقیقه بعد امتحان کنید." });
      const user = ctx.user.username ? await passwordDb.getUserByUsername(ctx.user.username) : undefined;
      if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) throw new TRPCError({ code: "BAD_REQUEST", message: "رمز فعلی درست نیست." });
      await passwordDb.updatePasswordUser(user.id, { passwordHash: await hashPassword(input.newPassword), passwordFailedAttempts: 0, passwordLockedUntil: null });
      await passwordDb.revokePasswordSessionsForUser(user.id);
      const token = createOpaqueToken();
      await passwordDb.createPasswordSession(user.id, hashOpaqueToken(token), new Date(Date.now() + PASSWORD_SESSION_TTL_MS));
      ctx.res.cookie(PASSWORD_SESSION_COOKIE, token, { ...getPasswordSessionCookieOptions(ctx.req), maxAge: PASSWORD_SESSION_TTL_MS });
      return { success: true } as const;
    }),
    requestRecovery: csrfProcedure.input(z.object({ username: z.string().trim().min(3).max(120) })).mutation(async ({ input, ctx }) => {
      const username = input.username.toLowerCase();
      const sourceThrottle = consumeRateLimit(`password-recovery:source:${getRequestAddress(ctx.req)}`, 3, 60 * 60_000);
      const accountThrottle = consumeRateLimit(`password-recovery:account:${username}`, 3, 60 * 60_000);
      if (!sourceThrottle.allowed || !accountThrottle.allowed) return { success: true, delivery: "blocked" as const };
      const user = await passwordDb.getUserByUsername(username);
      if (user) {
        const token = createOpaqueToken();
        await passwordDb.createRecoveryToken(user.id, hashOpaqueToken(token), new Date(Date.now() + RECOVERY_TOKEN_TTL_MS));
      }
      return { success: true, delivery: "blocked" as const };
    }),
    completeRecovery: csrfProcedure.input(z.object({ token: z.string().min(32).max(128), password: z.string().min(12).max(200) })).mutation(async ({ input }) => {
      const completed = await passwordDb.completePasswordRecovery(hashOpaqueToken(input.token), await hashPassword(input.password));
      if (!completed) throw new TRPCError({ code: "BAD_REQUEST", message: GENERIC_CREDENTIAL_ERROR });
      return { success: true } as const;
    }),
  }),
  catalog: router({
    home: publicProcedure.query(async () => {
      await ensureDefaults();
      return getHomeData();
    }),
    categories: publicProcedure.query(async () => {
      await ensureDefaults();
      return listCategories();
    }),
    settings: publicProcedure.query(() => getPublicSettings()),
    list: publicProcedure.input(z.object({
      query: z.string().optional(),
      categorySlug: z.string().optional(),
      brand: z.string().max(160).optional(),
      minPrice: z.number().int().nonnegative().optional(),
      maxPrice: z.number().int().nonnegative().optional(),
      inStock: z.boolean().optional(),
      sort: z.enum(["newest", "price_asc", "price_desc", "popular"]).optional(),
    }).optional()).query(({ input }) => listProducts(input ?? {})),
    bySlug: publicProcedure.input(z.object({ slug: z.string().min(1) })).query(({ input }) => getProductBySlug(input.slug)),
    deliveryZones: publicProcedure.query(() => listDeliveryZones()),
    brands: publicProcedure.query(() => listBrands()),
    showcase: publicProcedure.query(() => getCategoryShowcase(3)),
    bestSellers: publicProcedure.query(() => getBestSellers()),
    reviews: publicProcedure.query(() => listPublishedReviews()),
    byIds: publicProcedure.input(z.object({ ids: z.array(z.number().int().positive()).max(60) })).query(({ input }) => listProductsByIds(input.ids)),
  }),
  orders: router({
    create: csrfProcedure.input(z.object({
      checkoutRequestKey: z.string().trim().min(20).max(128),
      customer: z.object({ name: z.string().trim().min(2).max(160), phone: z.string().trim().min(5).max(40) }),
      deliveryArea: z.string().trim().min(2).max(160),
      deliveryAddress: z.string().trim().min(5).max(2000),
      deliveryInstructions: z.string().trim().max(1000).optional(),
      deliveryZoneId: z.number().int().positive().optional(),
      couponCode: z.string().trim().max(40).optional(),
      paymentMethod: z.string().trim().min(2).max(100),
      items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive().max(99) })).min(1).max(40),
    })).mutation(async ({ input, ctx }) => {
      const throttle = consumeRateLimit(`checkout:${getRequestAddress(ctx.req)}`, 10, 60_000);
      if (!throttle.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "تعداد تلاش‌ها زیاد است. چند لحظه بعد دوباره امتحان کنید." });
      try {
        const result = await createOrder(input);
        const { isNew, ...publicResult } = result as typeof result & { isNew?: true };
        if (isNew) {
          await notifyNewOrder({ orderNumber: publicResult.orderNumber, total: publicResult.total, itemCount: input.items.reduce((sum, item) => sum + item.quantity, 0) });
        }
        return publicResult;
      } catch (error) {
        throw new TRPCError({ code: "BAD_REQUEST", message: error instanceof Error ? error.message : "ثبت سفارش ممکن نشد." });
      }
    }),
    quote: publicProcedure.input(z.object({
      items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive().max(99) })).max(40),
      deliveryZoneId: z.number().int().positive().optional(),
      couponCode: z.string().trim().max(40).optional(),
    })).query(async ({ input, ctx }) => {
      const throttle = consumeRateLimit(`quote:${getRequestAddress(ctx.req)}`, 60, 60_000);
      if (!throttle.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "تعداد درخواست‌ها زیاد است." });
      return quoteOrder(input);
    }),
    track: publicProcedure.input(z.object({ orderNumber: z.string().trim().min(6).max(32), phone: z.string().trim().min(7).max(40) })).query(async ({ input, ctx }) => {
      const throttle = consumeRateLimit(`order-track:${getRequestAddress(ctx.req)}`, 8, 60_000);
      if (!throttle.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "تعداد تلاش‌ها زیاد است. چند لحظه بعد دوباره امتحان کنید." });
      return trackOrder(input.orderNumber, input.phone);
    }),
    byNumber: publicProcedure.input(z.object({ orderNumber: z.string().trim().min(6).max(32), accessToken: z.string().min(32).max(128) })).query(async ({ input, ctx }) => {
      const throttle = consumeRateLimit(`order-lookup:${getRequestAddress(ctx.req)}`, 20, 60_000);
      if (!throttle.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "تعداد تلاش‌ها زیاد است. چند لحظه بعد دوباره امتحان کنید." });
      const result = await getOrderByAccessToken(input.orderNumber, input.accessToken);
      if (!result) return null;
      return result;
    }),
  }),
  content: router({
    page: publicProcedure.input(z.object({ slug: z.enum(PAGE_SLUGS as [PageSlug, ...PageSlug[]]) })).query(({ input }) => getPage(input.slug)),
    faq: publicProcedure.query(() => getFaq()),
  }),
  consultation: router({
    submit: csrfProcedure.input(z.object({
      name: z.string().trim().min(2).max(160), whatsapp: z.string().trim().min(7).max(40), subject: z.string().trim().min(3).max(160),
      message: z.string().trim().max(1000).optional(), consent: z.literal(true),
    })).mutation(async ({ input, ctx }) => {
      const throttle = consumeRateLimit(`consult:${getRequestAddress(ctx.req)}`, 5, 10 * 60_000);
      if (!throttle.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "تعداد درخواست‌ها زیاد است. کمی بعد دوباره امتحان کنید." });
      await createConsultation(input);
      return { success: true } as const;
    }),
  }),
  contact: router({
    submit: csrfProcedure.input(z.object({
      name: z.string().trim().min(2).max(160),
      phone: z.string().trim().min(5).max(40),
      subject: z.string().trim().min(2).max(200),
      message: z.string().trim().min(5).max(3000),
    })).mutation(async ({ input, ctx }) => {
      const throttle = consumeRateLimit(`contact:${getRequestAddress(ctx.req)}`, 5, 10 * 60_000);
      if (!throttle.allowed) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "پیام‌های زیادی فرستاده شده است. کمی بعد دوباره امتحان کنید." });
      await createContactMessage(input);
      return { success: true } as const;
    }),
  }),
  admin: router({
    content: adminProcedure.query(() => listEditableContent()),
    coupons: adminProcedure.query(() => listCoupons()),
    createCoupon: adminProcedure.input(z.object({
      code: z.string().trim().min(3).max(40), discountType: z.enum(["fixed", "percent"]), discountValue: z.number().int().positive(),
      maxDiscount: z.number().int().positive().nullable().optional(), minimumOrder: z.number().int().nonnegative().default(0),
      startsAt: z.coerce.date().nullable().optional(), expiresAt: z.coerce.date().nullable().optional(),
      usageLimit: z.number().int().positive().nullable().optional(), perCustomerLimit: z.number().int().positive().nullable().optional(),
      productIds: z.string().regex(/^[0-9, ]*$/).max(500).nullable().optional(), categoryIds: z.string().regex(/^[0-9, ]*$/).max(500).nullable().optional(),
    })).mutation(async ({ input, ctx }) => { try { await createCoupon(input, ctx.user.id); } catch (error) { throw new TRPCError({ code: "BAD_REQUEST", message: error instanceof Error ? error.message.includes("Duplicate") ? "این کد قبلاً ساخته شده است." : error.message : "ثبت کد ممکن نشد." }); } return { success: true } as const; }),
    setCouponActive: adminProcedure.input(z.object({ id: z.number().int().positive(), isActive: z.boolean() })).mutation(async ({ input, ctx }) => { await setCouponActive(input.id, input.isActive, ctx.user.id); return { success: true } as const; }),
    consultations: adminProcedure.query(() => listConsultations()),
    orderNotifications: adminProcedure.query(async () => ({ configured: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()), items: await listOrderNotifications() })),
    setConsultationStatus: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["new", "contacted", "closed"]) })).mutation(async ({ input, ctx }) => { await setConsultationStatus(input.id, input.status, ctx.user.id); return { success: true } as const; }),
    demoStatus: adminProcedure.query(() => demoStatus()),
    demoSeed: adminProcedure.mutation(({ ctx }) => seedDemo(ctx.user.id)),
    demoRemove: adminProcedure.input(z.object({ confirm: z.literal(true) })).mutation(({ ctx }) => removeDemo(ctx.user.id)),
    reviews: adminProcedure.query(() => listAllReviews()),
    addReview: adminProcedure.input(z.object({ displayName: z.string().trim().min(2).max(120), rating: z.number().int().min(1).max(5), body: z.string().trim().min(5).max(1000) })).mutation(async ({ input, ctx }) => { await addReview(input, ctx.user.id); return { success: true } as const; }),
    setReviewStatus: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["published", "hidden"]) })).mutation(async ({ input, ctx }) => { await setReviewStatus(input.id, input.status, ctx.user.id); return { success: true } as const; }),
    deleteReview: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => { await deleteReview(input.id, ctx.user.id); return { success: true } as const; }),
    savePage: adminProcedure.input(z.object({ slug: z.enum(PAGE_SLUGS as [PageSlug, ...PageSlug[]]), title: z.string().trim().min(2).max(200), body: z.string().trim().min(10).max(20000) })).mutation(async ({ input, ctx }) => { await savePage(input.slug, input, ctx.user.id); return { success: true } as const; }),
    saveFaq: adminProcedure.input(z.object({ items: z.array(z.object({ q: z.string().trim().min(2).max(300), a: z.string().trim().min(2).max(3000) })).min(1).max(40) })).mutation(async ({ input, ctx }) => { await saveFaq(input.items, ctx.user.id); return { success: true } as const; }),
    messages: adminProcedure.query(() => listContactMessages()),
    markMessagesRead: adminProcedure.input(z.object({ ids: z.array(z.number().int().positive()).min(1).max(200) })).mutation(async ({ input }) => { await markMessagesRead(input.ids); return { success: true } as const; }),
    setPasswordCredentials: adminProcedure.input(z.object({ username: z.string().trim().min(3).max(120).regex(/^[a-zA-Z0-9._-]+$/), password: z.string().min(12).max(200) })).mutation(async ({ input, ctx }) => {
      const normalized = input.username.toLowerCase();
      const existing = await passwordDb.getUserByUsername(normalized);
      if (existing && existing.id !== ctx.user.id) throw new TRPCError({ code: "CONFLICT", message: "تنظیمات ورود قابل ثبت نیست." });
      await passwordDb.updatePasswordUser(ctx.user.id, { username: normalized, passwordHash: await hashPassword(input.password), passwordFailedAttempts: 0, passwordLockedUntil: null });
      await passwordDb.revokePasswordSessionsForUser(ctx.user.id);
      return { success: true } as const;
    }),
    dashboard: adminProcedure.query(() => adminDashboard()),
    supplierOverview: adminProcedure.query(() => supplierOverview()),
    profitReport: adminProcedure.input(z.object({ from: isoDate, to: isoDate })).query(({ input }) => profitReport(input.from, input.to)),
    supplierStatement: adminProcedure.input(z.object({ supplierId: id, from: isoDate, to: isoDate })).query(({ input }) => supplierStatement(input.supplierId, input.from, input.to)),
    createSupplier: adminProcedure.input(z.object({ name: z.string().trim().min(2).max(180), phone: z.string().trim().max(40).optional(), terms: z.string().trim().max(2000).optional() })).mutation(({ input, ctx }) => createSupplier(input, ctx.user.id)),
    receiveStock: adminProcedure.input(z.object({ supplierId: id, productId: id, quantity, unitCost: z.number().int().positive().max(10_000_000), batchCode: z.string().trim().max(80).optional(), expiryDate: isoDate.nullable().optional(), requestKey })).mutation(({ input, ctx }) => receiveStock(input, ctx.user.id)),
    paySupplier: adminProcedure.input(z.object({ supplierId: id, amount: z.number().int().positive().max(2_000_000_000), note: z.string().trim().max(240).optional(), requestKey })).mutation(({ input, ctx }) => paySupplier(input, ctx.user.id)),
    returnToSupplier: adminProcedure.input(z.object({ batchId: id, quantity, note: z.string().trim().max(240).optional(), requestKey })).mutation(({ input, ctx }) => returnToSupplier(input, ctx.user.id)),
    products: adminProcedure.query(() => adminListProducts()),
    insights: adminProcedure.query(() => dashboardInsights()),
    uploadImage: adminProcedure.input(z.object({ dataUrl: z.string().max(600_000) })).mutation(({ input, ctx }) => saveImage(input.dataUrl, ctx.user.id)),
    setProductImage: adminProcedure.input(z.object({ id, imageUrl })).mutation(({ input, ctx }) => setProductImage(input.id, input.imageUrl, ctx.user.id)),
    createProduct: adminProcedure.input(productPayload).mutation(async ({ input, ctx }) => {
      const { imageUrls, ...payload } = input;
      const created = await createProduct({ ...payload, slug: payload.slug || slugify(payload.name) }, imageUrls, ctx.user.id);
      return created;
    }),
    updateProduct: adminProcedure.input(productUpdate.extend({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      const { id, imageUrls, ...payload } = input;
      await updateProduct(id, payload, imageUrls, ctx.user.id);
      return { success: true };
    }),
    archiveProduct: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      await updateProduct(input.id, { status: "archived" }, undefined, ctx.user.id);
      return { success: true };
    }),
    categories: adminProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
    }),
    createCategory: adminProcedure.input(z.object({ name: z.string().trim().min(2).max(120), description: z.string().max(1000).optional() })).mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database is not available" });
      await db.insert(categories).values({ name: input.name, slug: slugify(input.name), description: input.description, isActive: true });
      return { success: true };
    }),
    updateCategory: adminProcedure.input(z.object({ id: z.number().int().positive(), name: z.string().trim().min(2).max(120), description: z.string().max(1000).optional(), sortOrder: z.number().int().default(0), isActive: z.boolean().default(true) })).mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database is not available" });
      await db.update(categories).set({ name: input.name, slug: slugify(input.name), description: input.description, sortOrder: input.sortOrder, isActive: input.isActive }).where(eq(categories.id, input.id));
      return { success: true };
    }),
    deleteCategory: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database is not available" });
      await db.update(categories).set({ isActive: false }).where(eq(categories.id, input.id));
      return { success: true };
    }),
    orders: adminProcedure.query(() => adminListOrders()),
    updateOrder: adminProcedure.input(z.object({
      id: z.number().int().positive(),
      status: z.enum(["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"]).optional(),
      paymentStatus: z.enum(["unpaid", "paid", "partially_paid"]).optional(),
      deliveryFee: z.number().int().nonnegative().optional(),
      notes: z.string().max(4000).nullable().optional(),
      cancellationReason: z.string().max(1000).nullable().optional(),
    })).mutation(({ input, ctx }) => {
      const { id, ...values } = input;
      return updateOrder(id, values, ctx.user.id).then(() => ({ success: true }));
    }),
    inventory: adminProcedure.query(() => adminListInventory()),
    adjustStock: adminProcedure.input(z.object({ productId: z.number().int().positive(), quantityChange: z.number().int(), reason: z.string().trim().min(2).max(180) })).mutation(({ input, ctx }) => adjustInventory(input.productId, input.quantityChange, input.reason, ctx.user.id).then(() => ({ success: true }))),
    settings: adminProcedure.query(() => getAdminSettings()),
    updateSettings: adminProcedure.input(z.object({ values: z.record(z.string(), z.string().max(2000)) })).mutation(({ input, ctx }) => updateSettings(input.values, ctx.user.id).then(() => ({ success: true }))),
    deliveryZone: adminProcedure.input(z.object({ id: z.number().int().positive().optional(), name: z.string().trim().min(2).max(140), fee: z.number().int().nonnegative(), estimatedNote: z.string().max(240).optional(), minimumOrder: z.number().int().nonnegative().optional(), isActive: z.boolean().default(true) })).mutation(({ input }) => upsertDeliveryZone(input).then(() => ({ success: true }))),
  }),
});

export type AppRouter = typeof appRouter;
