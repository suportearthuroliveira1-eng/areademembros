import "server-only";
import { and, eq, exists, gt, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, users } from "@/db/schema";
import { urlBase } from "./config";
import { dispararAutomacao } from "./email";
import { montarJornada } from "./jornada";
import { diaLocal, diasDesde, duracao } from "./utils";

const FAIXAS = [
  { chave: "parada_14", de: 14, ate: 21 },
  { chave: "parada_7", de: 7, ate: 14 },
  { chave: "parada_3", de: 3, ate: 7 },
] as const;

/**
 * Puxa quem parou: aluna parada há 3, 7 e 14 dias recebe um e-mail com a aula
 * exata e quanto falta. Cada lembrete sai uma vez só por parada.
 */
export async function enviarLembretesDeParada() {
  const agora = new Date();
  const limite = new Date(agora.getTime() - 3 * 86_400_000);
  const piso = new Date(agora.getTime() - 21 * 86_400_000);
  const paradas = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.role, "aluna"),
        eq(users.status, "ativa"),
        sql`coalesce(${users.lastSeenAt}, ${users.createdAt}) <= ${limite.toISOString()}::timestamptz`,
        sql`coalesce(${users.lastSeenAt}, ${users.createdAt}) > ${piso.toISOString()}::timestamptz`,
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
    )
    .limit(1000);

  let enviados = 0;
  for (const u of paradas) {
    const ultima = u.lastSeenAt ?? u.createdAt;
    const dias = diasDesde(ultima);
    const faixa = FAIXAS.find((f) => dias >= f.de && dias < f.ate);
    if (!faixa) continue;
    const jornada = await montarJornada(u);
    const cont = jornada.continuar;
    if (!cont || jornada.concluida) continue;
    const falta = Math.max(0, cont.aula.durationSec - cont.aula.positionSec);
    const r = await dispararAutomacao(faixa.chave, u, {
      vars: {
        aula: cont.aula.number || cont.aula.title,
        falta: falta > 0 ? duracao(falta) : "poucos minutos",
        progresso: `${jornada.percent}%`,
      },
      link: `${urlBase()}/continuar`,
      // uma vez por parada: muda quando ela volta e para de novo
      ref: diaLocal(ultima),
    });
    if (r === "enviado" || r === "simulado") enviados++;
  }
  return enviados;
}
