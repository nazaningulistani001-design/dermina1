import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import http from "node:http";
import { eq, like } from "drizzle-orm";
import { readStagingConfig } from "./stagingSafety";

const staging = readStagingConfig();
const FAKE_TOKEN = "123456:FAKE-TOKEN-FOR-TEST";

describe.skipIf(!staging)("order notification (Telegram, mock server) on real MySQL staging", () => {
  let app: any; let n: any; let t: any; let db: any; let productId: number; let zoneId: number;
  let server: http.Server; let base = ""; let mode: "ok" | "error" | "hang" = "ok";
  const received: Array<{ url: string; body: any }> = [];
  const tag = `N${Date.now().toString(36).toUpperCase()}`;
  const key = () => `${tag}-${Math.random().toString(36).slice(2)}-${"x".repeat(20)}`;

  beforeAll(async () => {
    process.env.DATABASE_URL = staging!.url;
    process.env.MANUS_JWT_SECRET = process.env.MANUS_JWT_SECRET || "dermina-staging-test-secret";
    [app, n, t] = await Promise.all([import("./db"), import("./notify"), import("../drizzle/schema")]);
    db = await app.getDb();
    await app.ensureDefaults();
    await db.insert(t.storeSettings).values({ settingKey: "payment_methods", settingValue: "Cash on delivery" }).onDuplicateKeyUpdate({ set: { settingValue: "Cash on delivery" } });
    const [cat] = await db.select().from(t.categories).limit(1);
    const [p] = await db.insert(t.products).values({ categoryId: cat.id, name: `كرم اعلان ${tag}`, slug: `notify-${tag.toLowerCase()}`, brand: "برند تست", sku: `NTF-${tag}`, costPrice: 400, sellingPrice: 1000, quantityInStock: 50, minimumStockLevel: 1, status: "active", description: "توضیح" }).$returningId();
    productId = p.id;
    const [z] = await db.insert(t.deliveryZones).values({ name: `منطقه ${tag}`, fee: 100, isActive: true }).$returningId(); zoneId = z.id;
    server = http.createServer((req, res) => {
      let raw = ""; req.on("data", c => raw += c);
      req.on("end", () => {
        received.push({ url: req.url ?? "", body: JSON.parse(raw || "{}") });
        if (mode === "hang") return; // never answer
        res.statusCode = mode === "error" ? 500 : 200; res.setHeader("content-type", "application/json"); res.end('{"ok":true}');
      });
    });
    await new Promise<void>(r => server.listen(0, "127.0.0.1", () => r()));
    base = `http://127.0.0.1:${(server.address() as any).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections?.(); await new Promise(r => server.close(r));
    const orders = await db.select().from(t.orders).where(like(t.orders.checkoutRequestKey, `${tag}%`));
    for (const o of orders) {
      await db.delete(t.orderNotifications).where(eq(t.orderNotifications.orderNumber, o.orderNumber));
      for (const item of await db.select().from(t.orderItems).where(eq(t.orderItems.orderId, o.id))) await db.delete(t.orderAllocations).where(eq(t.orderAllocations.orderItemId, item.id));
      await db.delete(t.payments).where(eq(t.payments.orderId, o.id));
      await db.delete(t.orderItems).where(eq(t.orderItems.orderId, o.id));
      await db.delete(t.orders).where(eq(t.orders.id, o.id));
    }
    await db.delete(t.orderNotifications).where(like(t.orderNotifications.orderNumber, `${tag}%`));
    await db.delete(t.inventoryMovements).where(eq(t.inventoryMovements.productId, productId));
    await db.delete(t.products).where(eq(t.products.id, productId));
    await db.delete(t.deliveryZones).where(eq(t.deliveryZones.id, zoneId));
    delete process.env.TELEGRAM_BOT_TOKEN; delete process.env.TELEGRAM_CHAT_ID;
  });

  const rows = (orderNumber: string) => db.select().from(t.orderNotifications).where(eq(t.orderNotifications.orderNumber, orderNumber));

  it("message holds order number, total and count but no personal data", () => {
    const text = n.formatOrderMessage({ orderNumber: "DRM-X", total: 12500, itemCount: 3 });
    expect(text).toContain("DRM-X"); expect(text).toContain("12,500"); expect(text).toContain("3");
  });

  it("is skipped and recorded when token or chat id is missing", async () => {
    delete process.env.TELEGRAM_BOT_TOKEN; delete process.env.TELEGRAM_CHAT_ID;
    const before = received.length;
    expect(await n.notifyNewOrder({ orderNumber: `${tag}-SKIP`, total: 1, itemCount: 1 }, { apiBase: base })).toBe("skipped");
    expect(received.length).toBe(before);
    expect((await rows(`${tag}-SKIP`))[0].notifyStatus).toBe("skipped");
  });

  it("sends once for a new order, never for an idempotent replay, and leaks no customer data or token", async () => {
    process.env.TELEGRAM_BOT_TOKEN = FAKE_TOKEN; process.env.TELEGRAM_CHAT_ID = "8703578885"; mode = "ok";
    const input = { checkoutRequestKey: key(), customer: { name: "مشتری محرمانه", phone: "0799123456" }, deliveryArea: "ناحیه محرمانه", deliveryAddress: "آدرس محرمانه ۱۲۳", deliveryZoneId: zoneId, paymentMethod: "Cash on delivery", items: [{ productId, quantity: 2 }] };
    const first = await app.createOrder(input);
    expect(first.isNew).toBe(true);
    const replay = await app.createOrder(input);
    expect(replay.isNew).toBeUndefined();
    const result = await n.notifyNewOrder({ orderNumber: first.orderNumber, total: first.total, itemCount: 2 }, { apiBase: base });
    expect(result).toBe("sent");
    const call = received[received.length - 1];
    expect(call.url).toBe(`/bot${FAKE_TOKEN}/sendMessage`);
    expect(call.body.chat_id).toBe("8703578885");
    expect(call.body.text).toContain(first.orderNumber);
    expect(call.body.text).toContain("2,100");
    for (const secret of ["مشتری محرمانه", "0799123456", "ناحیه محرمانه", "آدرس محرمانه"]) expect(call.body.text).not.toContain(secret);
    const saved = await rows(first.orderNumber);
    expect(saved.length).toBe(1); expect(saved[0].notifyStatus).toBe("sent");
    expect(JSON.stringify(saved)).not.toContain(FAKE_TOKEN);
  });

  it("a failing Telegram never throws and is recorded as failed without the token", async () => {
    process.env.TELEGRAM_BOT_TOKEN = FAKE_TOKEN; process.env.TELEGRAM_CHAT_ID = "8703578885"; mode = "error";
    expect(await n.notifyNewOrder({ orderNumber: `${tag}-E500`, total: 5, itemCount: 1 }, { apiBase: base })).toBe("failed");
    const r = await rows(`${tag}-E500`); expect(r[0].notifyStatus).toBe("failed"); expect(r[0].detail).toBe("http_500");
    expect(await n.notifyNewOrder({ orderNumber: `${tag}-NET`, total: 5, itemCount: 1 }, { apiBase: "http://127.0.0.1:1" })).toBe("failed");
    const r2 = await rows(`${tag}-NET`); expect(r2[0].detail).toBe("network"); expect(JSON.stringify(r2)).not.toContain(FAKE_TOKEN);
  });

  it("times out instead of hanging the checkout", async () => {
    process.env.TELEGRAM_BOT_TOKEN = FAKE_TOKEN; process.env.TELEGRAM_CHAT_ID = "8703578885"; mode = "hang";
    const started = Date.now();
    expect(await n.notifyNewOrder({ orderNumber: `${tag}-HANG`, total: 5, itemCount: 1 }, { apiBase: base, timeoutMs: 300 })).toBe("failed");
    expect(Date.now() - started).toBeLessThan(3000);
    expect((await rows(`${tag}-HANG`))[0].detail).toBe("timeout");
  });

  it("checkout through the real router notifies once, hides isNew, and survives a Telegram outage", async () => {
    process.env.TELEGRAM_BOT_TOKEN = FAKE_TOKEN; process.env.TELEGRAM_CHAT_ID = "8703578885";
    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller({ req: { headers: {}, ip: `10.9.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200)}`, get: () => undefined } as any, res: {} as any, user: null });
    const calls: string[] = [];
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation((async (url: any) => { calls.push(String(url)); return new Response('{"ok":true}', { status: 200 }); }) as any);
    const input = { checkoutRequestKey: key(), customer: { name: "مشتری", phone: "0799000111" }, deliveryArea: "ناحیه", deliveryAddress: "آدرس تست طولانی", deliveryZoneId: zoneId, paymentMethod: "Cash on delivery", items: [{ productId, quantity: 1 }] };
    const first = await caller.orders.create(input);
    expect((first as any).isNew).toBeUndefined();
    await caller.orders.create(input);
    expect(calls.filter(u => u.startsWith("https://api.telegram.org/bot")).length).toBe(1);
    spy.mockImplementation((async () => { throw new Error(`boom ${FAKE_TOKEN}`); }) as any);
    const second = await caller.orders.create({ ...input, checkoutRequestKey: key() });
    expect(second.orderNumber).toMatch(/^DRM-/);
    const saved = await rows(second.orderNumber);
    expect(saved[0].notifyStatus).toBe("failed"); expect(JSON.stringify(saved)).not.toContain(FAKE_TOKEN);
    spy.mockRestore();
  });
});
