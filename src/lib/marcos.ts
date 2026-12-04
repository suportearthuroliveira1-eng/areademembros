import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { lessonProgress, milestones, taskSubmissions, tasks, userMilestones, type Milestone, type User } from "@/db/schema";
import { urlBase } from "./config";
import { dispararAutomacao } from "./email";
import { montarJornada } from "./jornada";

/** Confere os marcos da aluna e grava os que ela acabou de conquistar. */
export async function avaliarMarcos(user: Pick<User, "id" | "role" | "track" | "name" | "email">): Promise<Milestone[]> {
  const [todos, ganhos] = await Promise.all([
    db.select().from(milestones).where(eq(milestones.active, true)).orderBy(asc(milestones.sort)),
    db.select({ id: userMilestones.milestoneId }).from(userMilestones).where(eq(userMilestones.userId, user.id)),
  ]);
  const jaTem = new Set(ganhos.map((g) => g.id));
  const faltam = todos.filter((m) => !jaTem.has(m.id));
  if (faltam.length === 0) return [];

  const novos: Milestone[] = [];
  let jornada: Awaited<ReturnType<typeof montarJornada>> | null = null;

  for (const m of faltam) {
    let ganhou = false;
    if (m.trigger.tipo === "primeira_aula") {
      const [uma] = await db
        .select({ id: lessonProgress.lessonId })
        .from(lessonProgress)
        .where(and(eq(lessonProgress.userId, user.id), eq(lessonProgress.completed, true)))
        .limit(1);
      ganhou = !!uma;
    } else if (m.trigger.tipo === "modulo") {
      jornada ??= await montarJornada(user);
      const ids = new Set(m.trigger.moduloIds);
      ganhou = jornada.modulos.some((mod) => ids.has(mod.id) && mod.totalAulas > 0 && mod.percent === 100);
    } else if (m.trigger.tipo === "tarefa") {
      const envios = await db
        .select({ status: taskSubmissions.status, precisa: tasks.needsApproval })
        .from(taskSubmissions)
        .innerJoin(tasks, eq(tasks.id, taskSubmissions.taskId))
        .where(and(eq(taskSubmissions.userId, user.id), eq(tasks.milestoneId, m.id)));
      ganhou = envios.some((e) => (e.precisa ? e.status === "aprovada" : e.status !== "ajuste"));
    }
    if (!ganhou) continue;
    const gravou = await db.insert(userMilestones).values({ userId: user.id, milestoneId: m.id }).onConflictDoNothing().returning();
    if (gravou.length === 0) continue;
    novos.push(m);
    await dispararAutomacao("marco", user, {
      vars: { marco: m.name, descricao: m.description },
      link: `${urlBase()}/perfil`,
      ref: m.id,
    }).catch((e) => console.error("email marco", e));
  }
  return novos;
}

/** Marcos conquistados que ela ainda não viu (pra animar uma vez só). */
export async function marcosNaoVistos(userId: string) {
  return db
    .select({ id: milestones.id, key: milestones.key, name: milestones.name, description: milestones.description, badge: milestones.badge })
    .from(userMilestones)
    .innerJoin(milestones, eq(milestones.id, userMilestones.milestoneId))
    .where(and(eq(userMilestones.userId, userId), isNull(userMilestones.seenAt)))
    .orderBy(asc(userMilestones.earnedAt));
}


export async function marcarMarcosVistos(userId: string) {
  await db.update(userMilestones).set({ seenAt: new Date() }).where(and(eq(userMilestones.userId, userId), isNull(userMilestones.seenAt)));
}

export async function marcosDaAluna(userId: string) {
  const [todos, ganhos] = await Promise.all([
    db.select().from(milestones).where(eq(milestones.active, true)).orderBy(asc(milestones.sort)),
    db.select().from(userMilestones).where(eq(userMilestones.userId, userId)),
  ]);
  const mapa = new Map(ganhos.map((g) => [g.milestoneId, g]));
  return todos.map((m) => ({ ...m, conquistadoEm: mapa.get(m.id)?.earnedAt ?? null }));
}
