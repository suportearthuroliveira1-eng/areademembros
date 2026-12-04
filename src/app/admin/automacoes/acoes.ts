"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { automations } from "@/db/schema";
import { registrarAcao } from "@/lib/auditoria";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { exigirEquipe } from "@/lib/sessao";

export async function alternarAutomacao(id: string, ligada: boolean): Promise<Resultado> {
  const eu = await exigirEquipe("automacoes");
  const [a] = await db.update(automations).set({ enabled: ligada, updatedAt: new Date() }).where(eq(automations.id, id)).returning();
  if (!a) return falha("Não achei essa automação. Atualize a página.");
  await registrarAcao(eu.id, ligada ? "Ligou automação" : "Desligou automação", { tipo: "automacao", id, detalhe: a.name });
  revalidatePath("/admin/automacoes");
  return ok(ligada ? `"${a.name}" ligada.` : `"${a.name}" desligada.`);
}

export async function salvarAutomacao(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("automacoes");
  const id = String(form.get("id") ?? "");
  const subject = String(form.get("assunto") ?? "").trim();
  const body = String(form.get("texto") ?? "").replace(/\r\n/g, "\n").trim();
  if (!subject) return falha("O e-mail precisa de um assunto.");
  if (!body) return falha("Escreva o texto do e-mail.");
  const [a] = await db.update(automations).set({ subject, body, updatedAt: new Date() }).where(eq(automations.id, id)).returning();
  if (!a) return falha("Não achei essa automação. Atualize a página.");
  await registrarAcao(eu.id, "Editou texto de automação", { tipo: "automacao", id, detalhe: a.name });
  revalidatePath("/admin/automacoes");
  return ok("Texto salvo.");
}
