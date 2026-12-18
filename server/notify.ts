import { desc } from "drizzle-orm";
import { orderNotifications } from "../drizzle/schema";
import { getDb } from "./db";

export type OrderNotice = { orderNumber: string; total: number; itemCount: number };
export type NotifyOptions = { apiBase?: string; timeoutMs?: number };

/** Plain text only: no customer name, phone or address ever leaves the database. */
export function formatOrderMessage(info: OrderNotice): string {
  return [
    "🛍 سفارش جدید DERMINA",
    `شماره سفارش: ${info.orderNumber}`,
    `مبلغ کل: ${Math.round(info.total).toLocaleString("en-US")} افغانی`,
    `تعداد اقلام: ${info.itemCount}`,
    "جزئیات را در پنل مدیریت ببینید.",
  ].join("\n");
}

async function record(orderNumber: string, notifyStatus: "sent" | "failed" | "skipped", detail: string) {
  try {
    const db = await getDb();
    if (!db) return;
    await db.insert(orderNotifications).values({ orderNumber, channel: "telegram", notifyStatus, detail: detail.slice(0, 120) });
  } catch {
    // Recording must never affect the order.
  }
}

/**
 * Sends a short Telegram message about a new order. Never throws and never
 * puts the bot token into a log, an error message or the database.
 * It is awaited with a short timeout because a serverless function may be
 * frozen right after the response is sent.
 */
export async function notifyNewOrder(info: OrderNotice, options: NotifyOptions = {}): Promise<"sent" | "failed" | "skipped"> {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID ?? "").trim();
  if (!token || !chatId) {
    await record(info.orderNumber, "skipped", "not_configured");
    return "skipped";
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 4000);
  try {
    const base = options.apiBase ?? "https://api.telegram.org";
    const response = await fetch(`${base}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: formatOrderMessage(info), disable_web_page_preview: true }),
      signal: controller.signal,
    });
    if (!response.ok) {
      await record(info.orderNumber, "failed", `http_${response.status}`);
      return "failed";
    }
    await record(info.orderNumber, "sent", "ok");
    return "sent";
  } catch (error) {
    const aborted = (error as { name?: string } | null)?.name === "AbortError";
    await record(info.orderNumber, "failed", aborted ? "timeout" : "network");
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}

export async function listOrderNotifications(limit = 30) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orderNotifications).orderBy(desc(orderNotifications.id)).limit(limit);
}
