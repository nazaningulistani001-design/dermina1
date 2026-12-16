import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Request } from "express";
import { ENV } from "./env";

const ORDER_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const ORDER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export const ORDER_ACCESS_TOKEN_TTL_MS = ORDER_TOKEN_TTL_MS;

function getSecret() {
  const secret = ENV.cookieSecret;
  if (!secret) throw new Error("MANUS_JWT_SECRET is unavailable");
  return secret;
}

export function createOrderAccessToken(orderNumber: string, checkoutRequestKey: string) {
  return createHmac("sha256", getSecret())
    .update(`dermina-order-access:${orderNumber}:${checkoutRequestKey}`)
    .digest("base64url");
}

export function hashOrderAccessToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function matchesOrderAccessToken(token: string, expectedHash: string | null) {
  if (!expectedHash) return false;
  const actual = Buffer.from(hashOrderAccessToken(token), "utf8");
  const expected = Buffer.from(expectedHash, "utf8");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function isOrderAccessTokenFresh(expiresAt: Date | null) {
  return Boolean(expiresAt && expiresAt.getTime() > Date.now());
}

export function createCheckoutRequestKey() {
  return randomBytes(24).toString("base64url");
}

export function canApplyInventoryDelta(currentStock: number, quantityChange: number) {
  return Number.isInteger(currentStock) && Number.isInteger(quantityChange) && currentStock + quantityChange >= 0;
}

export function canTransitionOrderStatus(currentStatus: string, nextStatus: string) {
  return currentStatus === nextStatus || ORDER_STATUS_TRANSITIONS[currentStatus]?.includes(nextStatus) === true;
}

export function canRestoreStockForCancellation(currentStatus: string, nextStatus: string) {
  return nextStatus === "cancelled" && ["pending", "confirmed", "preparing", "ready", "out_for_delivery"].includes(currentStatus);
}

export function isConfiguredOwner(openId: string, configuredOwnerOpenId: string) {
  return Boolean(openId && configuredOwnerOpenId && openId === configuredOwnerOpenId);
}

export function consumeRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }
  current.count += 1;
  return {
    allowed: current.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function getRequestAddress(req: { ip?: string; headers: Record<string, unknown> }) {
  // Netlify puts the visitor's real address here; trusted only when running there.
  const netlifyIp = process.env.TRUST_NETLIFY_IP === "1" ? req.headers["x-nf-client-connection-ip"] : undefined;
  if (typeof netlifyIp === "string" && netlifyIp) return netlifyIp;
  return req.ip || (typeof req.headers["x-forwarded-for"] === "string" ? req.headers["x-forwarded-for"].split(",")[0]?.trim() : undefined) || "unknown";
}

/** Browser mutations must originate from this application. */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.origin;
  if (!origin) {
    if (req.headers["sec-fetch-site"] === "cross-site") throw new Error("Cross-site request rejected");
    return;
  }
  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new Error("Invalid request origin");
  }
  const host = req.get("host");
  if (!host || originUrl.host !== host) throw new Error("Cross-site request rejected");
}
