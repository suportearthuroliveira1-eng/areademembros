import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { lessonProgress, lessons, studyDays, users, type Milestone, type User } from "@/db/schema";
import { avaliarMarcos } from "./marcos";
import { diaLocal } from "./utils";

export const PERCENT_CONCLUI = 90;

type Aluna = Pick<User, "id" | "role" | "track" | "name" | "email">;

export async function marcarDiaDeEstudo(userId: string) {
  await db.insert(studyDays).values({ userId, day: diaLocal() }).onConflictDoNothing();
  await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, userId));
}

/** Chamado pelo player a cada 10 s. Conclui sozinho em 90%. */
export async function salvarProgresso(
  user: Aluna,
  lessonId: string,
  dados: { posicao: number; percent: number; duracao?: number },
): Promise<{ concluiu: boolean; marcos: Milestone[] }> {
  const posicao = Math.max(0, Math.floor(dados.posicao));
  const percent = Math.max(0, Math.min(100, Math.round(dados.percent)));
  const [antes] = await db
    .select({ completed: lessonProgress.completed })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, user.id), eq(lessonProgress.lessonId, lessonId)))
    .limit(1);
  const conclui = percent >= PERCENT_CONCLUI;
  const agora = new Date();

  await db
    .insert(lessonProgress)
    .values({ userId: user.id, lessonId, positionSec: posicao, percent, completed: conclui, completedAt: conclui ? agora : null, updatedAt: agora })
    .onConflictDoUpdate({
      target: [lessonProgress.userId, lessonProgress.lessonId],
      set: {
        positionSec: posicao,
        percent: sql`greatest(${lessonProgress.percent}, ${percent})`,
        completed: sql`${lessonProgress.completed} or ${conclui}`,
        completedAt: sql`coalesce(${lessonProgress.completedAt}, ${conclui ? agora.toISOString() : null}::timestamptz)`,
        updatedAt: agora,
      },
    });

  // A duração vem sozinha do player na primeira vez que alguém assiste.
  if (dados.duracao && dados.duracao > 0) {
    await db
      .update(lessons)
      .set({ durationSec: Math.round(dados.duracao) })
      .where(and(eq(lessons.id, lessonId), eq(lessons.durationSec, 0)));
  }

  await marcarDiaDeEstudo(user.id);
  const concluiu = conclui && !antes?.completed;
  const marcos = concluiu ? await avaliarMarcos(user) : [];
  return { concluiu, marcos };
}

/** Botão "Concluir" (ou o time marcando a aula como feita). */
export async function concluirAula(user: Aluna, lessonId: string, opts: { contaComoEstudo?: boolean } = {}) {
  const agora = new Date();
  await db
    .insert(lessonProgress)
    .values({ userId: user.id, lessonId, percent: 100, completed: true, completedAt: agora, updatedAt: agora })
    .onConflictDoUpdate({
      target: [lessonProgress.userId, lessonProgress.lessonId],
      set: { completed: true, percent: 100, completedAt: sql`coalesce(${lessonProgress.completedAt}, ${agora.toISOString()}::timestamptz)`, updatedAt: agora },
    });
  if (opts.contaComoEstudo !== false) await marcarDiaDeEstudo(user.id);
  return avaliarMarcos(user);
}
