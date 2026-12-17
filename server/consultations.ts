import { desc, eq } from "drizzle-orm";
import { auditLogs, consultationRequests } from "../drizzle/schema";
import { getDb } from "./db";

/** Stored only with the customer's explicit consent; only the admin can read it. */
export async function createConsultation(input: { name: string; whatsapp: string; subject: string; message?: string; consent: true }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(consultationRequests).values({ name: input.name, whatsapp: input.whatsapp, subject: input.subject, message: input.message || null, consent: true });
}

export async function listConsultations() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(consultationRequests).orderBy(desc(consultationRequests.createdAt)).limit(200);
}

export async function setConsultationStatus(id: number, status: "new" | "contacted" | "closed", actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.transaction(async tx => {
    await tx.update(consultationRequests).set({ requestStatus: status }).where(eq(consultationRequests.id, id));
    await tx.insert(auditLogs).values({ actorUserId, action: "consultation.status", entityType: "consultation_request", entityId: String(id), details: status });
  });
}
