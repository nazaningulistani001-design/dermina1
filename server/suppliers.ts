import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { auditLogs, inventoryBatches, inventoryMovements, products, supplierLedger, suppliers } from "../drizzle/schema";
import { getDb } from "./db";
import { kabulToday } from "./batches";

const MAX_AMOUNT = 2_000_000_000;

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db;
}

/** A repeated requestKey (double tap, retry on a weak connection) must not post twice. */
function isDuplicateRequest(error: unknown): boolean {
  const e = error as { code?: string; message?: string; cause?: { code?: string; message?: string } } | null;
  const code = e?.code ?? e?.cause?.code;
  const message = `${e?.cause?.message ?? ""} ${e?.message ?? ""}`;
  return code === "ER_DUP_ENTRY" && message.includes("supplier_ledger_request_idx");
}

async function once(run: () => Promise<unknown>) {
  try {
    await run();
    return { success: true, duplicate: false };
  } catch (error) {
    if (isDuplicateRequest(error)) return { success: true, duplicate: true };
    throw error;
  }
}

async function balanceOf(executor: any, supplierId: number): Promise<number> {
  const [row] = await executor.select({ balance: sql<string>`COALESCE(SUM(${supplierLedger.amount}), 0)` }).from(supplierLedger).where(eq(supplierLedger.supplierId, supplierId)).for("update");
  return Number(row.balance);
}

export async function createSupplier(input: { name: string; phone?: string; terms?: string }, actorUserId?: number) {
  const db = await requireDb();
  return db.transaction(async tx => {
    const existing = (await tx.select({ id: suppliers.id }).from(suppliers).where(eq(suppliers.name, input.name)).limit(1))[0];
    if (existing) throw new Error("تأمین‌کننده‌ای با این نام ثبت شده است.");
    const [row] = await tx.insert(suppliers).values(input).$returningId();
    await tx.insert(auditLogs).values({ actorUserId, action: "supplier.create", entityType: "supplier", entityId: String(row.id) });
    return { id: row.id };
  });
}

export async function receiveStock(input: { supplierId: number; productId: number; quantity: number; unitCost: number; batchCode?: string; expiryDate?: string | null; requestKey: string }, actorUserId?: number) {
  const db = await requireDb();
  const amount = input.quantity * input.unitCost;
  if (amount > MAX_AMOUNT) throw new Error("مبلغ خرید بیش از حد مجاز است.");
  if (input.expiryDate && input.expiryDate < kabulToday()) throw new Error("کالای تاریخ‌گذشته قابل دریافت نیست.");
  return once(() => db.transaction(async tx => {
    const supplier = (await tx.select().from(suppliers).where(eq(suppliers.id, input.supplierId)).for("update"))[0];
    if (!supplier || !supplier.isActive) throw new Error("تأمین‌کننده فعال پیدا نشد.");
    const product = (await tx.select({ id: products.id }).from(products).where(eq(products.id, input.productId)).for("update"))[0];
    if (!product) throw new Error("محصول پیدا نشد.");
    const [batch] = await tx.insert(inventoryBatches).values({ supplierId: input.supplierId, productId: input.productId, batchCode: input.batchCode || null, expiryDate: input.expiryDate || null, unitCost: input.unitCost, receivedQuantity: input.quantity, remainingQuantity: input.quantity }).$returningId();
    await tx.insert(supplierLedger).values({ supplierId: input.supplierId, batchId: batch.id, type: "purchase", amount, requestKey: input.requestKey, createdByUserId: actorUserId });
    await tx.update(products).set({ quantityInStock: sql`${products.quantityInStock} + ${input.quantity}`, costPrice: input.unitCost }).where(eq(products.id, input.productId));
    await tx.insert(inventoryMovements).values({ productId: input.productId, quantityChange: input.quantity, reason: "Supplier receipt", reference: `batch:${batch.id}`, createdByUserId: actorUserId });
    await tx.insert(auditLogs).values({ actorUserId, action: "supplier.receive", entityType: "inventory_batch", entityId: String(batch.id), details: JSON.stringify(input) });
  }));
}

export async function paySupplier(input: { supplierId: number; amount: number; note?: string; requestKey: string }, actorUserId?: number) {
  const db = await requireDb();
  return once(() => db.transaction(async tx => {
    const supplier = (await tx.select({ id: suppliers.id }).from(suppliers).where(eq(suppliers.id, input.supplierId)).for("update"))[0];
    if (!supplier) throw new Error("تأمین‌کننده پیدا نشد.");
    const done = (await tx.select({ id: supplierLedger.id }).from(supplierLedger).where(eq(supplierLedger.requestKey, input.requestKey)).limit(1))[0];
    if (done) return;
    if (input.amount > await balanceOf(tx, input.supplierId)) throw new Error("مبلغ پرداخت بیشتر از بدهی فعلی است.");
    await tx.insert(supplierLedger).values({ supplierId: input.supplierId, type: "payment", amount: -input.amount, note: input.note, requestKey: input.requestKey, createdByUserId: actorUserId });
    await tx.insert(auditLogs).values({ actorUserId, action: "supplier.payment", entityType: "supplier", entityId: String(input.supplierId), details: JSON.stringify(input) });
  }));
}

export async function returnToSupplier(input: { batchId: number; quantity: number; note?: string; requestKey: string }, actorUserId?: number) {
  const db = await requireDb();
  const known = (await db.select().from(inventoryBatches).where(eq(inventoryBatches.id, input.batchId)).limit(1))[0];
  if (!known) throw new Error("Batch پیدا نشد.");
  return once(() => db.transaction(async tx => {
    // Lock order: product first, then batch (same order as checkout).
    const product = (await tx.select().from(products).where(eq(products.id, known.productId)).for("update"))[0];
    const done = (await tx.select({ id: supplierLedger.id }).from(supplierLedger).where(eq(supplierLedger.requestKey, input.requestKey)).for("update"))[0];
    if (done) return;
    const batch = (await tx.select().from(inventoryBatches).where(eq(inventoryBatches.id, input.batchId)).for("update"))[0];
    if (input.quantity > batch.remainingQuantity) throw new Error("تعداد مرجوعی بیشتر از باقی‌مانده این Batch است.");
    if (input.quantity > product.quantityInStock) throw new Error("تعداد مرجوعی بیشتر از موجودی انبار است.");
    await tx.update(inventoryBatches).set({ remainingQuantity: batch.remainingQuantity - input.quantity }).where(eq(inventoryBatches.id, batch.id));
    await tx.update(products).set({ quantityInStock: product.quantityInStock - input.quantity }).where(eq(products.id, product.id));
    await tx.insert(supplierLedger).values({ supplierId: batch.supplierId, batchId: batch.id, type: "return", amount: -input.quantity * batch.unitCost, note: input.note, requestKey: input.requestKey, createdByUserId: actorUserId });
    await tx.insert(inventoryMovements).values({ productId: product.id, quantityChange: -input.quantity, reason: "Returned to supplier", reference: `batch:${batch.id}`, createdByUserId: actorUserId });
    await tx.insert(auditLogs).values({ actorUserId, action: "supplier.return", entityType: "inventory_batch", entityId: String(batch.id), details: JSON.stringify(input) });
  }));
}

export async function supplierOverview() {
  const db = await requireDb();
  const [list, totals, batches, productList, ledger] = await Promise.all([
    db.select().from(suppliers).orderBy(asc(suppliers.name)),
    db.select({ supplierId: supplierLedger.supplierId, balance: sql<string>`SUM(${supplierLedger.amount})` }).from(supplierLedger).groupBy(supplierLedger.supplierId),
    db.select({ batch: inventoryBatches, productName: products.name, supplierName: suppliers.name }).from(inventoryBatches).innerJoin(products, eq(inventoryBatches.productId, products.id)).innerJoin(suppliers, eq(inventoryBatches.supplierId, suppliers.id)).where(gt(inventoryBatches.remainingQuantity, 0)).orderBy(sql`${inventoryBatches.expiryDate} IS NULL`, asc(inventoryBatches.expiryDate)).limit(200),
    db.select({ id: products.id, name: products.name, sku: products.sku }).from(products).orderBy(asc(products.name)),
    db.select({ entry: supplierLedger, supplierName: suppliers.name }).from(supplierLedger).innerJoin(suppliers, eq(supplierLedger.supplierId, suppliers.id)).orderBy(desc(supplierLedger.id)).limit(30),
  ]);
  const balances = new Map(totals.map(row => [row.supplierId, Number(row.balance)]));
  return {
    today: kabulToday(),
    suppliers: list.map(supplier => ({ ...supplier, balance: balances.get(supplier.id) ?? 0 })),
    batches,
    products: productList,
    ledger,
  };
}
