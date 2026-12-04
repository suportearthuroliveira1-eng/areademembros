import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, desc, eq, sql } from "drizzle-orm";
import { Eye } from "lucide-react";
import { CabecalhoAdmin } from "@/components/admin/base";
import { BotoesAula, Materiais, ModeracaoComentarios, TarefasAula } from "@/components/admin/conteudo/extras-aula";
import { FormAula } from "@/components/admin/conteudo/form-aula";
import { Botao } from "@/components/ui/botao";
import { db } from "@/db";
import { buttonClicks, comments, lessonButtons, lessonFiles, lessons, milestones, taskSubmissions, tasks, users } from "@/db/schema";
import { carregarOpcoes, mostrarDuracao } from "@/lib/admin/conteudo";
import { exigirEquipe } from "@/lib/sessao";

export const metadata: Metadata = { title: "Editar aula" };

export default async function EditarAula({ params }: { params: Promise<{ id: string }> }) {
  await exigirEquipe("conteudo");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [[a], { fases, modulos, opcoes }, materiais, botoes, tarefasAula, marcos, coment] = await Promise.all([
    db.select().from(lessons).where(eq(lessons.id, id)).limit(1),
    carregarOpcoes(),
    db.select().from(lessonFiles).where(eq(lessonFiles.lessonId, id)).orderBy(asc(lessonFiles.sort)),
    db
      .select({
        id: lessonButtons.id,
        label: lessonButtons.label,
        url: lessonButtons.url,
        style: lessonButtons.style,
        target: lessonButtons.target,
        cliques: sql<number>`(select count(distinct ${buttonClicks.userId}) from ${buttonClicks} where ${buttonClicks.buttonId} = ${lessonButtons.id})::int`,
      })
      .from(lessonButtons)
      .where(eq(lessonButtons.lessonId, id))
      .orderBy(asc(lessonButtons.sort)),
    db
      .select({
        tarefa: tasks,
        envios: sql<number>`(select count(*) from ${taskSubmissions} where ${taskSubmissions.taskId} = ${tasks.id})::int`,
      })
      .from(tasks)
      .where(eq(tasks.lessonId, id))
      .orderBy(asc(tasks.sort)),
    db.select({ id: milestones.id, name: milestones.name }).from(milestones).orderBy(asc(milestones.sort)),
    db
      .select({ id: comments.id, body: comments.body, status: comments.status, createdAt: comments.createdAt, nome: users.name, email: users.email })
      .from(comments)
      .innerJoin(users, eq(users.id, comments.userId))
      .where(eq(comments.lessonId, id))
      .orderBy(desc(comments.createdAt))
      .limit(100),
  ]);
  if (!a) notFound();
  const cores = new Map(fases.map((f) => [f.id, f.color]));

  return (
    <>
      <CabecalhoAdmin titulo={a.title} descricao={a.number ? `Aula ${a.number}` : "Aula"} voltar={{ href: `/admin/conteudo/modulo/${a.moduleId}`, texto: "Módulo" }}>
        <Botao asChild variante="neutro" tamanho="medio" largura="celular">
          <a href={`/aula/${a.id}`} target="_blank" rel="noopener noreferrer">
            <Eye className="size-5" /> Pré-visualizar como aluna
          </a>
        </Botao>
      </CabecalhoAdmin>

      <div className="space-y-5">
        <FormAula
          key={a.id}
          aula={{
            id: a.id,
            title: a.title,
            number: a.number,
            moduleId: a.moduleId,
            kind: a.kind,
            videoUrl: a.videoUrl,
            duracao: mostrarDuracao(a.durationSec),
            thumbUrl: a.thumbUrl,
            captionsUrl: a.captionsUrl,
            description: a.description,
            commentsEnabled: a.commentsEnabled,
            unlockRule: a.unlockRule,
            status: a.status,
            publishAt: a.publishAt?.toISOString() ?? null,
          }}
          modulos={modulos.map((m) => ({ id: m.id, rotulo: `${m.number ? m.number + " · " : ""}${m.title}`, cor: cores.get(m.phaseId) ?? "#0F5C4A" }))}
          opcoes={opcoes}
        />
        <BotoesAula aulaId={a.id} botoes={botoes} />
        <Materiais aulaId={a.id} materiais={materiais.map((m) => ({ id: m.id, name: m.name, url: m.url, size: m.size }))} />
        <TarefasAula
          aulaId={a.id}
          moduloId={a.moduleId}
          marcos={marcos}
          tarefas={tarefasAula.map(({ tarefa: t, envios }) => ({
            id: t.id,
            title: t.title,
            instructions: t.instructions,
            moduleId: t.moduleId,
            lessonId: t.lessonId,
            answerType: t.answerType,
            options: t.options,
            needsApproval: t.needsApproval,
            blocksNext: t.blocksNext,
            milestoneId: t.milestoneId,
            dueDays: t.dueDays,
            envios,
          }))}
        />
        {a.commentsEnabled || coment.length > 0 ? (
          <ModeracaoComentarios
            ligado={a.commentsEnabled}
            comentarios={coment.map((c) => ({ id: c.id, body: c.body, status: c.status, nome: c.nome || c.email, quando: c.createdAt.toISOString() }))}
          />
        ) : null}
      </div>
    </>
  );
}
