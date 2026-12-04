"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { milestones, type GatilhoMarco } from "@/db/schema";
import { registrarAcao } from "@/lib/auditoria";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { exigirEquipe } from "@/lib/sessao";

function chaveDe(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[^\w\s]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .slice(0, 40);
}

export async function salvarMarco(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const id = String(form.get("id") ?? "");
  const name = String(form.get("nome") ?? "").trim();
  if (!name) return falha("Dê um nome pro marco.");
  const tipo = String(form.get("gatilho") ?? "tarefa");
  let trigger: GatilhoMarco;
  if (tipo === "primeira_aula") trigger = { tipo: "primeira_aula" };
  else if (tipo === "modulo") {
    const moduloIds = form.getAll("modulos").map(String).filter(Boolean);
    if (moduloIds.length === 0) return falha("Marque pelo menos um módulo que dispara esse marco.");
    trigger = { tipo: "modulo", moduloIds };
  } else trigger = { tipo: "tarefa" };

  const dados = {
    name,
    description: String(form.get("descricao") ?? "").trim(),
    badge: String(form.get("selo") ?? "estrela"),
    active: !!form.get("ativo"),
    trigger,
  };
  if (id) {
    await db.update(milestones).set(dados).where(eq(milestones.id, id));
  } else {
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${milestones.sort}), -1)::int` }).from(milestones);
    let key = chaveDe(name) || "marco";
    const [existe] = await db.select({ id: milestones.id }).from(milestones).where(eq(milestones.key, key)).limit(1);
    if (existe) key = `${key}_${Date.now().toString(36)}`;
    await db.insert(milestones).values({ ...dados, key, sort: max + 1 });
  }
  await registrarAcao(eu.id, id ? "Editou marco" : "Criou marco", { tipo: "marco", id: id || undefined, detalhe: name });
  revalidatePath("/", "layout");
  return ok("Marco salvo.");
}
