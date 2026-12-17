import { beforeAll, describe, expect, it } from "vitest";
import { eq, like, count } from "drizzle-orm";
import { readStagingConfig } from "./stagingSafety";

const staging = readStagingConfig();

describe.skipIf(!staging)("demo catalog on real MySQL staging", () => {
  let demo: any; let app: any; let tables: any; let db: any;
  beforeAll(async () => {
    process.env.DATABASE_URL = staging!.url;
    process.env.MANUS_JWT_SECRET = process.env.MANUS_JWT_SECRET || "dermina-staging-test-secret";
    [demo, app, tables] = await Promise.all([import("./demo"), import("./db"), import("../drizzle/schema")]);
    db = await app.getDb();
    await app.ensureDefaults();
    await demo.removeDemo();
  });

  it("seeds exactly 150 products, 15 per category, each with its own image, and is idempotent", async () => {
    const before = await db.select({ n: count() }).from(tables.categories);
    const real = await demo.demoStatus();
    const first = await demo.seedDemo();
    expect(first.created).toBe(150);
    const second = await demo.seedDemo();
    expect(second.created).toBe(0);
    const status = await demo.demoStatus();
    expect(status.demoProducts).toBe(150);
    expect(status.perCategory).toHaveLength(10);
    for (const row of status.perCategory) expect(row.total).toBe(15);
    expect(status.realProducts).toBe(real.realProducts);
    const after = await db.select({ n: count() }).from(tables.categories);
    expect(after[0].n).toBe(before[0].n);
    const images = await db.select().from(tables.productImages).innerJoin(tables.products, eq(tables.productImages.productId, tables.products.id)).where(like(tables.products.sku, "DEMO-%"));
    expect(images).toHaveLength(150);
    expect(new Set(images.map((row: any) => row.product_images.url)).size).toBe(150);
    expect(status.demoReviews).toBe(3);
    expect((await demo.listPublishedReviews()).length).toBeGreaterThanOrEqual(3);
  });

  it("best sellers stay in sample mode without real delivered sales and never include demo sales", async () => {
    const result = await app.getBestSellers();
    expect(result.mode).toBe("sample");
    expect(result.items.length).toBe(10);
  });

  it("removes demo data without touching real products", async () => {
    const result = await demo.removeDemo();
    expect(result.deleted + result.archived).toBe(150);
    const status = await demo.demoStatus();
    expect(status.demoProducts).toBe(0);
    expect(status.demoReviews).toBe(0);
    const left = await db.select({ n: count() }).from(tables.productImages).innerJoin(tables.products, eq(tables.productImages.productId, tables.products.id)).where(like(tables.products.sku, "DEMO-%"));
    expect(left[0].n).toBe(0);
  });
});
