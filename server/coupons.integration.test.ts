import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, like } from "drizzle-orm";
import { readStagingConfig } from "./stagingSafety";

const staging = readStagingConfig();

describe.skipIf(!staging)("coupons, minimum order and search on real MySQL staging", () => {
  let app: any; let c: any; let t: any; let db: any; let productId: number; let zoneId: number; let bigZoneId: number;
  const tag = `T${Date.now().toString(36).toUpperCase()}`;
  const key = () => `${tag}-${Math.random().toString(36).slice(2)}-${"x".repeat(20)}`;
  const order = (extra: any = {}) => app.createOrder({ checkoutRequestKey: key(), customer: { name: "تست", phone: extra.phone ?? "0700000001" }, deliveryArea: "تست", deliveryAddress: "آدرس تست", deliveryZoneId: extra.zoneId ?? zoneId, paymentMethod: "Cash on delivery", items: [{ productId, quantity: 1 }], couponCode: extra.code });

  beforeAll(async () => {
    process.env.DATABASE_URL = staging!.url;
    process.env.MANUS_JWT_SECRET = process.env.MANUS_JWT_SECRET || "dermina-staging-test-secret";
    [app, c, t] = await Promise.all([import("./db"), import("./coupons"), import("../drizzle/schema")]);
    db = await app.getDb();
    await app.ensureDefaults();
    await db.insert(t.storeSettings).values({ settingKey: "payment_methods", settingValue: "Cash on delivery" }).onDuplicateKeyUpdate({ set: { settingValue: "Cash on delivery" } });
    const [cat] = await db.select().from(t.categories).limit(1);
    const [p] = await db.insert(t.products).values({ categoryId: cat.id, name: `كرم تست ${tag}`, slug: `coupon-test-${tag.toLowerCase()}`, brand: "برند تست", sku: `CPN-${tag}`, costPrice: 400, sellingPrice: 1000, quantityInStock: 100, minimumStockLevel: 1, status: "active", description: "توضیح ۲۰۰ میلی‌لیتر" }).$returningId();
    productId = p.id;
    const [z] = await db.insert(t.deliveryZones).values({ name: `منطقه ${tag}`, fee: 100, isActive: true }).$returningId(); zoneId = z.id;
    const [z2] = await db.insert(t.deliveryZones).values({ name: `منطقه بزرگ ${tag}`, fee: 50, minimumOrder: 5000, isActive: true }).$returningId(); bigZoneId = z2.id;
  });

  afterAll(async () => {
    const orders = await db.select().from(t.orders).where(like(t.orders.checkoutRequestKey, `${tag}%`));
    for (const o of orders) {
      for (const item of await db.select().from(t.orderItems).where(eq(t.orderItems.orderId, o.id))) await db.delete(t.orderAllocations).where(eq(t.orderAllocations.orderItemId, item.id));
      await db.delete(t.couponRedemptions).where(eq(t.couponRedemptions.orderId, o.id));
      await db.delete(t.payments).where(eq(t.payments.orderId, o.id));
      await db.delete(t.orderItems).where(eq(t.orderItems.orderId, o.id));
      await db.delete(t.orders).where(eq(t.orders.id, o.id));
    }
    await db.delete(t.coupons).where(like(t.coupons.code, `${tag}%`));
    await db.delete(t.inventoryMovements).where(eq(t.inventoryMovements.productId, productId));
    await db.delete(t.products).where(eq(t.products.id, productId));
    await db.delete(t.deliveryZones).where(eq(t.deliveryZones.id, zoneId));
    await db.delete(t.deliveryZones).where(eq(t.deliveryZones.id, bigZoneId));
    await db.delete(t.customers).where(eq(t.customers.phone, "0700000001"));
    await db.delete(t.customers).where(eq(t.customers.phone, "0700000002"));
  });

  it("new coupons start inactive and an inactive code is refused", async () => {
    await c.createCoupon({ code: `${tag}A`, discountType: "percent", discountValue: 10, minimumOrder: 0 });
    const [row] = await db.select().from(t.coupons).where(eq(t.coupons.code, `${tag}A`));
    expect(row.isActive).toBe(false);
    await expect(order({ code: `${tag}A` })).rejects.toThrow("فعال نیست");
  });

  it("applies a percent discount, records the redemption and the total never goes negative", async () => {
    const [row] = await db.select().from(t.coupons).where(eq(t.coupons.code, `${tag}A`));
    await c.setCouponActive(row.id, true);
    const result = await order({ code: `${tag.toLowerCase()}a` });
    expect(result.total).toBe(1000 - 100 + 100);
    const [o] = await db.select().from(t.orders).where(eq(t.orders.orderNumber, result.orderNumber));
    expect(o.discountAmount).toBe(100); expect(o.couponCode).toBe(`${tag}A`);
    await c.createCoupon({ code: `${tag}HUGE`, discountType: "fixed", discountValue: 999999, minimumOrder: 0 });
    const [huge] = await db.select().from(t.coupons).where(eq(t.coupons.code, `${tag}HUGE`));
    await c.setCouponActive(huge.id, true);
    const big = await order({ code: `${tag}HUGE` });
    expect(big.total).toBe(100); // discount capped at the product subtotal, delivery still charged
  });

  it("usage limit holds under concurrent orders (exactly one wins)", async () => {
    await c.createCoupon({ code: `${tag}ONE`, discountType: "fixed", discountValue: 50, minimumOrder: 0, usageLimit: 1 });
    const [row] = await db.select().from(t.coupons).where(eq(t.coupons.code, `${tag}ONE`));
    await c.setCouponActive(row.id, true);
    const results = await Promise.allSettled([order({ code: `${tag}ONE`, phone: "0700000001" }), order({ code: `${tag}ONE`, phone: "0700000002" }), order({ code: `${tag}ONE`, phone: "0700000001" })]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    const [after] = await db.select().from(t.coupons).where(eq(t.coupons.code, `${tag}ONE`));
    expect(after.usedCount).toBe(1);
  });

  it("per-customer limit is enforced", async () => {
    await c.createCoupon({ code: `${tag}PC`, discountType: "fixed", discountValue: 10, minimumOrder: 0, perCustomerLimit: 1 });
    const [row] = await db.select().from(t.coupons).where(eq(t.coupons.code, `${tag}PC`));
    await c.setCouponActive(row.id, true);
    await order({ code: `${tag}PC`, phone: "0700000002" });
    await expect(order({ code: `${tag}PC`, phone: "0700000002" })).rejects.toThrow("پیش‌تر");
  });

  it("enforces the delivery zone minimum order on the server", async () => {
    await expect(order({ zoneId: bigZoneId })).rejects.toThrow("حداقل مبلغ");
    const quote = await app.quoteOrder({ items: [{ productId, quantity: 1 }], deliveryZoneId: bigZoneId });
    expect(quote.minimumOk).toBe(false); expect(quote.total).toBe(1050);
  });

  it("quote and order agree", async () => {
    const quote = await app.quoteOrder({ items: [{ productId, quantity: 1 }], deliveryZoneId: zoneId, couponCode: `${tag}A` });
    const result = await order({ code: `${tag}A`, phone: "0700000002" });
    expect(result.total).toBe(quote.total);
  });

  it("search folds Arabic letters and digits, and matches SKU and brand", async () => {
    const byName = await app.listProducts({ query: `کرم تست ${tag}` });
    expect(byName.some((r: any) => r.product.id === productId)).toBe(true);
    expect((await app.listProducts({ query: `CPN-${tag}` })).some((r: any) => r.product.id === productId)).toBe(true);
    expect((await app.listProducts({ query: "برند تست" })).some((r: any) => r.product.id === productId)).toBe(true);
    expect((await app.listProducts({ query: "٢٠٠ میلی" })).some((r: any) => r.product.id === productId)).toBe(true);
    expect((await app.listProducts({ query: "zzzzznotfound" })).length).toBe(0);
    await app.listProducts({ query: "کرم", sort: "popular" });
  });
});
