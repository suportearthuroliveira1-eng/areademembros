import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { studyDays } from "@/db/schema";
import { diaLocal } from "./utils";

export const META_SEMANAL = 3;

function segundaDe(dia: string) {
  const d = new Date(`${dia}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = segunda
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

function somarDias(dia: string, n: number) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type Sequencia = {
  /** semanas seguidas batendo a meta */
  semanas: number;
  /** dias estudados nesta semana */
  diasNaSemana: number;
  meta: number;
  /** seg..dom desta semana */
  dias: boolean[];
  hoje: number;
};

/** Sequência SEMANAL: a semana conta quando ela estuda em 3 dias. */
export async function getSequencia(userId: string): Promise<Sequencia> {
  const linhas = await db.select({ day: studyDays.day }).from(studyDays).where(eq(studyDays.userId, userId)).orderBy(desc(studyDays.day)).limit(400);
  const porSemana = new Map<string, Set<string>>();
  for (const l of linhas) {
    const s = segundaDe(l.day);
    if (!porSemana.has(s)) porSemana.set(s, new Set());
    porSemana.get(s)!.add(l.day);
  }
  const hoje = diaLocal();
  const estaSemana = segundaDe(hoje);
  const diasEsta = porSemana.get(estaSemana) ?? new Set<string>();

  let semanas = diasEsta.size >= META_SEMANAL ? 1 : 0;
  let cursor = somarDias(estaSemana, -7);
  while ((porSemana.get(cursor)?.size ?? 0) >= META_SEMANAL) {
    semanas++;
    cursor = somarDias(cursor, -7);
  }
  const dias = Array.from({ length: 7 }, (_, i) => diasEsta.has(somarDias(estaSemana, i)));
  const hojeIdx = (new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7;
  return { semanas, diasNaSemana: diasEsta.size, meta: META_SEMANAL, dias, hoje: hojeIdx };
}
