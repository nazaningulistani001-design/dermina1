import { describe, expect, it } from "vitest";
import { GENERIC_CREDENTIAL_ERROR, hashPassword, isPasswordAccountLocked, isPasswordSessionActive, isRecoveryTokenActive, nextPasswordFailure, verifyPassword } from "./_core/passwordAuth";

describe("password authentication primitives", () => {
  it("hashes with a versioned salt format and verifies safely", async () => {
    const encoded = await hashPassword("a-strong-test-password");
    expect(encoded.startsWith("v1$")).toBe(true);
    expect(await verifyPassword("a-strong-test-password", encoded)).toBe(true);
    expect(await verifyPassword("wrong-password", encoded)).toBe(false);
  });
  it("provides generic credential failure and lockout helpers", () => {
    expect(GENERIC_CREDENTIAL_ERROR).not.toMatch(/username|user|password/i);
    const failure = nextPasswordFailure(4, 1_000);
    expect(failure.failedCount).toBe(5);
    expect(isPasswordAccountLocked(failure.lockedUntil, 1_001)).toBe(true);
  });
  it("rejects expired or revoked sessions and used recovery tokens", () => {
    const future = new Date(Date.now() + 60_000);
    const past = new Date(Date.now() - 60_000);
    expect(isPasswordSessionActive(future, null)).toBe(true);
    expect(isPasswordSessionActive(future, new Date())).toBe(false);
    expect(isPasswordSessionActive(past, null)).toBe(false);
    expect(isRecoveryTokenActive(future, null)).toBe(true);
    expect(isRecoveryTokenActive(future, new Date())).toBe(false);
  });
});
