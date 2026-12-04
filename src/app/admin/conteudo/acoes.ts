"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  comments,
  lessonButtons,
  lessonFiles,
  lessons,
  moduleProducts,
  modules,
  phases,
  tasks,
  type RegraDesbloqueio,
  type StatusConteudo,
  type TipoAula,
  type TrilhaModulo,
} from "@/db/schema";
import { lerDuracao, lerRegra, lerStatus } from "@/lib/admin/conteudo";
import { registrarAcao } from "@/lib/auditoria";
import { limparHtml } from "@/lib/html";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { exigirEquipe } from "@/lib/sessao";
import { arquivoDoForm, salvarArquivo } from "@/lib/storage";
import { buscarDuracao, lerVideo } from "@/lib/video";

function atualizarTudo() {
  revalidatePath("/", "layout");
}

const texto = (form: FormData, campo: string) => String(form.get(campo) ?? "").trim();

async function subir(form: FormData, campo: string, pasta: string, opts: { imagem?: boolean; extensoes?: string[] } = {}) {
  const arquivo = arquivoDoForm(form, campo);
  if (!arquivo) return null;
  if (opts.imagem && !arquivo.type.startsWith("image/")) throw new Error("Esse arquivo não é uma imagem. Use JPG, PNG ou WebP.");
  if (opts.extensoes && !opts.extensoes.some((e) => arquivo.name.toLowerCase().endsWith(e))) {
    throw new Error(`Esse arquivo precisa terminar em ${opts.extensoes.join(" ou ")}.`);
  }
  return salvarArquivo(arquivo, pasta);
}

/* --------------------------------- fases ---------------------------------- */

export async function salvarFase(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const id = texto(form, "id");
  const name = texto(form, "nome");
  const color = texto(form, "cor");
  if (!name) return falha("Dê um nome pra fase.");
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return falha("Escolha uma cor pra fase.");
  if (id) {
    await db.update(phases).set({ name, color }).where(eq(phases.id, id));
    await registrarAcao(eu.id, "Editou fase", { tipo: "fase", id, detalhe: name });
  } else {
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${phases.sort}), -1)::int` }).from(phases);
    const [nova] = await db.insert(phases).values({ name, color, sort: max + 1 }).returning();
    await registrarAcao(eu.id, "Criou fase", { tipo: "fase", id: nova.id, detalhe: name });
  }
  atualizarTudo();
  return ok("Fase salva.");
}

export async function excluirFase(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const [tem] = await db.select({ id: modules.id }).from(modules).where(eq(modules.phaseId, id)).limit(1);
  if (tem) return falha("Essa fase ainda tem módulos. Mova ou exclua os módulos antes.");
  await db.delete(phases).where(eq(phases.id, id));
  await registrarAcao(eu.id, "Excluiu fase", { tipo: "fase", id });
  atualizarTudo();
  return ok("Fase excluída.");
}

/* ------------------------------- reordenar -------------------------------- */

/** Grava a ordem nova. Pra módulo, `paiId` é a fase; pra aula, o módulo. */
export async function reordenar(tipo: "fase" | "modulo" | "aula", paiId: string | null, ids: string[]): Promise<Resultado> {
  await exigirEquipe("conteudo");
  if (ids.length === 0) return ok();
  if (tipo === "fase") {
    for (const [i, id] of ids.entries()) await db.update(phases).set({ sort: i }).where(eq(phases.id, id));
  } else if (tipo === "modulo") {
    if (!paiId) return falha("Faltou a fase de destino.");
    for (const [i, id] of ids.entries()) await db.update(modules).set({ sort: i, phaseId: paiId }).where(eq(modules.id, id));
  } else {
    if (!paiId) return falha("Faltou o módulo de destino.");
    for (const [i, id] of ids.entries()) await db.update(lessons).set({ sort: i, moduleId: paiId }).where(eq(lessons.id, id));
    // a tarefa acompanha a aula quando ela muda de módulo
    await db.update(tasks).set({ moduleId: paiId }).where(inArray(tasks.lessonId, ids));
  }
  atualizarTudo();
  return ok();
}

export async function mudarStatus(tipo: "modulo" | "aula", id: string, status: Exclude<StatusConteudo, "agendado">): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  if (tipo === "modulo") await db.update(modules).set({ status, publishAt: null }).where(eq(modules.id, id));
  else await db.update(lessons).set({ status, publishAt: null }).where(eq(lessons.id, id));
  await registrarAcao(eu.id, status === "publicado" ? "Publicou" : "Despublicou", { tipo, id });
  atualizarTudo();
  return ok(status === "publicado" ? "Publicado. As alunas já veem." : "Despublicado. Voltou pra rascunho.");
}

/* -------------------------------- módulos --------------------------------- */

export async function salvarModulo(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const id = texto(form, "id");
  const title = texto(form, "titulo");
  const phaseId = texto(form, "fase");
  if (!title) return falha("Dê um título pro módulo.");
  if (!phaseId) return falha("Escolha a fase do módulo. Se ainda não existe, crie a fase na tela de Conteúdo.");
  const regra = lerRegra(form);
  if ("erro" in regra) return falha(regra.erro);
  if (regra.regra.tipo === "apos_modulo" && regra.regra.moduloId === id) return falha("O módulo não pode depender dele mesmo. Escolha outro módulo.");
  const st = lerStatus(form);
  if ("erro" in st) return falha(st.erro);
  const etapa = texto(form, "etapa");

  let capa: string | null | undefined;
  let banner: string | null | undefined;
  try {
    capa = (await subir(form, "capa", "capas", { imagem: true }))?.url;
    banner = (await subir(form, "banner", "capas", { imagem: true }))?.url;
  } catch (e) {
    return falha(e instanceof Error ? e.message : "Não consegui guardar a imagem. Tenta de novo.");
  }
  if (!capa && form.get("remover_capa")) capa = null;
  if (!banner && form.get("remover_banner")) banner = null;

  const dados = {
    title,
    number: texto(form, "numero"),
    description: texto(form, "descricao"),
    phaseId,
    track: (texto(form, "trilha") || "nucleo") as TrilhaModulo,
    stage: etapa === "" ? null : Math.max(0, Math.min(7, Number(etapa))),
    unlockRule: regra.regra,
    status: st.status,
    publishAt: st.publishAt,
    ...(capa !== undefined ? { coverUrl: capa } : {}),
    ...(banner !== undefined ? { bannerUrl: banner } : {}),
  };

  let moduloId = id;
  if (id) {
    await db.update(modules).set(dados).where(eq(modules.id, id));
  } else {
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${modules.sort}), -1)::int` }).from(modules).where(eq(modules.phaseId, phaseId));
    const [novo] = await db.insert(modules).values({ ...dados, sort: max + 1 }).returning();
    moduloId = novo.id;
  }

  const produtos = form.getAll("produtos").map(String).filter(Boolean);
  await db.delete(moduleProducts).where(eq(moduleProducts.moduleId, moduloId));
  if (produtos.length) await db.insert(moduleProducts).values(produtos.map((productId) => ({ moduleId: moduloId, productId })));

  await registrarAcao(eu.id, id ? "Editou módulo" : "Criou módulo", { tipo: "modulo", id: moduloId, detalhe: title });
  atualizarTudo();
  if (!id) redirect(`/admin/conteudo/modulo/${moduloId}?criado=1`);
  return ok("Módulo salvo.");
}

/** Copia o registro sem as chaves que o banco gera de novo. */
function sem<T extends object, K extends keyof T>(o: T, ...chaves: K[]): Omit<T, K> {
  const copia = { ...o };
  for (const k of chaves) delete copia[k];
  return copia;
}

function remapear(regra: RegraDesbloqueio, aulas: Map<string, string>, tarefas: Map<string, string>): RegraDesbloqueio {
  if (regra.tipo === "apos_aula" && aulas.has(regra.aulaId)) return { tipo: "apos_aula", aulaId: aulas.get(regra.aulaId)! };
  if (regra.tipo === "tarefa" && tarefas.has(regra.tarefaId)) return { tipo: "tarefa", tarefaId: tarefas.get(regra.tarefaId)! };
  return regra;
}

/** Copia aulas (com botões, materiais e tarefas) pra dentro de um módulo. */
async function copiarAulas(originais: (typeof lessons.$inferSelect)[], moduloDestino: string, opts: { sufixo?: string; rascunho?: boolean; sortBase?: number }) {
  const mapaAulas = new Map<string, string>();
  const mapaTarefas = new Map<string, string>();
  for (const [i, a] of originais.entries()) {
    const resto = sem(a, "id", "createdAt");
    const [nova] = await db
      .insert(lessons)
      .values({
        ...resto,
        moduleId: moduloDestino,
        title: a.title + (opts.sufixo ?? ""),
        status: opts.rascunho ? "rascunho" : a.status,
        publishAt: opts.rascunho ? null : a.publishAt,
        sort: opts.sortBase != null ? opts.sortBase + i : a.sort,
      })
      .returning();
    mapaAulas.set(a.id, nova.id);
  }
  const ids = originais.map((a) => a.id);
  if (ids.length === 0) return { mapaAulas, mapaTarefas };
  const [botoes, arquivos, tars] = await Promise.all([
    db.select().from(lessonButtons).where(inArray(lessonButtons.lessonId, ids)),
    db.select().from(lessonFiles).where(inArray(lessonFiles.lessonId, ids)),
    db.select().from(tasks).where(inArray(tasks.lessonId, ids)),
  ]);
  if (botoes.length) await db.insert(lessonButtons).values(botoes.map((b) => ({ ...sem(b, "id"), lessonId: mapaAulas.get(b.lessonId)! })));
  if (arquivos.length) await db.insert(lessonFiles).values(arquivos.map((f) => ({ ...sem(f, "id"), lessonId: mapaAulas.get(f.lessonId)! })));
  for (const t of tars) {
    const resto = sem(t, "id", "createdAt");
    const [nova] = await db.insert(tasks).values({ ...resto, moduleId: moduloDestino, lessonId: mapaAulas.get(t.lessonId!)! }).returning();
    mapaTarefas.set(t.id, nova.id);
  }
  // regras que apontavam pra aulas/tarefas copiadas passam a apontar pras cópias
  for (const a of originais) {
    const nova = remapear(a.unlockRule, mapaAulas, mapaTarefas);
    if (nova !== a.unlockRule) await db.update(lessons).set({ unlockRule: nova }).where(eq(lessons.id, mapaAulas.get(a.id)!));
  }
  return { mapaAulas, mapaTarefas };
}

export async function duplicarModulo(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const [orig] = await db.select().from(modules).where(eq(modules.id, id)).limit(1);
  if (!orig) return falha("Não achei esse módulo. Atualize a página.");
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${modules.sort}), -1)::int` }).from(modules).where(eq(modules.phaseId, orig.phaseId));
  const resto = sem(orig, "id", "createdAt");
  const [novo] = await db
    .insert(modules)
    .values({ ...resto, title: `${orig.title} (cópia)`, status: "rascunho", publishAt: null, sort: max + 1 })
    .returning();
  const vinculos = await db.select().from(moduleProducts).where(eq(moduleProducts.moduleId, id));
  if (vinculos.length) await db.insert(moduleProducts).values(vinculos.map((v) => ({ moduleId: novo.id, productId: v.productId })));
  const aulas = await db.select().from(lessons).where(eq(lessons.moduleId, id)).orderBy(asc(lessons.sort));
  await copiarAulas(aulas, novo.id, {});
  // tarefas do módulo sem aula
  const soltas = await db.select().from(tasks).where(and(eq(tasks.moduleId, id), sql`${tasks.lessonId} is null`));
  if (soltas.length) await db.insert(tasks).values(soltas.map((t) => ({ ...sem(t, "id", "createdAt"), moduleId: novo.id })));
  await registrarAcao(eu.id, "Duplicou módulo", { tipo: "modulo", id: novo.id, detalhe: orig.title });
  atualizarTudo();
  return ok("Módulo duplicado. A cópia nasceu como rascunho.");
}

export async function excluirModulo(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const [orig] = await db.select({ title: modules.title }).from(modules).where(eq(modules.id, id)).limit(1);
  await db.delete(modules).where(eq(modules.id, id));
  await registrarAcao(eu.id, "Excluiu módulo", { tipo: "modulo", id, detalhe: orig?.title });
  atualizarTudo();
  return ok("Módulo excluído.");
}

/* --------------------------------- aulas ---------------------------------- */

export async function salvarAula(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const id = texto(form, "id");
  const title = texto(form, "titulo");
  const moduleId = texto(form, "modulo");
  if (!title) return falha("Dê um título pra aula.");
  if (!moduleId) return falha("Escolha em qual módulo essa aula fica.");
  const regra = lerRegra(form);
  if ("erro" in regra) return falha(regra.erro);
  if (regra.regra.tipo === "apos_aula" && regra.regra.aulaId === id) return falha("A aula não pode depender dela mesma. Escolha outra aula.");
  const st = lerStatus(form);
  if ("erro" in st) return falha(st.erro);

  const videoUrl = texto(form, "video");
  const info = lerVideo(videoUrl);
  if (videoUrl && !info) return falha("Não reconheci esse link de vídeo. Cole o link do YouTube, Vimeo, Panda, Vturb ou de um arquivo .mp4.");

  let thumb: string | null | undefined;
  let legenda: string | null | undefined;
  try {
    thumb = (await subir(form, "miniatura", "miniaturas", { imagem: true }))?.url;
    legenda = (await subir(form, "legenda", "legendas", { extensoes: [".vtt"] }))?.url;
  } catch (e) {
    return falha(e instanceof Error ? e.message : "Não consegui guardar o arquivo. Tenta de novo.");
  }
  if (!thumb && form.get("remover_miniatura")) thumb = null;
  if (!legenda && form.get("remover_legenda")) legenda = null;

  let durationSec = lerDuracao(texto(form, "duracao"));
  if (!durationSec && videoUrl) durationSec = (await buscarDuracao(videoUrl)) ?? 0;

  const dados = {
    title,
    number: texto(form, "numero"),
    moduleId,
    kind: (texto(form, "tipo") || "aula") as TipoAula,
    videoUrl: videoUrl || null,
    videoProvider: info?.provedor ?? null,
    durationSec,
    description: limparHtml(String(form.get("descricao") ?? "")),
    commentsEnabled: !!form.get("comentarios"),
    unlockRule: regra.regra,
    status: st.status,
    publishAt: st.publishAt,
    ...(thumb !== undefined ? { thumbUrl: thumb } : {}),
    ...(legenda !== undefined ? { captionsUrl: legenda } : {}),
  };

  let aulaId = id;
  if (id) {
    await db.update(lessons).set(dados).where(eq(lessons.id, id));
    await db.update(tasks).set({ moduleId }).where(eq(tasks.lessonId, id));
  } else {
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${lessons.sort}), -1)::int` }).from(lessons).where(eq(lessons.moduleId, moduleId));
    const [nova] = await db.insert(lessons).values({ ...dados, sort: max + 1 }).returning();
    aulaId = nova.id;
  }
  await registrarAcao(eu.id, id ? "Editou aula" : "Criou aula", { tipo: "aula", id: aulaId, detalhe: title });
  atualizarTudo();
  if (!id) redirect(`/admin/conteudo/aula/${aulaId}?criada=1`);
  return ok("Aula salva.");
}

export async function duplicarAula(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const [orig] = await db.select().from(lessons).where(eq(lessons.id, id)).limit(1);
  if (!orig) return falha("Não achei essa aula. Atualize a página.");
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${lessons.sort}), -1)::int` }).from(lessons).where(eq(lessons.moduleId, orig.moduleId));
  const { mapaAulas } = await copiarAulas([orig], orig.moduleId, { sufixo: " (cópia)", rascunho: true, sortBase: max + 1 });
  await registrarAcao(eu.id, "Duplicou aula", { tipo: "aula", id: mapaAulas.get(id), detalhe: orig.title });
  atualizarTudo();
  return ok("Aula duplicada. A cópia nasceu como rascunho.");
}

export async function excluirAula(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const [orig] = await db.select({ title: lessons.title }).from(lessons).where(eq(lessons.id, id)).limit(1);
  await db.delete(lessons).where(eq(lessons.id, id));
  await registrarAcao(eu.id, "Excluiu aula", { tipo: "aula", id, detalhe: orig?.title });
  atualizarTudo();
  return ok("Aula excluída.");
}

/* -------------------------------- materiais ------------------------------- */

export async function adicionarMaterial(aulaId: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const arquivos = form.getAll("arquivos").filter((v): v is File => typeof v === "object" && "size" in v && v.size > 0);
  if (arquivos.length === 0) return falha("Escolha pelo menos um arquivo pra subir.");
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${lessonFiles.sort}), -1)::int` }).from(lessonFiles).where(eq(lessonFiles.lessonId, aulaId));
  try {
    for (const [i, arquivo] of arquivos.entries()) {
      const salvo = await salvarArquivo(arquivo, "materiais");
      await db.insert(lessonFiles).values({ lessonId: aulaId, name: salvo.nome, url: salvo.url, size: salvo.tamanho, sort: max + 1 + i });
    }
  } catch (e) {
    return falha(e instanceof Error ? e.message : "Não consegui guardar o arquivo. Tenta de novo.");
  }
  await registrarAcao(eu.id, "Adicionou material", { tipo: "aula", id: aulaId, detalhe: arquivos.map((a) => a.name).join(", ") });
  atualizarTudo();
  return ok(arquivos.length === 1 ? "Material adicionado." : `${arquivos.length} materiais adicionados.`);
}

export async function renomearMaterial(id: string, _a: Resultado, form: FormData): Promise<Resultado> {
  await exigirEquipe("conteudo");
  const name = texto(form, "nome");
  if (!name) return falha("O material precisa de um nome.");
  await db.update(lessonFiles).set({ name }).where(eq(lessonFiles.id, id));
  atualizarTudo();
  return ok("Nome trocado.");
}

export async function removerMaterial(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  await db.delete(lessonFiles).where(eq(lessonFiles.id, id));
  await registrarAcao(eu.id, "Removeu material", { tipo: "material", id });
  atualizarTudo();
  return ok("Material removido.");
}

/* --------------------------------- botões --------------------------------- */

export async function salvarBotao(aulaId: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const id = texto(form, "id");
  const label = texto(form, "texto");
  const url = texto(form, "link");
  const target = (texto(form, "abre") || "nova") as "mesma" | "nova" | "app";
  const style = (texto(form, "estilo") || "secundario") as "principal" | "secundario" | "texto";
  if (!label) return falha("Escreva o texto do botão.");
  if (!url) return falha("Cole o link que o botão abre.");
  if (target !== "app" && !/^(https?:\/\/|\/|mailto:|tel:)/i.test(url)) {
    return falha("O link precisa começar com https:// (ou com / se for uma tela da própria área).");
  }
  if (id) {
    await db.update(lessonButtons).set({ label, url, style, target }).where(eq(lessonButtons.id, id));
  } else {
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${lessonButtons.sort}), -1)::int` }).from(lessonButtons).where(eq(lessonButtons.lessonId, aulaId));
    await db.insert(lessonButtons).values({ lessonId: aulaId, label, url, style, target, sort: max + 1 });
  }
  await registrarAcao(eu.id, id ? "Editou botão" : "Criou botão", { tipo: "aula", id: aulaId, detalhe: label });
  atualizarTudo();
  return ok("Botão salvo.");
}

export async function removerBotao(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  await db.delete(lessonButtons).where(eq(lessonButtons.id, id));
  await registrarAcao(eu.id, "Removeu botão", { tipo: "botao", id });
  atualizarTudo();
  return ok("Botão removido.");
}

export async function reordenarBotoes(ids: string[]): Promise<Resultado> {
  await exigirEquipe("conteudo");
  for (const [i, id] of ids.entries()) await db.update(lessonButtons).set({ sort: i }).where(eq(lessonButtons.id, id));
  atualizarTudo();
  return ok();
}

/* ------------------------------- comentários ------------------------------ */

export async function moderarComentario(id: string, status: "aprovado" | "oculto"): Promise<Resultado> {
  const eu = await exigirEquipe("tarefas");
  await db.update(comments).set({ status }).where(eq(comments.id, id));
  await registrarAcao(eu.id, status === "aprovado" ? "Aprovou comentário" : "Ocultou comentário", { tipo: "comentario", id });
  atualizarTudo();
  return ok(status === "aprovado" ? "Comentário aprovado." : "Comentário ocultado.");
}
