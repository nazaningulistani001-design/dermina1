import { beforeAll, afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { readStagingConfig } from "./stagingSafety";

const staging = readStagingConfig();
let db: any;
let app: any;
let tables: any;
let sequence = 0;
const fixtures = { products: [] as number[], zones: [] as number[], orders: [] as number[], customers: [] as number[] };

describe.skipIf(!staging)("real MySQL staging integration", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = staging!.url;
    process.env.MANUS_JWT_SECRET = process.env.MANUS_JWT_SECRET || "dermina-staging-test-secret";
    [app, tables] = await Promise.all([import("./db"), import("../drizzle/schema")]);
    db = await app.getDb();
    if (!db) throw new Error("Staging database connection could not be created");
    await db.insert(tables.storeSettings).values({ settingKey: "payment_methods", settingValue: "Cash on delivery, Manual payment confirmation" }).onDuplicateKeyUpdate({ set: { settingValue: "Cash on delivery, Manual payment confirmation" } });
  });

  afterEach(async () => {
    for (const orderId of fixtures.orders.splice(0)) {
      for (const item of await db.select().from(tables.orderItems).where(eq(tables.orderItems.orderId, orderId))) await db.delete(tables.orderAllocations).where(eq(tables.orderAllocations.orderItemId, item.id));
      await db.delete(tables.payments).where(eq(tables.payments.orderId, orderId));
      await db.delete(tables.orderItems).where(eq(tables.orderItems.orderId, orderId));
      await db.delete(tables.auditLogs).where(eq(tables.auditLogs.entityId, String(orderId)));
      await db.delete(tables.orders).where(eq(tables.orders.id, orderId));
    }
    for (const customerId of fixtures.customers.splice(0)) await db.delete(tables.customers).where(eq(tables.customers.id, customerId));
    for (const productId of fixtures.products.splice(0)) {
      const batches = await db.select().from(tables.inventoryBatches).where(eq(tables.inventoryBatches.productId, productId));
      for (const batch of batches) {
        await db.delete(tables.supplierLedger).where(eq(tables.supplierLedger.batchId, batch.id));
        await db.delete(tables.orderAllocations).where(eq(tables.orderAllocations.batchId, batch.id));
        await db.delete(tables.inventoryBatches).where(eq(tables.inventoryBatches.id, batch.id));
      }
      await db.delete(tables.inventoryMovements).where(eq(tables.inventoryMovements.productId, productId));
      await db.delete(tables.productImages).where(eq(tables.productImages.productId, productId));
      await db.delete(tables.auditLogs).where(eq(tables.auditLogs.entityId, String(productId)));
      await db.delete(tables.products).where(eq(tables.products.id, productId));
    }
    for (const zoneId of fixtures.zones.splice(0)) await db.delete(tables.deliveryZones).where(eq(tables.deliveryZones.id, zoneId));
  });

  async function product(stock = 10) {
    sequence += 1;
    const suffix = `${Date.now()}_${sequence}`;
    const [row] = await db.insert(tables.products).values({ name: `Staging product ${suffix}`, slug: `staging-product-${suffix}`, sku: `STAGING-${suffix}`, sellingPrice: 100, quantityInStock: stock, status: "active" }).$returningId();
    fixtures.products.push(row.id);
    return row.id as number;
  }

  async function zone(active = true) {
    const [row] = await db.insert(tables.deliveryZones).values({ name: `Staging zone ${Date.now()}_${sequence}`, fee: 25, isActive: active }).$returningId();
    fixtures.zones.push(row.id);
    return row.id as number;
  }

  function orderInput(productId: number, zoneId: number, requestKey: string, paymentMethod = "Cash on delivery") {
    return { checkoutRequestKey: requestKey, customer: { name: "Staging Test Customer", phone: `+937000${Date.now()}${sequence}` }, deliveryArea: "Staging area", deliveryAddress: "Staging address", deliveryZoneId: zoneId, paymentMethod, items: [{ productId, quantity: 1 }] };
  }

  async function findOrder(requestKey: string) {
    const row = (await db.select().from(tables.orders).where(eq(tables.orders.checkoutRequestKey, requestKey)).limit(1))[0];
    if (row) {
      fixtures.orders.push(row.id);
      if (row.customerId) fixtures.customers.push(row.customerId);
    }
    return row;
  }

  it("rejects missing or inactive delivery zones", async () => {
    const productId = await product();
    const activeZoneId = await zone(false);
    await expect(app.createOrder({ ...orderInput(productId, activeZoneId, `staging-zone-${Date.now()}`), deliveryZoneId: undefined })).rejects.toThrow();
    await expect(app.createOrder(orderInput(productId, activeZoneId, `staging-zone-inactive-${Date.now()}`))).rejects.toThrow();
    const row = (await db.select({ quantityInStock: tables.products.quantityInStock }).from(tables.products).where(eq(tables.products.id, productId)))[0];
    expect(row.quantityInStock).toBe(10);
  });

  it("rejects unsupported payment methods", async () => {
    const productId = await product();
    const zoneId = await zone();
    await expect(app.createOrder(orderInput(productId, zoneId, `staging-payment-${Date.now()}`, "Unsupported staging method"))).rejects.toThrow();
    const row = (await db.select({ quantityInStock: tables.products.quantityInStock }).from(tables.products).where(eq(tables.products.id, productId)))[0];
    expect(row.quantityInStock).toBe(10);
  });

  it("records the exact inventory movement for a product stock update", async () => {
    const productId = await product(10);
    await app.updateProduct(productId, { quantityInStock: 13 });
    const row = (await db.select({ quantityInStock: tables.products.quantityInStock }).from(tables.products).where(eq(tables.products.id, productId)))[0];
    const movements = await db.select().from(tables.inventoryMovements).where(eq(tables.inventoryMovements.productId, productId));
    expect(row.quantityInStock).toBe(13);
    expect(movements).toHaveLength(1);
    expect(movements[0].quantityChange).toBe(3);
    expect(movements[0].reference).toBe("product.update");
  });

  it("does not lose concurrent absolute stock updates or their movement deltas", async () => {
    const productId = await product(10);
    const results = await Promise.allSettled([app.updateProduct(productId, { quantityInStock: 11 }), app.updateProduct(productId, { quantityInStock: 12 })]);
    expect(results.some(result => result.status === "fulfilled")).toBe(true);
    const row = (await db.select({ quantityInStock: tables.products.quantityInStock }).from(tables.products).where(eq(tables.products.id, productId)))[0];
    const movements = await db.select().from(tables.inventoryMovements).where(eq(tables.inventoryMovements.productId, productId));
    const movementTotal = movements.reduce((sum: number, movement: any) => sum + movement.quantityChange, 0);
    expect(row.quantityInStock - 10).toBe(movementTotal);
    expect([11, 12]).toContain(row.quantityInStock);
  });

  it("restores cancellation stock only once under concurrent cancellation", async () => {
    const productId = await product(10);
    const zoneId = await zone();
    const requestKey = `staging-cancel-${Date.now()}`;
    await app.createOrder(orderInput(productId, zoneId, requestKey));
    const order = await findOrder(requestKey);
    const results = await Promise.allSettled([app.updateOrder(order.id, { status: "cancelled" }), app.updateOrder(order.id, { status: "cancelled" })]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    const row = (await db.select({ quantityInStock: tables.products.quantityInStock }).from(tables.products).where(eq(tables.products.id, productId)))[0];
    const movements = await db.select().from(tables.inventoryMovements).where(eq(tables.inventoryMovements.productId, productId));
    expect(row.quantityInStock).toBe(10);
    expect(movements.filter((movement: any) => movement.reason === "Order cancelled — stock restored")).toHaveLength(1);
  });

  it("rolls back order and inventory changes when stock validation fails", async () => {
    const productId = await product(1);
    const zoneId = await zone();
    const requestKey = `staging-rollback-${Date.now()}`;
    await expect(app.createOrder({ ...orderInput(productId, zoneId, requestKey), items: [{ productId, quantity: 2 }] })).rejects.toThrow();
    const orders = await db.select().from(tables.orders).where(eq(tables.orders.checkoutRequestKey, requestKey));
    const row = (await db.select({ quantityInStock: tables.products.quantityInStock }).from(tables.products).where(eq(tables.products.id, productId)))[0];
    expect(orders).toHaveLength(0);
    expect(row.quantityInStock).toBe(1);
  });

  it("never sells the last unit twice under concurrent checkout", async () => {
    const productId = await product(1);
    const zoneId = await zone();
    const stamp = Date.now();
    const keys = [`staging-oversell-a-${stamp}`, `staging-oversell-b-${stamp}`];
    const results = await Promise.allSettled(keys.map((key, index) => app.createOrder({ ...orderInput(productId, zoneId, key), customer: { name: "Staging Test Customer", phone: `+9371${index}${stamp}` } })));
    for (const key of keys) await findOrder(key);
    const sold = await db.select().from(tables.orderItems).where(eq(tables.orderItems.productId, productId));
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(sold).toHaveLength(1);
  });

  it("completes password recovery exactly once", async () => {
    const stamp = Date.now();
    const [user] = await db.insert(tables.users).values({ openId: `staging-recovery-${stamp}` }).$returningId();
    const tokenHash = `staging-token-${stamp}`;
    try {
      await app.createRecoveryToken(user.id, tokenHash, new Date(Date.now() + 600_000));
      expect(await app.completePasswordRecovery(tokenHash, "staging-hash")).toBe(true);
      expect(await app.completePasswordRecovery(tokenHash, "staging-hash-2")).toBe(false);
    } finally {
      await db.delete(tables.recoveryTokens).where(eq(tables.recoveryTokens.userId, user.id));
      await db.delete(tables.users).where(eq(tables.users.id, user.id));
    }
  });

  it("creates one order when the same checkout request arrives twice at once", async () => {
    const productId = await product(10);
    const zoneId = await zone();
    const key = `staging-double-tap-${Date.now()}`;
    const input = orderInput(productId, zoneId, key);
    const results = await Promise.allSettled([app.createOrder(input), app.createOrder(input)]);
    await findOrder(key);
    expect(results.map(result => result.status)).toEqual(["fulfilled", "fulfilled"]);
    const orders = await db.select().from(tables.orders).where(eq(tables.orders.checkoutRequestKey, key));
    expect(orders).toHaveLength(1);
  });

  describe("suppliers and batches", () => {
    const supplierIds: number[] = [];
    let api: any;
    let key = 0;
    const requestKey = () => `staging-supplier-${Date.now()}-${++key}`;
    beforeAll(async () => { api = await import("./suppliers"); });
    afterEach(async () => {
      for (const supplierId of supplierIds) await db.delete(tables.supplierLedger).where(eq(tables.supplierLedger.supplierId, supplierId));
    });
    async function supplier() {
      const row = await api.createSupplier({ name: `Staging supplier ${Date.now()}-${++key}` });
      supplierIds.push(row.id);
      return row.id as number;
    }
    const stockOf = async (productId: number) => (await db.select().from(tables.products).where(eq(tables.products.id, productId)))[0].quantityInStock;
    const batchesOf = async (productId: number) => db.select().from(tables.inventoryBatches).where(eq(tables.inventoryBatches.productId, productId)).orderBy(tables.inventoryBatches.id);
    const balanceOf = async (supplierId: number) => (await api.supplierOverview()).suppliers.find((row: any) => row.id === supplierId).balance;

    it("receives stock once even when the request is repeated", async () => {
      const productId = await product(0);
      const supplierId = await supplier();
      const input = { supplierId, productId, quantity: 5, unitCost: 40, requestKey: requestKey() };
      await api.receiveStock(input);
      expect((await api.receiveStock(input)).duplicate).toBe(true);
      expect(await stockOf(productId)).toBe(5);
      expect(await batchesOf(productId)).toHaveLength(1);
      expect(await balanceOf(supplierId)).toBe(200);
    });

    it("sells the earliest expiry first and restores the same batches on cancel", async () => {
      const productId = await product(0);
      const supplierId = await supplier();
      const zoneId = await zone();
      await api.receiveStock({ supplierId, productId, quantity: 3, unitCost: 40, expiryDate: "2099-12-01", requestKey: requestKey() });
      await api.receiveStock({ supplierId, productId, quantity: 2, unitCost: 50, expiryDate: "2098-01-01", requestKey: requestKey() });
      const orderKey = requestKey();
      await app.createOrder({ ...orderInput(productId, zoneId, orderKey), items: [{ productId, quantity: 3 }] });
      const order = await findOrder(orderKey);
      expect((await batchesOf(productId)).map((row: any) => row.remainingQuantity)).toEqual([2, 0]);
      await app.updateOrder(order.id, { status: "cancelled" });
      expect((await batchesOf(productId)).map((row: any) => row.remainingQuantity)).toEqual([3, 2]);
      expect(await stockOf(productId)).toBe(5);
    });

    it("never sells expired batch units", async () => {
      const productId = await product(0);
      const supplierId = await supplier();
      const zoneId = await zone();
      await api.receiveStock({ supplierId, productId, quantity: 2, unitCost: 40, requestKey: requestKey() });
      await db.update(tables.inventoryBatches).set({ expiryDate: "2000-01-01" }).where(eq(tables.inventoryBatches.productId, productId));
      await expect(app.createOrder(orderInput(productId, zoneId, requestKey()))).rejects.toThrow();
      expect(await stockOf(productId)).toBe(2);
    });

    it("keeps batches within stock after a manual decrease", async () => {
      const productId = await product(1);
      const supplierId = await supplier();
      await api.receiveStock({ supplierId, productId, quantity: 4, unitCost: 10, requestKey: requestKey() });
      await app.adjustInventory(productId, -3, "damaged");
      expect((await batchesOf(productId))[0].remainingQuantity).toBe(2);
      await app.updateProduct(productId, { quantityInStock: 0 });
      expect((await batchesOf(productId))[0].remainingQuantity).toBe(0);
      expect(await balanceOf(supplierId)).toBe(40);
    });

    it("reports profit from frozen batch cost and a supplier statement", async () => {
      const reports = await import("./reports");
      const { kabulToday } = await import("./batches");
      const productId = await product(0);
      const supplierId = await supplier();
      const zoneId = await zone();
      await api.receiveStock({ supplierId, productId, quantity: 5, unitCost: 40, requestKey: requestKey() });
      const orderKey = requestKey();
      await app.createOrder({ ...orderInput(productId, zoneId, orderKey), items: [{ productId, quantity: 2 }] });
      const order = await findOrder(orderKey);
      for (const status of ["confirmed", "preparing", "ready", "out_for_delivery", "delivered"]) await app.updateOrder(order.id, { status });
      await db.update(tables.products).set({ costPrice: 999 }).where(eq(tables.products.id, productId));
      const today = kabulToday();
      const report = await reports.profitReport(today, today);
      expect(report.products.find((row: any) => row.productId === productId)).toMatchObject({ quantity: 2, revenue: 200, cost: 80, profit: 120 });
      await api.paySupplier({ supplierId, amount: 50, requestKey: requestKey() });
      expect(await reports.supplierStatement(supplierId, today, today)).toMatchObject({ opening: 0, purchases: 200, payments: 50, returns: 0, closing: 150 });
      expect(await reports.supplierStatement(supplierId, "2099-01-01", "2099-01-07")).toMatchObject({ opening: 150, closing: 150 });
      expect(() => reports.kabulRange("2026-02-02", "2026-02-01")).toThrow();
    });

    it("blocks overpayment, including two payments at once", async () => {
      const productId = await product(0);
      const supplierId = await supplier();
      await api.receiveStock({ supplierId, productId, quantity: 2, unitCost: 50, requestKey: requestKey() });
      await expect(api.paySupplier({ supplierId, amount: 101, requestKey: requestKey() })).rejects.toThrow();
      const results = await Promise.allSettled([api.paySupplier({ supplierId, amount: 80, requestKey: requestKey() }), api.paySupplier({ supplierId, amount: 80, requestKey: requestKey() })]);
      expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
      expect(await balanceOf(supplierId)).toBe(20);
    });

    it("returns unsold units and reduces stock and debt", async () => {
      const productId = await product(0);
      const supplierId = await supplier();
      await api.receiveStock({ supplierId, productId, quantity: 4, unitCost: 25, requestKey: requestKey() });
      const [batch] = await batchesOf(productId);
      await expect(api.returnToSupplier({ batchId: batch.id, quantity: 5, requestKey: requestKey() })).rejects.toThrow();
      const input = { batchId: batch.id, quantity: 3, requestKey: requestKey() };
      await api.returnToSupplier(input);
      await api.returnToSupplier(input);
      expect(await stockOf(productId)).toBe(1);
      expect(await balanceOf(supplierId)).toBe(25);
    });
  });

  it("replays checkout idempotently without a second order or stock decrement", async () => {
    const productId = await product(10);
    const zoneId = await zone();
    const requestKey = `staging-idempotency-${Date.now()}`;
    const input = orderInput(productId, zoneId, requestKey);
    const first = await app.createOrder(input);
    const second = await app.createOrder(input);
    const orders = await db.select().from(tables.orders).where(eq(tables.orders.checkoutRequestKey, requestKey));
    const row = (await db.select({ quantityInStock: tables.products.quantityInStock }).from(tables.products).where(eq(tables.products.id, productId)))[0];
    expect(second.orderNumber).toBe(first.orderNumber);
    expect(orders).toHaveLength(1);
    expect(row.quantityInStock).toBe(9);
    await findOrder(requestKey);
  });
});

if (!staging) {
  // The suite is intentionally skipped until an explicitly confirmed disposable staging URL is provided.
  console.info("[staging] MySQL integration suite skipped: DERMINA_STAGING_DATABASE_URL is not configured.");
}
