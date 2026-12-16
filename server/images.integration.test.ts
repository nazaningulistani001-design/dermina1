import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { readStagingConfig } from "./stagingSafety";

const staging = readStagingConfig();

describe.skipIf(!staging)("product photos on real MySQL", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = staging!.url;
    process.env.MANUS_JWT_SECRET ||= "dermina-staging-test-secret";
  });

  it("stores a photo, attaches it to one product and serves the same bytes", async () => {
    const [{ getDb, adminListProducts }, images, schema] = await Promise.all([import("./db"), import("./images"), import("../drizzle/schema")]);
    const db = (await getDb())!;
    const suffix = `${Date.now()}`;
    const [row] = await db.insert(schema.products).values({ name: `Photo ${suffix}`, slug: `photo-${suffix}`, sku: `PHOTO-${suffix}`, sellingPrice: 50, quantityInStock: 3, status: "draft" }).$returningId();
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7, 6]);
    const { url } = await images.saveImage(`data:image/jpeg;base64,${bytes.toString("base64")}`);
    expect(url).toMatch(images.IMAGE_PATH);
    await images.setProductImage(row.id, url);
    const listed = (await adminListProducts()).find(item => item.product.id === row.id)!;
    expect(listed.imageUrl).toBe(url);
    expect(listed.product.quantityInStock).toBe(3);
    const loaded = await images.loadImage(url.split("/").pop()!);
    expect(loaded?.mime).toBe("image/jpeg");
    expect(loaded?.bytes.equals(bytes)).toBe(true);
    await db.delete(schema.productImages).where(eq(schema.productImages.productId, row.id));
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.entityId, String(row.id)));
    await db.delete(schema.products).where(eq(schema.products.id, row.id));
    await db.delete(schema.uploadedImages).where(eq(schema.uploadedImages.publicId, url.split("/").pop()!));
  });
});
