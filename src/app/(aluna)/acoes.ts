"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  buttonClicks,
  comments,
  lessonButtons,
  notes,
  sessions,
  taskSubmissions,
  userMilestones,
  milestones,
  users,
  wallPosts,
  type Trilha,
} from "@/db/schema";
import { acharAula, jornadaDe, montarJornada, tarefasDaJornada } from "@/lib/jornada";
import { avaliarMarcos, marcarMarcosVistos } from "@/lib/marcos";
import { concluirAula, marcarDiaDeEstudo } from "@/lib/progresso";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { COOKIE_VER_COMO, exigirAluna, sair } from "@/lib/sessao";
import { arquivoDoForm, salvarArquivo } from "@/lib/storage";

const SO_LEITURA = "Você está vendo como a aluna (somente leitura). Nada foi alterado.";

export type MarcoGanho = { key: string; name: string; description: string; badge: string };
const resumir = (m: { key: string; name: string; description: string; badge: string }): MarcoGanho => ({
  key: m.key,
  name: m.name,
  description: m.description,
  badge: m.badge,
});

/* ------------------------------- onboarding ------------------------------- */

export async function salvarNome(_a: Resultado, form: FormData): Promise<Resultado> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  const nome = String(form.get("nome") ?? "").trim().slice(0, 60);
  if (nome.length < 2) return falha("Escreve como você quer ser chamada, com pelo menos 2 letras.");
  await db.update(users).set({ name: nome }).where(eq(users.id, v.usuario.id));
  revalidatePath("/", "layout");
  return ok();
}

export async function concluirOnboarding() {
  const v = await exigirAluna();
  if (!v.somenteLeitura && !v.usuario.onboardedAt) {
    await db.update(users).set({ onboardedAt: new Date() }).where(eq(users.id, v.usuario.id));
  }
  const jornada = await montarJornada(v.usuario);
  redirect(jornada.continuar ? `/aula/${jornada.continuar.aula.id}?tocar=1` : "/inicio");
}

/* ---------------------------------- trilha -------------------------------- */

export async function escolherTrilha(trilha: Trilha): Promise<Resultado> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  if (trilha !== "pago" && trilha !== "organico") return falha("Escolha uma das duas trilhas.");
  await db.update(users).set({ track: trilha }).where(eq(users.id, v.usuario.id));
  revalidatePath("/", "layout");
  return ok(trilha === "pago" ? "Trilha Pago escolhida. A outra continua aberta como extra." : "Trilha Orgânico escolhida. A outra continua aberta como extra.");
}

/* ----------------------------------- aula --------------------------------- */

export async function concluirAulaAcao(aulaId: string): Promise<Resultado & { marcos?: MarcoGanho[]; proximaId?: string | null; travaProxima?: string | null }> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  const achada = acharAula(await jornadaDe(v.usuario), aulaId);
  if (!achada) return falha("Não achei essa aula. Volta pro módulo e tenta de novo.");
  if (achada.aula.estado === "trancada") return falha(achada.aula.motivoTrava ?? "Essa aula ainda está trancada.");
  const marcos = await concluirAula(v.usuario, aulaId);

  // Recalcula: a próxima pode ter destravado (ou continuar presa numa tarefa).
  const depois = acharAula(await montarJornada(v.usuario), aulaId);
  const proxima = depois?.proxima ?? null;
  revalidatePath("/", "layout");
  return {
    ok: true,
    marcos: marcos.map(resumir),
    proximaId: proxima && proxima.aula.estado !== "trancada" ? proxima.aula.id : null,
    travaProxima: proxima?.aula.estado === "trancada" ? proxima.aula.motivoTrava : null,
  };
}

export async function salvarAnotacao(aulaId: string, texto: string): Promise<Resultado> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  const corpo = texto.slice(0, 10_000);
  if (!acharAula(await jornadaDe(v.usuario), aulaId)) return falha("Não achei essa aula.");
  if (corpo.trim() === "") {
    await db.delete(notes).where(and(eq(notes.userId, v.usuario.id), eq(notes.lessonId, aulaId)));
  } else {
    await db
      .insert(notes)
      .values({ userId: v.usuario.id, lessonId: aulaId, body: corpo })
      .onConflictDoUpdate({ target: [notes.userId, notes.lessonId], set: { body: corpo, updatedAt: new Date() } });
  }
  return ok();
}

export async function salvarVelocidade(velocidade: number) {
  const v = await exigirAluna();
  if (v.somenteLeitura) return;
  if (![1, 1.25, 1.5, 2].includes(velocidade)) return;
  await db.update(users).set({ playbackRate: velocidade }).where(eq(users.id, v.usuario.id));
}

export async function registrarClique(botaoId: string) {
  const v = await exigirAluna();
  if (v.somenteLeitura || v.equipe) return;
  const [b] = await db.select({ id: lessonButtons.id }).from(lessonButtons).where(eq(lessonButtons.id, botaoId)).limit(1);
  if (b) await db.insert(buttonClicks).values({ buttonId: b.id, userId: v.usuario.id });
}

export async function comentar(aulaId: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  const texto = String(form.get("comentario") ?? "").trim().slice(0, 1000);
  if (texto.length < 2) return falha("Escreve seu comentário antes de enviar.");
  const achada = acharAula(await jornadaDe(v.usuario), aulaId);
  if (!achada || !achada.aula.commentsEnabled || achada.aula.estado === "trancada") return falha("Os comentários não estão abertos nesta aula.");
  await db.insert(comments).values({ lessonId: aulaId, userId: v.usuario.id, body: texto, status: v.equipe ? "aprovado" : "pendente" });
  revalidatePath(`/aula/${aulaId}`);
  return ok(v.equipe ? "Comentário publicado." : "Comentário enviado. Ele aparece assim que o time aprovar.");
}

/* ---------------------------------- tarefas ------------------------------- */

export async function enviarTarefa(tarefaId: string, _a: Resultado, form: FormData): Promise<Resultado & { marcos?: MarcoGanho[] }> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  const jornada = await jornadaDe(v.usuario);
  const item = tarefasDaJornada(jornada).find((x) => x.tarefa.id === tarefaId);
  if (!item) return falha("Essa tarefa ainda não está liberada pra você.");
  const t = item.tarefa;
  if (t.estado === "aprovada") return falha("Essa tarefa já foi aprovada. Não precisa enviar de novo.");

  let resposta = String(form.get("resposta") ?? "").trim().slice(0, 4000);
  let arquivoUrl: string | null = t.envio?.fileUrl ?? null;

  if (t.answerType === "fiz") resposta = "Feito";
  if (t.answerType === "texto" && resposta.length < 2) return falha("Escreve sua resposta antes de enviar.");
  if (t.answerType === "link") {
    if (!/^https?:\/\/\S+\.\S+/i.test(resposta)) return falha("Cola o link completo, começando com https://");
  }
  if (t.answerType === "multipla" && !t.options.includes(resposta)) return falha("Escolhe uma das opções antes de enviar.");
  if (t.answerType === "arquivo") {
    const arquivo = arquivoDoForm(form, "arquivo");
    if (arquivo) {
      if (!/^(image\/|application\/pdf)/.test(arquivo.type)) return falha("Envia uma imagem (print) ou um PDF.");
      try {
        arquivoUrl = (await salvarArquivo(arquivo, `tarefas/${v.usuario.id}`)).url;
      } catch (e) {
        return falha(e instanceof Error ? e.message : "Não consegui guardar o arquivo. Tenta de novo.");
      }
    }
    if (!arquivoUrl) return falha("Escolhe o print ou arquivo antes de enviar.");
  }

  const agora = new Date();
  await db
    .insert(taskSubmissions)
    .values({ taskId: t.id, userId: v.usuario.id, answer: resposta, fileUrl: arquivoUrl, status: "enviada" })
    .onConflictDoUpdate({
      target: [taskSubmissions.taskId, taskSubmissions.userId],
      set: { answer: resposta, fileUrl: arquivoUrl, status: "enviada", teamComment: null, reviewedAt: null, reviewedBy: null, updatedAt: agora },
    });
  await marcarDiaDeEstudo(v.usuario.id);
  const marcos = await avaliarMarcos(v.usuario);
  revalidatePath("/", "layout");
  return {
    ok: true,
    mensagem: t.needsApproval ? "Tarefa enviada. O time vai olhar e te avisar." : "Tarefa enviada. Boa!",
    marcos: marcos.map(resumir),
  };
}

/* ----------------------------------- perfil ------------------------------- */

export async function atualizarPerfil(_a: Resultado, form: FormData): Promise<Resultado> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  const nome = String(form.get("nome") ?? "").trim().slice(0, 60);
  if (nome.length < 2) return falha("O nome precisa ter pelo menos 2 letras.");
  const muda: { name: string; photoUrl?: string } = { name: nome };
  const foto = arquivoDoForm(form, "foto");
  if (foto) {
    if (!foto.type.startsWith("image/")) return falha("A foto precisa ser uma imagem.");
    try {
      muda.photoUrl = (await salvarArquivo(foto, `fotos/${v.usuario.id}`)).url;
    } catch (e) {
      return falha(e instanceof Error ? e.message : "Não consegui guardar a foto. Tenta outra.");
    }
  }
  await db.update(users).set(muda).where(eq(users.id, v.usuario.id));
  if (muda.photoUrl || nome !== v.usuario.name) {
    await db
      .update(wallPosts)
      .set({ name: nome, ...(muda.photoUrl ? { photoUrl: muda.photoUrl } : {}) })
      .where(eq(wallPosts.userId, v.usuario.id));
  }
  revalidatePath("/", "layout");
  return ok("Perfil atualizado.");
}

export async function desconectarAparelho(sessaoId: string): Promise<Resultado> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.id, sessaoId), eq(sessions.userId, v.usuario.id), isNull(sessions.revokedAt)));
  revalidatePath("/perfil");
  return ok("Aparelho desconectado.");
}

export async function sairDaConta() {
  await sair();
  redirect("/entrar");
}

export async function entrarNoMural(_a: Resultado, form: FormData): Promise<Resultado> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  const pais = String(form.get("pais") ?? "").trim().slice(0, 40);
  if (pais.length < 2) return falha("Conta de qual país veio a sua venda.");
  const [tem] = await db
    .select({ id: userMilestones.milestoneId })
    .from(userMilestones)
    .innerJoin(milestones, eq(milestones.id, userMilestones.milestoneId))
    .where(and(eq(userMilestones.userId, v.usuario.id), eq(milestones.key, "primeira_venda")))
    .limit(1);
  if (!tem) return falha("O mural abre pra você assim que sua primeira venda for aprovada.");
  await db
    .insert(wallPosts)
    .values({ userId: v.usuario.id, name: v.usuario.name, photoUrl: v.usuario.photoUrl, country: pais })
    .onConflictDoUpdate({ target: wallPosts.userId, set: { country: pais, name: v.usuario.name, photoUrl: v.usuario.photoUrl } });
  revalidatePath("/mural");
  revalidatePath("/perfil");
  return ok("Você está no mural. Parabéns de novo!");
}

export async function sairDoMural(): Promise<Resultado> {
  const v = await exigirAluna();
  if (v.somenteLeitura) return falha(SO_LEITURA);
  await db.delete(wallPosts).where(eq(wallPosts.userId, v.usuario.id));
  revalidatePath("/mural");
  revalidatePath("/perfil");
  return ok("Pronto, tirei você do mural.");
}

/* ------------------------------ sino e marcos ----------------------------- */

export async function marcarSinoVisto() {
  const v = await exigirAluna();
  if (v.somenteLeitura) return;
  await db.update(users).set({ bellSeenAt: new Date() }).where(eq(users.id, v.usuario.id));
}

export async function marcosVistos() {
  const v = await exigirAluna();
  if (v.somenteLeitura) return;
  await marcarMarcosVistos(v.usuario.id);
}

export async function sairVerComo() {
  const v = await exigirAluna();
  (await cookies()).delete(COOKIE_VER_COMO);
  redirect(v.somenteLeitura ? `/admin/alunas/${v.usuario.id}` : "/admin");
}
