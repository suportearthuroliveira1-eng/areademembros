import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, sql } from "drizzle-orm";
import { PartyPopper } from "lucide-react";
import { CabecalhoAdmin } from "@/components/admin/base";
import { CartaoRevisao, ListaTarefas, type GrupoTarefas } from "@/components/admin/conteudo/tarefas";
import { EstadoVazio } from "@/components/ui/card";
import { db } from "@/db";
import { lessons, milestones, modules, taskSubmissions, tasks, users } from "@/db/schema";
import { carregarOpcoes } from "@/lib/admin/conteudo";
import { pode } from "@/lib/permissoes";
import { exigirEquipe } from "@/lib/sessao";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Tarefas" };

export default async function PaginaTarefas({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const eu = await exigirEquipe("tarefas");
  const sp = await searchParams;
  const podeRevisar = pode(eu.role, "revisao");
  const podeEditar = pode(eu.role, "conteudo");

  const fila = podeRevisar
    ? await db
        .select({ envio: taskSubmissions, tarefa: tasks, aluna: users, modulo: modules, marco: milestones.name })
        .from(taskSubmissions)
        .innerJoin(tasks, eq(tasks.id, taskSubmissions.taskId))
        .innerJoin(users, eq(users.id, taskSubmissions.userId))
        .innerJoin(modules, eq(modules.id, tasks.moduleId))
        .leftJoin(milestones, eq(milestones.id, tasks.milestoneId))
        .where(and(eq(taskSubmissions.status, "enviada"), eq(tasks.needsApproval, true)))
        .orderBy(asc(taskSubmissions.updatedAt))
        .limit(100)
    : [];

  const aba = !podeRevisar ? "todas" : sp.aba === "todas" ? "todas" : sp.aba === "revisao" ? "revisao" : fila.length > 0 ? "revisao" : "todas";

  const abas = [
    ...(podeRevisar ? [{ id: "revisao", texto: "Fila de revisão", n: fila.length }] : []),
    { id: "todas", texto: "Todas as tarefas", n: 0 },
  ];

  let conteudo: React.ReactNode;
  if (aba === "revisao") {
    conteudo =
      fila.length === 0 ? (
        <EstadoVazio icone={<PartyPopper className="size-6" />} titulo="Fila zerada" texto="Nenhuma tarefa esperando revisão. Quando uma aluna enviar, aparece aqui." />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {fila.map((f) => (
            <CartaoRevisao
              key={f.envio.id}
              envio={{
                id: f.envio.id,
                tarefa: f.tarefa.title,
                tipo: f.tarefa.answerType,
                modulo: `${f.modulo.number ? "Módulo " + f.modulo.number + " · " : ""}${f.modulo.title}`,
                alunaId: f.aluna.id,
                alunaNome: f.aluna.name,
                alunaFoto: f.aluna.photoUrl,
                alunaEmail: f.aluna.email,
                resposta: f.envio.answer,
                arquivo: f.envio.fileUrl,
                quando: f.envio.updatedAt.toISOString(),
                marco: f.marco,
              }}
            />
          ))}
        </div>
      );
  } else {
    const [{ modulos, opcoes }, todas, marcos] = await Promise.all([
      carregarOpcoes(),
      db
        .select({
          tarefa: tasks,
          aula: lessons.number,
          aulaTitulo: lessons.title,
          marco: milestones.name,
          envios: sql<number>`(select count(*) from ${taskSubmissions} where ${taskSubmissions.taskId} = ${tasks.id})::int`,
        })
        .from(tasks)
        .leftJoin(lessons, eq(lessons.id, tasks.lessonId))
        .leftJoin(milestones, eq(milestones.id, tasks.milestoneId))
        .orderBy(asc(tasks.sort)),
      db.select({ id: milestones.id, name: milestones.name }).from(milestones).orderBy(asc(milestones.sort)),
    ]);
    const grupos: GrupoTarefas[] = modulos
      .map((m) => ({
        moduloId: m.id,
        modulo: `${m.number ? "Módulo " + m.number + " · " : ""}${m.title}`,
        tarefas: todas
          .filter((t) => t.tarefa.moduleId === m.id)
          .map(({ tarefa: t, aula, aulaTitulo, marco, envios }) => ({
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
            aula: t.lessonId ? [aula, aulaTitulo].filter(Boolean).join(" · ") : null,
            envios,
            marco,
          })),
      }))
      .filter((g) => g.tarefas.length > 0);
    conteudo = <ListaTarefas grupos={grupos} modulos={opcoes.modulos} aulas={opcoes.aulas} marcos={marcos} podeEditar={podeEditar} />;
  }

  return (
    <>
      <CabecalhoAdmin titulo="Tarefas" descricao="Revise o que as alunas enviaram e cuide das tarefas de cada módulo." />
      <nav aria-label="Abas de tarefas" className="sem-barra -mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-linha px-4 md:mx-0 md:px-0">
        {abas.map((a) => (
          <Link
            key={a.id}
            href={`/admin/tarefas?aba=${a.id}`}
            aria-current={aba === a.id ? "page" : undefined}
            className={cn(
              "relative flex h-12 shrink-0 items-center gap-2 whitespace-nowrap px-3 text-apoio font-bold",
              aba === a.id ? "text-acao after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-acao" : "text-suave",
            )}
          >
            {a.texto}
            {a.n > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-alerta px-1.5 text-legenda text-white num">{a.n}</span> : null}
          </Link>
        ))}
      </nav>
      {conteudo}
    </>
  );
}
