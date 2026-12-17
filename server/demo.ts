import { asc, count, eq, inArray, like } from "drizzle-orm";
import { auditLogs, categories, inventoryBatches, inventoryMovements, orderItems, productImages, products, reviews } from "../drizzle/schema";
import { getDb, slugify } from "./db";
import { DEMO_PRODUCTS } from "./demoCatalog";

const DEMO_REVIEWS = [
  { displayName: "مشتری نمونه (الف)", rating: 5, body: "بسته‌بندی مرتب بود و اطلاعات محصول روشن نوشته شده بود. پشتیبانی هم سریع پاسخ داد.", sortOrder: 1 },
  { displayName: "مشتری نمونه (ب)", rating: 5, body: "ثبت سفارش ساده بود و هزینهٔ ارسال را پیش از تأیید دیدم. پرداخت درب منزل برایم راحت بود.", sortOrder: 2 },
  { displayName: "مشتری نمونه (ج)", rating: 4, body: "انتخاب محصول در دسته‌بندی‌ها آسان بود. امیدوارم تنوع محصولات بیشتر شود.", sortOrder: 3 },
];

/** Status of the demo data, for the admin card. */
export async function demoStatus() {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const perCategory = await db.select({ slug: categories.slug, name: categories.name, total: count() }).from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id)).where(eq(products.isDemo, true)).groupBy(categories.slug, categories.name);
  const [demoReviews] = await db.select({ total: count() }).from(reviews).where(eq(reviews.isDemo, true));
  const [real] = await db.select({ total: count() }).from(products).where(eq(products.isDemo, false));
  return { demoProducts: perCategory.reduce((sum, row) => sum + row.total, 0), perCategory, demoReviews: demoReviews?.total ?? 0, realProducts: real?.total ?? 0 };
}

/**
 * Repeatable: a product is created only when its DEMO SKU does not exist yet, so running it twice adds nothing.
 * Real products and orders are never touched. Uses the 10 existing categories (looked up by slug, none are created).
 */
export async function seedDemo(actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const cats = await db.select({ id: categories.id, slug: categories.slug }).from(categories);
  const catId = new Map(cats.map(row => [row.slug, row.id]));
  const wanted = Array.from(new Set(DEMO_PRODUCTS.map(item => item.categorySlug)));
  const slugFor = (slug: string) => (slug === "mens-grooming" ? slugify("Men's Grooming") : slug);
  const missing = wanted.filter(slug => !catId.has(slugFor(slug)));
  if (missing.length) throw new Error(`این دسته‌بندی‌ها پیدا نشدند: ${missing.join("، ")}. دسته‌بندی‌های موجود تغییر نمی‌کنند و محصول نمونه ساخته نشد.`);

  return db.transaction(async tx => {
    const existing = await tx.select({ sku: products.sku }).from(products).where(like(products.sku, "DEMO-%"));
    const have = new Set(existing.map(row => row.sku));
    const fresh = DEMO_PRODUCTS.filter(item => !have.has(item.sku));
    if (fresh.length) {
      await tx.insert(products).values(fresh.map(item => ({
        categoryId: catId.get(slugFor(item.categorySlug))!, name: item.name, slug: `demo-${item.sku.toLowerCase()}`, brand: item.brand, sku: item.sku,
        costPrice: Math.round(item.price * 0.6), sellingPrice: item.price, quantityInStock: item.stock, minimumStockLevel: 5, status: "active" as const,
        shortDescription: item.short, description: item.description, specifications: item.specs, isDemo: true,
      })));
      const ids = await tx.select({ id: products.id, sku: products.sku }).from(products).where(inArray(products.sku, fresh.map(item => item.sku)));
      const idBySku = new Map(ids.map(row => [row.sku, row.id]));
      await tx.insert(productImages).values(fresh.map(item => ({ productId: idBySku.get(item.sku)!, url: `/demo/${item.sku}.svg`, sortOrder: 0, altText: `${item.name} (تصویر نمایشی)` })));
      const stocked = fresh.filter(item => item.stock > 0);
      if (stocked.length) await tx.insert(inventoryMovements).values(stocked.map(item => ({ productId: idBySku.get(item.sku)!, quantityChange: item.stock, reason: "Initial stock (DEMO)", reference: "demo.seed", createdByUserId: actorUserId })));
    }
    const [haveReviews] = await tx.select({ total: count() }).from(reviews).where(eq(reviews.isDemo, true));
    let reviewsCreated = 0;
    if (!haveReviews?.total) {
      await tx.insert(reviews).values(DEMO_REVIEWS.map(item => ({ ...item, isDemo: true })));
      reviewsCreated = DEMO_REVIEWS.length;
    }
    await tx.insert(auditLogs).values({ actorUserId, action: "demo.seed", entityType: "demo", details: JSON.stringify({ created: fresh.length, reviewsCreated }) });
    return { created: fresh.length, alreadyThere: DEMO_PRODUCTS.length - fresh.length, reviewsCreated };
  });
}

/** Removes demo products nobody ordered; the few that appear on a real order are archived instead of deleted. */
export async function removeDemo(actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db.transaction(async tx => {
    const demo = await tx.select({ id: products.id }).from(products).where(eq(products.isDemo, true));
    const ids = demo.map(row => row.id);
    let deleted = 0; let archived = 0;
    if (ids.length) {
      const ordered = await tx.selectDistinct({ productId: orderItems.productId }).from(orderItems).where(inArray(orderItems.productId, ids));
      const keep = new Set(ordered.map(row => row.productId));
      const removable = ids.filter(id => !keep.has(id));
      if (keep.size) { await tx.update(products).set({ status: "archived" }).where(inArray(products.id, Array.from(keep))); archived = keep.size; }
      if (removable.length) {
        await tx.delete(productImages).where(inArray(productImages.productId, removable));
        await tx.delete(inventoryMovements).where(inArray(inventoryMovements.productId, removable));
        await tx.delete(inventoryBatches).where(inArray(inventoryBatches.productId, removable));
        await tx.delete(products).where(inArray(products.id, removable));
        deleted = removable.length;
      }
    }
    await tx.delete(reviews).where(eq(reviews.isDemo, true));
    await tx.insert(auditLogs).values({ actorUserId, action: "demo.remove", entityType: "demo", details: JSON.stringify({ deleted, archived }) });
    return { deleted, archived };
  });
}

export async function listPublishedReviews() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reviews).where(eq(reviews.status, "published")).orderBy(asc(reviews.sortOrder), asc(reviews.id)).limit(12);
}

export async function listAllReviews() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reviews).orderBy(asc(reviews.sortOrder), asc(reviews.id)).limit(100);
}

export async function addReview(input: { displayName: string; rating: number; body: string }, actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    await tx.insert(reviews).values({ ...input, isDemo: false, sortOrder: 100 });
    await tx.insert(auditLogs).values({ actorUserId, action: "review.add", entityType: "review", details: input.displayName });
  });
}

export async function setReviewStatus(id: number, status: "published" | "hidden", actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    await tx.update(reviews).set({ status }).where(eq(reviews.id, id));
    await tx.insert(auditLogs).values({ actorUserId, action: "review.status", entityType: "review", entityId: String(id), details: status });
  });
}

export async function deleteReview(id: number, actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    await tx.delete(reviews).where(eq(reviews.id, id));
    await tx.insert(auditLogs).values({ actorUserId, action: "review.delete", entityType: "review", entityId: String(id) });
  });
}

