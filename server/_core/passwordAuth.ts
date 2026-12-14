import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from "node:crypto";

const scrypt = (password: string, salt: Buffer, keylen: number) => new Promise<Buffer>((resolve, reject) => {
  scryptCallback(password, salt, keylen, { N: 16384, r: 8, p: 1 }, (error, derived) => error ? reject(error) : resolve(derived as Buffer));
});
export const PASSWORD_HASH_VERSION = "v1";
export const PASSWORD_SESSION_TTL_MS = 1000 * 60 * 60 * 12;
export const RECOVERY_TOKEN_TTL_MS = 1000 * 60 * 30;
export const MAX_PASSWORD_FAILURES = 5;
export const PASSWORD_LOCKOUT_MS = 1000 * 60 * 15;
export const GENERIC_CREDENTIAL_ERROR = "نام کاربری یا رمز عبور نادرست است.";

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `${PASSWORD_HASH_VERSION}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifyPassword(password: string, encoded: string | null | undefined): Promise<boolean> {
  if (!encoded) return false;
  const [version, saltText, hashText] = encoded.split("$");
  if (version !== PASSWORD_HASH_VERSION || !saltText || !hashText) return false;
  try {
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(hashText, "base64url");
    const actual = await scrypt(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function hashOpaqueToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createOpaqueToken() {
  return randomBytes(32).toString("base64url");
}

export function isPasswordAccountLocked(lockedUntil: Date | null | undefined, now = Date.now()) {
  return Boolean(lockedUntil && lockedUntil.getTime() > now);
}

export function nextPasswordFailure(failedCount: number, now = Date.now()) {
  const count = failedCount + 1;
  return { failedCount: count, lockedUntil: count >= MAX_PASSWORD_FAILURES ? new Date(now + PASSWORD_LOCKOUT_MS) : null };
}

export function isPasswordSessionActive(expiresAt: Date | null | undefined, revokedAt: Date | null | undefined, now = Date.now()) {
  return Boolean(expiresAt && expiresAt.getTime() > now && !revokedAt);
}

export function isRecoveryTokenActive(expiresAt: Date | null | undefined, usedAt: Date | null | undefined, now = Date.now()) {
  return Boolean(expiresAt && expiresAt.getTime() > now && !usedAt);
}
