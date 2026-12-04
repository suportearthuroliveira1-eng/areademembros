"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, moduleProducts, modules, products, type Plataforma } from "@/db/schema";
import { ehUuid } from "@/lib/admin/pessoas";
import { registrarAcao } from "@/lib/auditoria";
import { getConfig, novoSegredo, salvarConfig } from "@/lib/config";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { exigirEquipe } from "@/lib/sessao";
import { PLATAFORMAS, reprocessarWebhook, type PlataformaWebhook } from "@/lib/webhooks";

const TODAS: Plataforma[] = ["hubla", "lastlink", "hotmart", "manual"];

async function lerProduto(form: FormData, ignorarId?: string) {
  const nome = String(form.get("nome") ?? "").trim().slice(0, 120);
  const plataforma = String(form.get("plataforma") ?? "manual") as Plataforma;
  const externo = String(form.get("externo") ?? "").trim().slice(0, 120) || null;
  if (!nome) return { erro: "Dá um nome pro produto." } as const;
  if (!TODAS.includes(plataforma)) return { erro: "Escolhe a plataforma do checkout." } as const;
  if (plataforma !== "manual" && !externo) return { erro: "Cola o id do produto no checkout. É por ele que o webhook reconhece a compra." } as const;
  if (externo) {
    const [repetido] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.platform, plataforma), eq(products.externalId, externo), ignorarId ? ne(products.id, ignorarId) : undefined))
      .limit(1);
    if (repetido) return { erro: "Já existe um produto com esse id nessa plataforma." } as const;
  }
  const idsModulos = form.getAll("modulos").map(String).filter(ehUuid);
  return { nome, plataforma, externo, idsModulos } as const;
}

async function gravarModulos(productId: string, idsModulos: readonly string[]) {
  await db.delete(moduleProducts).where(eq(moduleProducts.productId, productId));
  if (idsModulos.length === 0) return;
  const validos = await db.select({ id: modules.id }).from(modules);
  const set = new Set(validos.map((v) => v.id));
  const linhas = idsModulos.filter((i) => set.has(i)).map((moduleId) => ({ moduleId, productId }));
  if (linhas.length) await db.insert(moduleProducts).values(linhas).onConflictDoNothing();
}

export async function criarProduto(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("produtos");
  const p = await lerProduto(form);
  if (p.erro !== undefined) return falha(p.erro);
  const [novo] = await db.insert(products).values({ name: p.nome, platform: p.plataforma, externalId: p.externo }).returning();
  await gravarModulos(novo.id, p.idsModulos);
  await registrarAcao(eu.id, "Criou produto", { tipo: "produto", id: novo.id, detalhe: p.nome });
  revalidatePath("/admin/produtos");
  return ok("Produto criado.");
}

export async function salvarProduto(id: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("produtos");
  if (!ehUuid(id)) return falha("Não achei esse produto.");
  const p = await lerProduto(form, id);
  if (p.erro !== undefined) return falha(p.erro);
  const [atual] = await db.update(products).set({ name: p.nome, platform: p.plataforma, externalId: p.externo }).where(eq(products.id, id)).returning();
  if (!atual) return falha("Não achei esse produto.");
  await gravarModulos(id, p.idsModulos);
  await registrarAcao(eu.id, "Editou produto", { tipo: "produto", id, detalhe: `${p.nome} · ${p.idsModulos.length} módulos` });
  revalidatePath("/admin/produtos");
  return ok("Produto salvo.");
}

export async function apagarProduto(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("produtos");
  if (!ehUuid(id)) return falha("Não achei esse produto.");
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(enrollments).where(eq(enrollments.productId, id));
  if (n > 0) return falha(`Esse produto tem ${n} ${n === 1 ? "aluna" : "alunas"} com acesso. Apagar tiraria o acesso delas, então ele fica.`);
  const [apagado] = await db.delete(products).where(eq(products.id, id)).returning();
  if (!apagado) return falha("Não achei esse produto.");
  await registrarAcao(eu.id, "Apagou produto", { tipo: "produto", id, detalhe: apagado.name });
  revalidatePath("/admin/produtos");
  return ok("Produto apagado.");
}

export async function gerarSegredo(plataforma: string): Promise<Resultado> {
  const eu = await exigirEquipe("produtos");
  if (!(PLATAFORMAS as readonly string[]).includes(plataforma)) return falha("Plataforma desconhecida.");
  const cfg = await getConfig();
  await salvarConfig({ segredos: { ...cfg.segredos, [plataforma as PlataformaWebhook]: novoSegredo() } });
  await registrarAcao(eu.id, "Gerou nova chave de webhook", { tipo: "webhook", detalhe: plataforma });
  revalidatePath("/admin/produtos");
  return ok("Chave nova gerada. Atualiza no checkout, senão os webhooks param de entrar.");
}

export async function reprocessar(logId: string): Promise<Resultado> {
  const eu = await exigirEquipe("produtos");
  if (!ehUuid(logId)) return falha("Não achei esse registro.");
  const r = await reprocessarWebhook(logId);
  await registrarAcao(eu.id, "Reprocessou webhook", { tipo: "webhook", id: logId, detalhe: `${r.status}: ${r.mensagem}` });
  revalidatePath("/admin/produtos");
  return r.status === "erro" ? falha(r.mensagem) : ok(r.mensagem);
}
