/**
 * Creates the FIRST administrator on a fresh database. Refuses when an admin exists.
 * Usage: DATABASE_URL=... ADMIN_USERNAME=... ADMIN_PASSWORD=... pnpm admin:create
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { users } from "../drizzle/schema";
import { hashPassword } from "../server/_core/passwordAuth";

async function main() {
  const url = process.env.DATABASE_URL;
  const username = process.env.ADMIN_USERNAME?.trim() ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!url) throw new Error("DATABASE_URL is required");
  if (!/^[a-zA-Z0-9._-]{3,120}$/.test(username)) throw new Error("ADMIN_USERNAME: 3-120 characters (letters, digits, . _ -)");
  if (password.length < 12 || password.length > 200) throw new Error("ADMIN_PASSWORD: 12-200 characters");
  const pool = mysql.createPool({ uri: url, connectionLimit: 1 });
  try {
    const db = drizzle(pool);
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
    if (existing.length) {
      if (process.env.ADMIN_IF_MISSING === "true") return console.log("An administrator already exists; nothing was changed");
      throw new Error("An administrator already exists; nothing was changed");
    }
    await db.insert(users).values({ openId: `local-${randomBytes(12).toString("hex")}`, username, name: username, passwordHash: await hashPassword(password), loginMethod: "password", role: "admin" });
    console.log(`Administrator "${username}" created.`);
  } finally {
    await pool.end();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
