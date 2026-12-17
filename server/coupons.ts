import { and, desc, eq, sql } from "drizzle-orm";
import { auditLogs, couponRedemptions, coupons } from "../drizzle/schema";
import { getDb } from "./db";

type Coupon = typeof coupons.$inferSelect;
export type CouponLine = { productId: number; categoryId: number | null; lineTotal: number };

export function normalizeCode(code: string) {
  return code.trim().toUpperCase().replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06f0)).replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/\s+/g, "");
}

const ids = (value: string | null) => (value ? value.split(",").map(v => Number(v.trim())).filter(Number.isFinite) : []);

/** Pure calculation: the discount for these lines, or the reason it does not apply. Never exceeds the eligible amount. */
export function calculateDiscount(coupon: Coupon, lines: CouponLine[], subtotal: number, now = new Date()): { ok: true; discount: number } | { ok: false; reason: string } {
  if (!coupon.isActive) return { ok: false, reason: "این کد تخفیف فعال نیست." };
  if (coupon.startsAt && now < coupon.startsAt) return { ok: false, reason: "زمان استفاده از این کد هنوز شروع نشده است." };
  if (coupon.expiresAt && now > coupon.expiresAt) return { ok: false, reason: "این کد تخفیف منقضی شده است." };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return { ok: false, reason: "ظرفیت استفاده از این کد تمام شده است." };
  if (subtotal < coupon.minimumOrder) return { ok: false, reason: `حداقل مبلغ سفارش برای این کد ${coupon.minimumOrder} افغانی است.` };
  const productIds = ids(coupon.productIds); const categoryIds = ids(coupon.categoryIds);
  const restricted = productIds.length > 0 || categoryIds.length > 0;
  const eligible = restricted ? lines.filter(line => productIds.includes(line.productId) || (line.categoryId !== null && categoryIds.includes(line.categoryId))).reduce((sum, line) => sum + line.lineTotal, 0) : subtotal;
  if (eligible <= 0) return { ok: false, reason: "این کد برای محصولات سبد شما قابل استفاده نیست." };
  let discount = coupon.discountType === "percent" ? Math.floor((eligible * Math.min(coupon.discountValue, 100)) / 100) : coupon.discountValue;
  if (coupon.maxDiscount !== null) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.max(0, Math.min(discount, eligible, subtotal));
  if (discount <= 0) return { ok: false, reason: "تخفیفی برای این سفارش محاسبه نشد." };
  return { ok: true, discount };
}

export async function findCoupon(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, code: string) {
  return (await db.select().from(coupons).where(eq(coupons.code, normalizeCode(code))).limit(1))[0];
}

/** Inside the order transaction: validate, reserve one use atomically, and record it. Throws a Persian message on failure. */
export async function redeemCoupon(tx: any, input: { code: string; lines: CouponLine[]; subtotal: number; customerId: number }) {
  const coupon = await findCoupon(tx, input.code);
  if (!coupon) throw new Error("کد تخفیف معتبر نیست.");
  const result = calculateDiscount(coupon, input.lines, input.subtotal);
  if (!result.ok) throw new Error(result.reason);
  // The conditional UPDATE locks the coupon row, so concurrent orders are serialised and cannot pass the limit.
  const reserve = await tx.update(coupons).set({ usedCount: sql`${coupons.usedCount} + 1` }).where(and(eq(coupons.id, coupon.id), eq(coupons.isActive, true), sql`(${coupons.usageLimit} IS NULL OR ${coupons.usedCount} < ${coupons.usageLimit})`));
  const affected = (reserve as any)?.[0]?.affectedRows ?? (reserve as any)?.affectedRows ?? 0;
  if (affected === 0) throw new Error("ظرفیت استفاده از این کد تمام شده است.");
  if (coupon.perCustomerLimit !== null) {
    const [used] = await tx.select({ n: sql<number>`COUNT(*)` }).from(couponRedemptions).where(and(eq(couponRedemptions.couponId, coupon.id), eq(couponRedemptions.customerId, input.customerId)));
    if (Number(used?.n ?? 0) >= coupon.perCustomerLimit) throw new Error("شما پیش‌تر از این کد به‌اندازهٔ مجاز استفاده کرده‌اید.");
  }
  return { couponId: coupon.id, code: coupon.code, discount: result.discount };
}

export async function previewCoupon(input: { code: string; lines: CouponLine[]; subtotal: number; phone?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const coupon = await findCoupon(db, input.code);
  if (!coupon) return { ok: false as const, reason: "کد تخفیف معتبر نیست." };
  return calculateDiscount(coupon, input.lines, input.subtotal);
}

export async function listCoupons() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(coupons).orderBy(desc(coupons.createdAt)).limit(200);
}

export type CouponInput = { code: string; discountType: "fixed" | "percent"; discountValue: number; maxDiscount?: number | null; minimumOrder: number; startsAt?: Date | null; expiresAt?: Date | null; usageLimit?: number | null; perCustomerLimit?: number | null; productIds?: string | null; categoryIds?: string | null };

export async function createCoupon(input: CouponInput, actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const code = normalizeCode(input.code);
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) throw new Error("کد باید ۳ تا ۴۰ حرف انگلیسی یا عدد باشد.");
  if (input.discountType === "percent" && (input.discountValue < 1 || input.discountValue > 100)) throw new Error("درصد تخفیف باید بین ۱ و ۱۰۰ باشد.");
  if (input.discountType === "fixed" && input.discountValue < 1) throw new Error("مبلغ تخفیف باید مثبت باشد.");
  await db.transaction(async tx => {
    // New campaigns start inactive until the owner approves them.
    await tx.insert(coupons).values({ ...input, code, isActive: false, maxDiscount: input.maxDiscount ?? null, startsAt: input.startsAt ?? null, expiresAt: input.expiresAt ?? null, usageLimit: input.usageLimit ?? null, perCustomerLimit: input.perCustomerLimit ?? null, productIds: input.productIds || null, categoryIds: input.categoryIds || null });
    await tx.insert(auditLogs).values({ actorUserId, action: "coupon.create", entityType: "coupon", details: code });
  });
}

export async function setCouponActive(id: number, isActive: boolean, actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    await tx.update(coupons).set({ isActive }).where(eq(coupons.id, id));
    await tx.insert(auditLogs).values({ actorUserId, action: "coupon.status", entityType: "coupon", entityId: String(id), details: isActive ? "activated" : "deactivated" });
  });
}
