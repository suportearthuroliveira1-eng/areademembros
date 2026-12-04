"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, lessonProgress, lessons, products, users } from "@/db/schema";
import { criarLinkEntrada, enviarBoasVindas, liberarAcesso } from "@/lib/acessos";
import { ehUuid, lerCsv, lerValidade } from "@/lib/admin/pessoas";
import { registrarAcao } from "@/lib/auditoria";
import { getConfig, urlBase } from "@/lib/config";
import { enviarEmail, layoutEmail, textoParaHtml } from "@/lib/email";
import { avaliarMarcos } from "@/lib/marcos";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { COOKIE_VER_COMO, derrubarSessoes, exigirEquipe, valorVerComo } from "@/lib/sessao";
import { arquivoDoForm } from "@/lib/storage";
import { emailValido, normalizarEmail, plural } from "@/lib/utils";

const MAX_LOTE = 500;

async function produtoDoForm(form: FormData) {
  const id = String(form.get("productId") ?? "");
  if (!ehUuid(id)) return null;
  const [p] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  return p ?? null;
}

function etiquetasDe(texto: string) {
  return [...new Set(texto.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
}

/* ------------------------------ criar acessos ----------------------------- */

export async function criarAluna(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const email = normalizarEmail(String(form.get("email") ?? ""));
  const nome = String(form.get("nome") ?? "").trim();
  if (!emailValido(email)) return falha("Confere o e-mail: parece que faltou alguma coisa.");
  const produto = await produtoDoForm(form);
  if (!produto) return falha("Escolhe o produto que essa aluna comprou.");
  const validade = lerValidade(form);
  if (validade.erro) return falha(validade.erro);
  const r = await liberarAcesso({ email, nome, productId: produto.id, origem: "manual", fim: validade.fim });
  await registrarAcao(eu.id, "Criou acesso na mão", { tipo: "aluna", id: r.user.id, detalhe: `${email} · ${produto.name}` });
  revalidatePath("/admin/alunas");
  return ok(r.novaAluna || r.acessoNovo ? "Acesso criado. O e-mail de acesso já saiu." : "Essa aluna já tinha esse acesso ativo. Atualizei a validade.");
}

export async function criarVarias(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const produto = await produtoDoForm(form);
  if (!produto) return falha("Escolhe o produto dessas alunas.");
  const validade = lerValidade(form);
  if (validade.erro) return falha(validade.erro);
  const brutos = String(form.get("emails") ?? "")
    .split(/[\s,;]+/)
    .map((e) => normalizarEmail(e))
    .filter(Boolean);
  const emails = [...new Set(brutos)];
  if (emails.length === 0) return falha("Cola pelo menos um e-mail, um por linha.");
  if (emails.length > MAX_LOTE) return falha(`São muitos de uma vez. Manda até ${MAX_LOTE} e-mails por vez.`);
  const invalidos = emails.filter((e) => !emailValido(e));
  if (invalidos.length) return falha(`Esses não parecem e-mail: ${invalidos.slice(0, 5).join(", ")}. Corrige e tenta de novo.`);
  let novos = 0;
  for (const email of emails) {
    const r = await liberarAcesso({ email, productId: produto.id, origem: "manual", fim: validade.fim });
    if (r.novaAluna || r.acessoNovo) novos++;
  }
  await registrarAcao(eu.id, "Criou acessos em lista", { tipo: "produto", id: produto.id, detalhe: `${emails.length} e-mails · ${produto.name}` });
  revalidatePath("/admin/alunas");
  return ok(`${plural(novos, "acesso criado", "acessos criados")} de ${emails.length}. Os e-mails de acesso já saíram.`);
}

export async function importarCsv(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const produto = await produtoDoForm(form);
  if (!produto) return falha("Escolhe o produto dessas alunas.");
  const validade = lerValidade(form);
  if (validade.erro) return falha(validade.erro);
  const arquivo = arquivoDoForm(form, "arquivo");
  if (!arquivo) return falha("Escolhe o arquivo CSV com as colunas nome, email e telefone.");
  if (arquivo.size > 2 * 1024 * 1024) return falha("Esse arquivo passa de 2 MB. Divide em partes menores.");
  const linhas = lerCsv(await arquivo.text());
  if (linhas.length === 0) return falha("O arquivo veio vazio.");
  const cab = linhas[0].map((c) => c.toLowerCase().normalize("NFD").replace(/[^a-z]/g, ""));
  let iNome = cab.findIndex((c) => c === "nome" || c === "name");
  let iEmail = cab.findIndex((c) => c === "email");
  let iTel = cab.findIndex((c) => c.startsWith("tel") || c === "phone" || c === "celular" || c === "whatsapp");
  let dados = linhas.slice(1);
  if (iEmail < 0) {
    // sem cabeçalho: assume nome, email, telefone
    if (!linhas[0].some((c) => emailValido(normalizarEmail(c)))) return falha('Não achei a coluna "email". A primeira linha precisa ter: nome, email, telefone.');
    iNome = 0;
    iEmail = 1;
    iTel = 2;
    dados = linhas;
  }
  if (dados.length > MAX_LOTE) return falha(`São muitas linhas. Manda até ${MAX_LOTE} por arquivo.`);
  let novos = 0;
  let puladas = 0;
  const etiquetas = etiquetasDe(String(form.get("etiquetas") ?? ""));
  for (const l of dados) {
    const email = normalizarEmail(l[iEmail] ?? "");
    if (!emailValido(email)) {
      puladas++;
      continue;
    }
    const r = await liberarAcesso({
      email,
      nome: iNome >= 0 ? l[iNome] : null,
      telefone: iTel >= 0 ? l[iTel] || null : null,
      productId: produto.id,
      origem: "csv",
      fim: validade.fim,
      mandarEmail: form.get("mandarEmail") === "on",
      etiquetas,
    });
    if (r.novaAluna || r.acessoNovo) novos++;
  }
  await registrarAcao(eu.id, "Importou CSV de alunas", { tipo: "produto", id: produto.id, detalhe: `${dados.length} linhas · ${novos} novos · ${puladas} puladas` });
  revalidatePath("/admin/alunas");
  return ok(`${plural(novos, "acesso criado", "acessos criados")}.${puladas ? ` ${plural(puladas, "linha pulada", "linhas puladas")} por e-mail inválido.` : ""}`);
}

/* ------------------------------ ações em massa ---------------------------- */

export async function acaoEmMassa(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const ids = form.getAll("ids").map(String).filter(ehUuid).slice(0, 1000);
  if (ids.length === 0) return falha("Marca pelo menos uma aluna na tabela.");
  const tipo = String(form.get("tipo") ?? "");
  const alvo = await db.select().from(users).where(and(inArray(users.id, ids), eq(users.role, "aluna")));
  if (alvo.length === 0) return falha("Não achei essas alunas. Atualiza a página e tenta de novo.");

  if (tipo === "etiquetar") {
    const novas = etiquetasDe(String(form.get("etiqueta") ?? ""));
    if (novas.length === 0) return falha("Escreve a etiqueta que você quer colocar.");
    for (const u of alvo) await db.update(users).set({ tags: [...new Set([...u.tags, ...novas])] }).where(eq(users.id, u.id));
    await registrarAcao(eu.id, "Etiquetou alunas em massa", { detalhe: `${alvo.length} alunas · ${novas.join(", ")}` });
    revalidatePath("/admin/alunas");
    return ok(`Etiqueta colocada em ${plural(alvo.length, "aluna", "alunas")}.`);
  }
  if (tipo === "pausar") {
    await db.update(users).set({ status: "pausada", pausedReason: "Pausado pelo time" }).where(inArray(users.id, alvo.map((u) => u.id)));
    await registrarAcao(eu.id, "Pausou acessos em massa", { detalhe: `${alvo.length} alunas` });
    revalidatePath("/admin/alunas");
    return ok(`Acesso pausado pra ${plural(alvo.length, "aluna", "alunas")}.`);
  }
  if (tipo === "avisar") {
    const assunto = String(form.get("assunto") ?? "").trim();
    const mensagem = String(form.get("mensagem") ?? "").trim();
    if (!assunto || !mensagem) return falha("Preenche o assunto e a mensagem do aviso.");
    const cfg = await getConfig();
    const html = layoutEmail({ area: cfg.nome, titulo: assunto, corpoHtml: textoParaHtml(mensagem), botao: { texto: "Abrir a área", link: `${urlBase()}/continuar` } });
    for (const u of alvo) await enviarEmail({ para: u.email, assunto, html, tipo: "aviso_manual" });
    await registrarAcao(eu.id, "Mandou aviso por e-mail em massa", { detalhe: `${alvo.length} alunas · ${assunto}` });
    return ok(`Aviso enviado pra ${plural(alvo.length, "aluna", "alunas")}.`);
  }
  return falha("Escolhe o que fazer com as alunas marcadas.");
}

/* ---------------------------------- ficha --------------------------------- */

async function alunaOuErro(id: string) {
  if (!ehUuid(id)) return null;
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return u ?? null;
}

const caminho = (id: string) => `/admin/alunas/${id}`;

export async function salvarDados(id: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u) return falha("Não achei essa aluna.");
  const trilha = String(form.get("trilha") ?? "");
  await db
    .update(users)
    .set({
      name: String(form.get("nome") ?? "").trim().slice(0, 120),
      phone: String(form.get("telefone") ?? "").trim().slice(0, 40) || null,
      track: trilha === "pago" || trilha === "organico" ? trilha : null,
      tags: etiquetasDe(String(form.get("etiquetas") ?? "")),
    })
    .where(eq(users.id, id));
  await registrarAcao(eu.id, "Editou dados da aluna", { tipo: "aluna", id, detalhe: u.email });
  revalidatePath(caminho(id));
  return ok("Dados salvos.");
}

export async function salvarAnotacoes(id: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u) return falha("Não achei essa aluna.");
  await db.update(users).set({ teamNotes: String(form.get("anotacoes") ?? "").slice(0, 10_000) }).where(eq(users.id, id));
  await registrarAcao(eu.id, "Editou anotações internas", { tipo: "aluna", id, detalhe: u.email });
  revalidatePath(caminho(id));
  return ok("Anotações salvas.");
}

export async function reenviarAcesso(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u) return falha("Não achei essa aluna.");
  const r = await enviarBoasVindas(u);
  await registrarAcao(eu.id, "Reenviou e-mail de acesso", { tipo: "aluna", id, detalhe: u.email });
  if (r === "desligada") return falha("A automação de boas-vindas está desligada. Liga em Automações e tenta de novo.");
  if (r === "erro") return falha("O e-mail não saiu. Olha o motivo em Automações, nos últimos e-mails.");
  return ok(r === "simulado" ? "E-mail gravado (sem Resend configurado, ele não sai de verdade)." : "E-mail de acesso reenviado.");
}

export async function gerarLinkEntrada(id: string): Promise<Resultado & { link?: string }> {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u) return falha("Não achei essa aluna.");
  if (u.role !== "aluna") return falha("Link de entrada direta é só pra alunas. Equipe entra com a senha.");
  const link = await criarLinkEntrada(id, { dias: 7 });
  await registrarAcao(eu.id, "Gerou link de entrada direta", { tipo: "aluna", id, detalhe: u.email });
  return { ok: true, link };
}

export async function mudarStatusConta(id: string, pausar: boolean): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u) return falha("Não achei essa aluna.");
  if (u.role !== "aluna") return falha("Pra mexer em alguém do time, usa a tela Equipe.");
  await db.update(users).set({ status: pausar ? "pausada" : "ativa", pausedReason: pausar ? "Pausado pelo time" : null }).where(eq(users.id, id));
  await registrarAcao(eu.id, pausar ? "Pausou a conta" : "Reativou a conta", { tipo: "aluna", id, detalhe: u.email });
  revalidatePath(caminho(id));
  return ok(pausar ? "Conta pausada. Ela cai na tela de suporte na hora." : "Conta reativada.");
}

export async function mudarMatricula(matriculaId: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  if (!ehUuid(matriculaId)) return falha("Não achei esse acesso.");
  const [m] = await db.select().from(enrollments).where(eq(enrollments.id, matriculaId)).limit(1);
  if (!m) return falha("Não achei esse acesso.");
  const op = String(form.get("op") ?? "");
  if (op === "pausar") {
    await db.update(enrollments).set({ status: "pausado", pausedReason: "Pausado pelo time" }).where(eq(enrollments.id, m.id));
  } else if (op === "reativar") {
    await db.update(enrollments).set({ status: "ativo", pausedReason: null }).where(eq(enrollments.id, m.id));
  } else if (op === "validade") {
    const validade = lerValidade(form);
    if (validade.erro) return falha(validade.erro);
    await db.update(enrollments).set({ endsAt: validade.fim, status: "ativo", pausedReason: null }).where(eq(enrollments.id, m.id));
  } else return falha("Escolhe o que fazer com esse acesso.");
  await registrarAcao(eu.id, `Acesso: ${op}`, { tipo: "aluna", id: m.userId, detalhe: `matrícula ${m.id}` });
  revalidatePath(caminho(m.userId));
  return ok(op === "pausar" ? "Acesso pausado." : op === "reativar" ? "Acesso reativado." : "Validade atualizada.");
}

export async function adicionarProduto(id: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u) return falha("Não achei essa aluna.");
  const produto = await produtoDoForm(form);
  if (!produto) return falha("Escolhe o produto.");
  const validade = lerValidade(form);
  if (validade.erro) return falha(validade.erro);
  await liberarAcesso({ email: u.email, productId: produto.id, origem: "manual", fim: validade.fim, mandarEmail: false });
  await registrarAcao(eu.id, "Liberou produto pra aluna", { tipo: "aluna", id, detalhe: `${u.email} · ${produto.name}` });
  revalidatePath(caminho(id));
  return ok("Produto liberado.");
}

export async function derrubarTodas(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u) return falha("Não achei essa aluna.");
  await derrubarSessoes(id);
  await registrarAcao(eu.id, "Derrubou todas as sessões", { tipo: "aluna", id, detalhe: u.email });
  revalidatePath(caminho(id));
  return ok("Todas as sessões foram derrubadas. Ela precisa digitar o e-mail de novo.");
}

export async function marcarAulaFeita(id: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u) return falha("Não achei essa aluna.");
  const aulaId = String(form.get("aulaId") ?? "");
  if (!ehUuid(aulaId)) return falha("Escolhe a aula.");
  const [aula] = await db.select({ id: lessons.id, number: lessons.number, title: lessons.title }).from(lessons).where(eq(lessons.id, aulaId)).limit(1);
  if (!aula) return falha("Não achei essa aula.");
  // Mesmo efeito de concluirAula(u, aula.id, { contaComoEstudo: false }), feito aqui porque a
  // lib hoje passa um Date cru dentro de sql`` e o driver recusa. Ver relatório.
  const agora = new Date();
  await db
    .insert(lessonProgress)
    .values({ userId: u.id, lessonId: aula.id, percent: 100, completed: true, completedAt: agora, updatedAt: agora })
    .onConflictDoUpdate({
      target: [lessonProgress.userId, lessonProgress.lessonId],
      set: { completed: true, percent: 100, completedAt: sql`coalesce(${lessonProgress.completedAt}, ${agora.toISOString()}::timestamptz)`, updatedAt: agora },
    });
  await avaliarMarcos(u);
  await registrarAcao(eu.id, "Marcou aula como feita", { tipo: "aluna", id, detalhe: `${u.email} · ${aula.number} ${aula.title}` });
  revalidatePath(caminho(id));
  return ok(`Aula ${aula.number} marcada como feita.`);
}

export async function verComoAluna(id: string) {
  const eu = await exigirEquipe("alunas");
  const u = await alunaOuErro(id);
  if (!u || u.role !== "aluna") redirect("/admin/alunas");
  (await cookies()).set(COOKIE_VER_COMO, valorVerComo(id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60,
  });
  await registrarAcao(eu.id, "Abriu a área como a aluna (somente leitura)", { tipo: "aluna", id, detalhe: u.email });
  redirect("/inicio");
}

