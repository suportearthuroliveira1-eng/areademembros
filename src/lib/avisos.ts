import "server-only";
import { and, desc, eq, exists, gt, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { announcements, enrollments, lessonProgress, lessons, users, type Announcement, type FiltroAviso, type User } from "@/db/schema";
import { getConfig, urlBase } from "./config";
import { enviarEmail, layoutEmail, textoParaHtml } from "./email";

/** A aluna entra no filtro do aviso? (trilha, módulo que ela já começou, etiqueta) */
async function alunaNoFiltro(user: Pick<User, "id" | "track" | "tags">, filtro: FiltroAviso) {
  if (filtro.trilha && user.track !== filtro.trilha) return false;
  if (filtro.etiqueta && !user.tags.includes(filtro.etiqueta)) return false;
  if (filtro.moduloId) {
    const [tem] = await db
      .select({ id: lessonProgress.lessonId })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .where(and(eq(lessonProgress.userId, user.id), eq(lessons.moduleId, filtro.moduloId)))
      .limit(1);
    if (!tem) return false;
  }
  return true;
}

/** Avisos publicados que valem pra esta aluna, do mais novo pro mais antigo. */
export async function avisosPara(user: Pick<User, "id" | "track" | "tags">, canal: "banner" | "sino"): Promise<Announcement[]> {
  const agora = new Date();
  const linhas = await db
    .select()
    .from(announcements)
    .where(
      and(
        sql`${canal} = any(${announcements.channels})`,
        lte(announcements.publishAt, agora),
        or(isNull(announcements.endsAt), gt(announcements.endsAt, agora)),
      ),
    )
    .orderBy(desc(announcements.publishAt))
    .limit(30);
  const resultado: Announcement[] = [];
  for (const a of linhas) if (await alunaNoFiltro(user, a.filter)) resultado.push(a);
  return resultado;
}

/** Alunas com acesso ativo que entram no filtro. */
export async function destinatariosDoAviso(filtro: FiltroAviso) {
  const agora = new Date();
  const ativas = await db
    .select({ id: users.id, name: users.name, email: users.email, track: users.track, tags: users.tags })
    .from(users)
    .where(
      and(
        eq(users.role, "aluna"),
        eq(users.status, "ativa"),
        exists(
          db
            .select({ x: sql`1` })
            .from(enrollments)
            .where(
              and(
                eq(enrollments.userId, users.id),
                eq(enrollments.status, "ativo"),
                lte(enrollments.startsAt, agora),
                or(isNull(enrollments.endsAt), gt(enrollments.endsAt, agora)),
              ),
            ),
        ),
      ),
    );
  const dentro = [];
  for (const u of ativas) if (await alunaNoFiltro(u, filtro)) dentro.push(u);
  return dentro;
}

/** Manda o aviso por e-mail (uma vez só). Usado ao publicar e pelo cron dos agendados. */
export async function enviarEmailsDoAviso(avisoId: string) {
  const [aviso] = await db
    .update(announcements)
    .set({ emailSentAt: new Date() })
    .where(and(eq(announcements.id, avisoId), isNull(announcements.emailSentAt), sql`'email' = any(${announcements.channels})`))
    .returning();
  if (!aviso) return 0;
  const cfg = await getConfig();
  const pessoas = await destinatariosDoAviso(aviso.filter);
  const html = layoutEmail({
    area: cfg.nome,
    titulo: aviso.title,
    corpoHtml: textoParaHtml(aviso.body),
    botao: { texto: "Abrir a área", link: aviso.linkUrl || `${urlBase()}/inicio` },
  });
  for (const p of pessoas) await enviarEmail({ para: p.email, assunto: aviso.title, html, tipo: "aviso" });
  return pessoas.length;
}

/** Avisos por e-mail agendados cuja hora chegou. */
export async function enviarAvisosAgendados() {
  const pendentes = await db
    .select({ id: announcements.id })
    .from(announcements)
    .where(and(isNull(announcements.emailSentAt), lte(announcements.publishAt, new Date()), sql`'email' = any(${announcements.channels})`));
  let total = 0;
  for (const p of pendentes) total += await enviarEmailsDoAviso(p.id);
  return total;
}
