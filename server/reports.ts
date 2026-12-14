import { and, asc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { inventoryBatches, orderAllocations, orderItems, orders, products, supplierLedger, suppliers } from "../drizzle/schema";
import { getDb } from "./db";

/** Kabul has a fixed +04:30 offset (no daylight saving). */
export function kabulRange(from: string, to: string): { start: Date; end: Date } {
  const start = new Date(`${from}T00:00:00+04:30`);
  const end = new Date(new Date(`${to}T00:00:00+04:30`).getTime() + 86_400_000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw new Error("بازهٔ تاریخ معتبر نیست.");
  return { start, end };
}

/**
 * Gross profit of orders PLACED in the range that are delivered now. Units sold
 * from a batch use the frozen batch cost; other units use the product's current
 * cost price and are counted in `estimatedUnits`.
 */
export async function profitReport(from: string, to: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const { start, end } = kabulRange(from, to);
  const delivered = and(eq(orders.status, "delivered"), gte(orders.createdAt, start), lt(orders.createdAt, end));

  const [orderTotals] = await db.select({
    count: sql<string>`COUNT(*)`,
    deliveryFees: sql<string>`COALESCE(SUM(${orders.deliveryFee}), 0)`,
  }).from(orders).where(delivered);
  const items = await db.select({ id: orderItems.id, productId: orderItems.productId, name: orderItems.productName, quantity: orderItems.quantity, revenue: orderItems.lineTotal, currentCost: products.costPrice })
    .from(orderItems).innerJoin(orders, eq(orderItems.orderId, orders.id)).innerJoin(products, eq(orderItems.productId, products.id)).where(delivered);
  const allocations = items.length
    ? await db.select().from(orderAllocations).where(and(inArray(orderAllocations.orderItemId, items.map(item => item.id)), isNull(orderAllocations.releasedAt)))
    : [];
  const byItem = new Map<number, { units: number; cost: number }>();
  for (const row of allocations) {
    const total = byItem.get(row.orderItemId) ?? { units: 0, cost: 0 };
    byItem.set(row.orderItemId, { units: total.units + row.quantity, cost: total.cost + row.quantity * row.unitCost });
  }

  const perProduct = new Map<number, { productId: number; name: string; quantity: number; revenue: number; cost: number; profit: number }>();
  let estimatedUnits = 0;
  for (const item of items) {
    const known = byItem.get(item.id) ?? { units: 0, cost: 0 };
    const unbatched = item.quantity - known.units;
    estimatedUnits += unbatched;
    const cost = known.cost + unbatched * item.currentCost;
    const row = perProduct.get(item.productId) ?? { productId: item.productId, name: item.name, quantity: 0, revenue: 0, cost: 0, profit: 0 };
    row.quantity += item.quantity;
    row.revenue += item.revenue;
    row.cost += cost;
    row.profit = row.revenue - row.cost;
    perProduct.set(item.productId, row);
  }
  const list = Array.from(perProduct.values()).sort((a, b) => b.profit - a.profit);
  const revenue = list.reduce((total, row) => total + row.revenue, 0);
  const cost = list.reduce((total, row) => total + row.cost, 0);
  return { from, to, orders: Number(orderTotals.count), revenue, cost, grossProfit: revenue - cost, deliveryFees: Number(orderTotals.deliveryFees), estimatedUnits, products: list };
}

export async function supplierStatement(supplierId: number, from: string, to: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const { start, end } = kabulRange(from, to);
  const supplier = (await db.select().from(suppliers).where(eq(suppliers.id, supplierId)).limit(1))[0];
  if (!supplier) throw new Error("تأمین‌کننده پیدا نشد.");
  const [before] = await db.select({ balance: sql<string>`COALESCE(SUM(${supplierLedger.amount}), 0)` }).from(supplierLedger)
    .where(and(eq(supplierLedger.supplierId, supplierId), lt(supplierLedger.createdAt, start)));
  const entries = await db.select({ entry: supplierLedger, productName: products.name }).from(supplierLedger)
    .leftJoin(inventoryBatches, eq(supplierLedger.batchId, inventoryBatches.id))
    .leftJoin(products, eq(inventoryBatches.productId, products.id))
    .where(and(eq(supplierLedger.supplierId, supplierId), gte(supplierLedger.createdAt, start), lt(supplierLedger.createdAt, end)))
    .orderBy(asc(supplierLedger.id));
  const total = (type: "purchase" | "payment" | "return") => entries.reduce((sum, row) => sum + (row.entry.type === type ? Math.abs(row.entry.amount) : 0), 0);
  const opening = Number(before.balance);
  const closing = entries.reduce((sum, row) => sum + row.entry.amount, opening);
  return { supplierName: supplier.name, from, to, opening, purchases: total("purchase"), payments: total("payment"), returns: total("return"), closing, entries };
}
