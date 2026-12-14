import { beforeEach, describe, expect, it } from "vitest";
import { toPublicOrderView } from "./_core/publicOrder";
import {
  canApplyInventoryDelta,
  canRestoreStockForCancellation,
  canTransitionOrderStatus,
  consumeRateLimit,
  createOrderAccessToken,
  hashOrderAccessToken,
  isConfiguredOwner,
  isOrderAccessTokenFresh,
  matchesOrderAccessToken,
} from "./_core/security";

beforeEach(() => {
  process.env.MANUS_JWT_SECRET = "dermina-test-secret";
});

describe("order access and commerce security rules", () => {
  it("creates deterministic tokens bound to the order and request key", () => {
    const first = createOrderAccessToken("DRM-ABC-12", "request-key-1234567890");
    const same = createOrderAccessToken("DRM-ABC-12", "request-key-1234567890");
    const differentOrder = createOrderAccessToken("DRM-XYZ-12", "request-key-1234567890");
    expect(first).toBe(same);
    expect(first).not.toBe(differentOrder);
    expect(first.length).toBeGreaterThanOrEqual(32);
    expect(matchesOrderAccessToken(first, hashOrderAccessToken(first))).toBe(true);
    expect(matchesOrderAccessToken("wrong-token", hashOrderAccessToken(first))).toBe(false);
  });

  it("rejects expired or missing order access tokens", () => {
    expect(isOrderAccessTokenFresh(new Date(Date.now() + 1_000))).toBe(true);
    expect(isOrderAccessTokenFresh(new Date(Date.now() - 1_000))).toBe(false);
    expect(isOrderAccessTokenFresh(null)).toBe(false);
  });

  it("returns only minimum order tracking fields", () => {
    const view = toPublicOrderView({
      id: 1,
      orderNumber: "DRM-ABC-12",
      status: "pending",
      paymentStatus: "unpaid",
      subtotal: 100,
      deliveryFee: 20,
      total: 120,
      createdAt: new Date(),
      updatedAt: new Date(),
    }, [{ productName: "Verified product", quantity: 1, unitPrice: 100, lineTotal: 100 }], { name: "Kabul", estimatedNote: null });
    expect(view.order.orderNumber).toBe("DRM-ABC-12");
    expect(view).not.toHaveProperty("customer");
    expect(view).not.toHaveProperty("phone");
    expect(view).not.toHaveProperty("deliveryAddress");
    expect(view).not.toHaveProperty("deliveryInstructions");
    expect(view).not.toHaveProperty("paymentMethod");
  });

  it("models the atomic nonnegative inventory predicate", () => {
    expect(canApplyInventoryDelta(5, -5)).toBe(true);
    expect(canApplyInventoryDelta(5, -6)).toBe(false);
    expect(canApplyInventoryDelta(5, 2)).toBe(true);
  });

  it("allows only forward order transitions and eligible cancellation restoration", () => {
    expect(canTransitionOrderStatus("pending", "confirmed")).toBe(true);
    expect(canTransitionOrderStatus("delivered", "pending")).toBe(false);
    expect(canTransitionOrderStatus("cancelled", "confirmed")).toBe(false);
    expect(canRestoreStockForCancellation("preparing", "cancelled")).toBe(true);
    expect(canRestoreStockForCancellation("delivered", "cancelled")).toBe(false);
  });

  it("recognizes only the explicitly configured owner identity", () => {
    expect(isConfiguredOwner("owner-open-id", "owner-open-id")).toBe(true);
    expect(isConfiguredOwner("ordinary-open-id", "owner-open-id")).toBe(false);
    expect(isConfiguredOwner("owner-open-id", "")).toBe(false);
  });
});

describe("public endpoint throttling", () => {
  it("allows the configured burst and blocks the next request", () => {
    const key = `security-test-${Date.now()}`;
    expect(consumeRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(consumeRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(consumeRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});
