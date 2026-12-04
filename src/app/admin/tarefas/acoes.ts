"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { lessons, taskSubmissions, tasks, users, type TipoResposta } from "@/db/schema";
import { registrarAcao } from "@/lib/auditoria";
import { urlBase } from "@/lib/config";
import { dispararAutomacao } from "@/lib/email";
import { avaliarMarcos } from "@/lib/marcos";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { exigirEquipe } from "@/lib/sessao";

const TIPOS: TipoResposta[] = ["fiz", "texto", "link", "arquivo", "multipla"];
const texto = (form: FormData, campo: string) => String(form.get(campo) ?? "").trim();

export async function salvarTarefa(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const id = texto(form, "id");
  const title = texto(form, "titulo");
  let moduleId = texto(form, "modulo");
  const lessonId = texto(form, "aula") || null;
  const answerType = texto(form, "tipo") as TipoResposta;
  if (!title) return falha("Dê um título pra tarefa.");
  if (!TIPOS.includes(answerType)) return falha("Escolha como a aluna responde.");
  if (lessonId) {
    const [aula] = await db.select({ moduleId: lessons.moduleId }).from(lessons).where(eq(lessons.id, lessonId)).limit(1);
    if (!aula) return falha("Não achei essa aula. Atualize a página e tente de novo.");
    moduleId = aula.moduleId;
  }
  if (!moduleId) return falha("Escolha o módulo da tarefa.");
  const options = answerType === "multipla" ? texto(form, "opcoes").split("\n").map((o) => o.trim()).filter(Boolean) : [];
  if (answerType === "multipla" && options.length < 2) return falha("Múltipla escolha precisa de pelo menos 2 opções, uma por linha.");
  const prazo = texto(form, "prazo");
  const dueDays = prazo === "" ? null : Math.max(1, Math.round(Number(prazo)));
  if (dueDays !== null && !Number.isFinite(dueDays)) return falha("O prazo precisa ser um número de dias.");

  const dados = {
    title,
    instructions: texto(form, "instrucao"),
    moduleId,
    lessonId,
    answerType,
    options,
    needsApproval: !!form.get("aprova"),
    blocksNext: !!form.get("trava") && !!lessonId,
    milestoneId: texto(form, "marco") || null,
    dueDays,
  };
  if (id) {
    await db.update(tasks).set(dados).where(eq(tasks.id, id));
  } else {
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${tasks.sort}), -1)::int` }).from(tasks).where(eq(tasks.moduleId, moduleId));
    await db.insert(tasks).values({ ...dados, sort: max + 1 });
  }
  await registrarAcao(eu.id, id ? "Editou tarefa" : "Criou tarefa", { tipo: "tarefa", id: id || undefined, detalhe: title });
  revalidatePath("/", "layout");
  return ok("Tarefa salva.");
}

export async function excluirTarefa(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("conteudo");
  const [t] = await db.select({ title: tasks.title }).from(tasks).where(eq(tasks.id, id)).limit(1);
  await db.delete(tasks).where(eq(tasks.id, id));
  await registrarAcao(eu.id, "Excluiu tarefa", { tipo: "tarefa", id, detalhe: t?.title });
  revalidatePath("/", "layout");
  return ok("Tarefa excluída.");
}

/** Fila de revisão: aprovar ou pedir ajuste. A aluna é avisada por e-mail. */
export async function revisarEnvio(envioId: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("revisao");
  const decisao = texto(form, "decisao");
  const comentario = texto(form, "comentario");
  if (decisao !== "aprovar" && decisao !== "ajuste") return falha("Escolha aprovar ou pedir ajuste.");
  if (decisao === "ajuste" && !comentario) return falha("Escreva o que a aluna precisa ajustar. Ela recebe esse texto.");

  const [linha] = await db
    .select({ envio: taskSubmissions, tarefa: tasks, aluna: users })
    .from(taskSubmissions)
    .innerJoin(tasks, eq(tasks.id, taskSubmissions.taskId))
    .innerJoin(users, eq(users.id, taskSubmissions.userId))
    .where(eq(taskSubmissions.id, envioId))
    .limit(1);
  if (!linha) return falha("Não achei esse envio. Atualize a página.");
  if (linha.envio.status !== "enviada") return falha("Esse envio já foi revisado por outra pessoa do time.");

  const agora = new Date();
  await db
    .update(taskSubmissions)
    .set({ status: decisao === "aprovar" ? "aprovada" : "ajuste", teamComment: comentario || null, reviewedBy: eu.id, reviewedAt: agora, updatedAt: agora })
    .where(eq(taskSubmissions.id, envioId));

  if (decisao === "aprovar") await avaliarMarcos(linha.aluna);
  await dispararAutomacao(decisao === "aprovar" ? "tarefa_aprovada" : "tarefa_ajuste", linha.aluna, {
    vars: { tarefa: linha.tarefa.title, comentario },
    link: `${urlBase()}/tarefas`,
  }).catch((e) => console.error("email revisão", e));

  await registrarAcao(eu.id, decisao === "aprovar" ? "Aprovou tarefa" : "Pediu ajuste em tarefa", {
    tipo: "aluna",
    id: linha.aluna.id,
    detalhe: `${linha.tarefa.title} · ${linha.aluna.email}`,
  });
  revalidatePath("/", "layout");
  return ok(decisao === "aprovar" ? "Aprovada. A aluna foi avisada." : "Ajuste pedido. A aluna foi avisada.");
}
