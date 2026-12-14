import { and, asc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { inventoryBatches, orderAllocations, products } from "../drizzle/schema";

/** Calendar date in Kabul as YYYY-MM-DD. A batch is sellable through its expiry date. */
export function kabulToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kabul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * First-expiry-first-out. Call inside the order transaction AFTER the product
 * stock has been decremented (that update locks the product row). Stock that was
 * entered without a batch stays sellable and simply gets no allocation.
 */
export async function allocateBatches(tx: any, item: { productId: number; productName: string; orderItemId: number; quantity: number }) {
  const today = kabulToday();
  const expired = await tx.select({ remaining: inventoryBatches.remainingQuantity }).from(inventoryBatches)
    .where(and(eq(inventoryBatches.productId, item.productId), gt(inventoryBatches.remainingQuantity, 0), lt(inventoryBatches.expiryDate, today)))
    .for("update");
  const expiredUnits = expired.reduce((total: number, row: { remaining: number }) => total + row.remaining, 0);
  const [stock] = await tx.select({ quantity: products.quantityInStock }).from(products).where(eq(products.id, item.productId)).for("update");
  if (stock.quantity < expiredUnits) throw new Error(`موجودی قابل فروش «${item.productName}» کافی نیست.`);

  const batches = await tx.select().from(inventoryBatches)
    .where(and(eq(inventoryBatches.productId, item.productId), gt(inventoryBatches.remainingQuantity, 0), sql`(${inventoryBatches.expiryDate} IS NULL OR ${inventoryBatches.expiryDate} >= ${today})`))
    .orderBy(sql`${inventoryBatches.expiryDate} IS NULL`, asc(inventoryBatches.expiryDate), asc(inventoryBatches.id))
    .for("update");
  let needed = item.quantity;
  for (const batch of batches) {
    if (needed === 0) break;
    const take = Math.min(needed, batch.remainingQuantity);
    await tx.update(inventoryBatches).set({ remainingQuantity: batch.remainingQuantity - take }).where(eq(inventoryBatches.id, batch.id));
    await tx.insert(orderAllocations).values({ orderItemId: item.orderItemId, batchId: batch.id, quantity: take, unitCost: batch.unitCost });
    needed -= take;
  }
}

/** Puts a cancelled order line back into the batches it came from, once. */
export async function releaseAllocations(tx: any, orderItemId: number) {
  const rows = await tx.select().from(orderAllocations)
    .where(and(eq(orderAllocations.orderItemId, orderItemId), isNull(orderAllocations.releasedAt)))
    .for("update");
  for (const row of rows) {
    await tx.update(inventoryBatches).set({ remainingQuantity: sql`${inventoryBatches.remainingQuantity} + ${row.quantity}` }).where(eq(inventoryBatches.id, row.batchId));
    await tx.update(orderAllocations).set({ releasedAt: new Date() }).where(eq(orderAllocations.id, row.id));
  }
}

/**
 * After a manual stock decrease (damage, loss, correction) batches may not hold
 * more units than the shelf. Unbatched stock absorbs the loss first; the rest is
 * taken from the earliest expiry. The supplier debt is unchanged: lost goods are
 * still payable. Call with the product row already locked.
 */
export async function trimBatchesToStock(tx: any, productId: number) {
  const [stock] = await tx.select({ quantity: products.quantityInStock }).from(products).where(eq(products.id, productId)).for("update");
  const batches = await tx.select().from(inventoryBatches)
    .where(and(eq(inventoryBatches.productId, productId), gt(inventoryBatches.remainingQuantity, 0)))
    .orderBy(sql`${inventoryBatches.expiryDate} IS NULL`, asc(inventoryBatches.expiryDate), asc(inventoryBatches.id))
    .for("update");
  let excess = batches.reduce((total: number, row: { remainingQuantity: number }) => total + row.remainingQuantity, 0) - stock.quantity;
  for (const batch of batches) {
    if (excess <= 0) break;
    const take = Math.min(excess, batch.remainingQuantity);
    await tx.update(inventoryBatches).set({ remainingQuantity: batch.remainingQuantity - take }).where(eq(inventoryBatches.id, batch.id));
    excess -= take;
  }
}
