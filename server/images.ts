import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { auditLogs, productImages, products, uploadedImages } from "../drizzle/schema";
import { getDb } from "./db";

export const MAX_IMAGE_BYTES = 400_000;
export const IMAGE_PATH = /^\/api\/images\/[A-Za-z0-9_-]{24}$/;

/** Accepts only a small JPEG, PNG or WebP whose first bytes match its declared type. */
export function parseImageDataUrl(dataUrl: string) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw new Error("فقط عکس JPG، PNG یا WebP پذیرفته می‌شود.");
  const [, mime, data] = match;
  const bytes = Buffer.from(data, "base64");
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error("حجم عکس زیاد است.");
  const valid =
    mime === "image/jpeg" ? bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : mime === "image/png" ? bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    : bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  if (!valid) throw new Error("فایل انتخاب‌شده عکس معتبر نیست.");
  return { mime, data };
}

export async function saveImage(dataUrl: string, userId?: number) {
  const image = parseImageDataUrl(dataUrl);
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const publicId = randomBytes(18).toString("base64url");
  await db.insert(uploadedImages).values({ publicId, ...image, createdByUserId: userId });
  return { url: `/api/images/${publicId}` };
}

export async function loadImage(publicId: string) {
  if (!/^[A-Za-z0-9_-]{24}$/.test(publicId)) return null;
  const db = await getDb();
  if (!db) return null;
  const row = (await db.select({ mime: uploadedImages.mime, data: uploadedImages.data }).from(uploadedImages).where(eq(uploadedImages.publicId, publicId)).limit(1))[0];
  return row ? { mime: row.mime, bytes: Buffer.from(row.data, "base64") } : null;
}

/** Replaces the main photo of one product without touching its other fields. */
export async function setProductImage(productId: number, url: string, userId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    const product = (await tx.select({ name: products.name }).from(products).where(eq(products.id, productId)).for("update"))[0];
    if (!product) throw new Error("محصول پیدا نشد.");
    await tx.delete(productImages).where(eq(productImages.productId, productId));
    await tx.insert(productImages).values({ productId, url, sortOrder: 0, altText: product.name });
    await tx.insert(auditLogs).values({ actorUserId: userId, action: "product.image", entityType: "product", entityId: String(productId), details: JSON.stringify({ url }) });
  });
  return { success: true } as const;
}
