import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { lessonProgress } from "@/db/schema";

/** Última vez que a aluna estudou de verdade (assistiu ou concluiu alguma aula). */
export async function ultimaAtividade(userId: string): Promise<Date | null> {
  const [l] = await db
    .select({ quando: sql<string | null>`max(${lessonProgress.updatedAt})` })
    .from(lessonProgress)
    .where(eq(lessonProgress.userId, userId));
  return l?.quando ? new Date(l.quando) : null;
}
