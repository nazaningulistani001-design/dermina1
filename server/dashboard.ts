import { and, asc, count, eq, gt, gte, isNotNull, lte, sql } from "drizzle-orm";
import { inventoryBatches, orders, products, supplierLedger } from "../drizzle/schema";
import { kabulToday } from "./batches";
import { getDb } from "./db";
import { kabulRange, profitReport } from "./reports";

const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Real figures for the admin overview. "Sales" means delivered orders, by the day they were placed (Kabul time). */
export async function dashboardInsights(now: Date = new Date()) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const today = kabulToday(now);
  const monthStart = `${today.slice(0, 8)}01`;
  const firstDay = addDays(today, -29);
  const { start } = kabulRange(firstDay < monthStart ? firstDay : monthStart, today);

  const [delivered, statusRows, stock, payable, lowStock, expiring, profit] = await Promise.all([
    db.select({ createdAt: orders.createdAt, total: orders.total }).from(orders).where(and(eq(orders.status, "delivered"), gte(orders.createdAt, start))),
    db.select({ status: orders.status, value: count() }).from(orders).groupBy(orders.status),
    db.select({ value: sql<string>`COALESCE(SUM(${products.quantityInStock} * ${products.costPrice}), 0)` }).from(products),
    db.select({ value: sql<string>`COALESCE(SUM(${supplierLedger.amount}), 0)` }).from(supplierLedger),
    db.select({ id: products.id, name: products.name, quantity: products.quantityInStock, minimum: products.minimumStockLevel }).from(products)
      .where(and(eq(products.status, "active"), sql`${products.quantityInStock} <= ${products.minimumStockLevel}`))
      .orderBy(asc(products.quantityInStock)).limit(5),
    db.select({ id: inventoryBatches.id, name: products.name, expiryDate: inventoryBatches.expiryDate, quantity: inventoryBatches.remainingQuantity })
      .from(inventoryBatches).innerJoin(products, eq(inventoryBatches.productId, products.id))
      .where(and(gt(inventoryBatches.remainingQuantity, 0), isNotNull(inventoryBatches.expiryDate), lte(inventoryBatches.expiryDate, addDays(today, 90))))
      .orderBy(asc(inventoryBatches.expiryDate)).limit(5),
    profitReport(monthStart, today),
  ]);

  const byDay = new Map<string, number>();
  for (const order of delivered) {
    const day = kabulToday(order.createdAt);
    byDay.set(day, (byDay.get(day) ?? 0) + order.total);
  }
  const trend = Array.from({ length: 30 }, (_, index) => {
    const day = addDays(firstDay, index);
    return { day, total: byDay.get(day) ?? 0 };
  });
  const monthSales = Array.from(byDay.entries()).filter(([day]) => day >= monthStart).reduce((sum, [, total]) => sum + total, 0);

  return {
    today,
    todaySales: byDay.get(today) ?? 0,
    monthSales,
    monthProfit: profit.grossProfit,
    stockValue: Number(stock[0]?.value ?? 0),
    supplierPayable: Number(payable[0]?.value ?? 0),
    statuses: statusRows.map(row => ({ status: row.status, value: Number(row.value) })),
    trend,
    lowStock,
    expiring: expiring.map(row => ({ ...row, daysLeft: Math.round((Date.parse(row.expiryDate!) - Date.parse(today)) / 86_400_000) })),
  };
}
