import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, or } from "drizzle-orm";
import { ArrowLeft, Lock } from "lucide-react";
import { db } from "@/db";
import { comments, lessonButtons, lessonFiles, notes, users } from "@/db/schema";
import { Anotacoes, AbasAula, BotaoConcluir, BotoesAula, Comentarios, Materiais } from "@/components/aluna/aula";
import { Player } from "@/components/aluna/player";
import { FormTarefa } from "@/components/aluna/tarefa";
import { Botao } from "@/components/ui/botao";
import { Chip, ROTULO_TIPO_AULA } from "@/components/ui/chip";
import { getConfig } from "@/lib/config";
import { acharAula, jornadaDe } from "@/lib/jornada";
import { exigirAluna } from "@/lib/sessao";
import { paraVisao } from "@/lib/tarefa-visao";
import { duracao, haQuanto, primeiroNome } from "@/lib/utils";
import { lerVideo } from "@/lib/video";

export const metadata: Metadata = { title: "Aula" };

export default async function PaginaAula({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tocar?: string; aba?: string }> }) {
  const [{ id }, sp, v] = await Promise.all([params, searchParams, exigirAluna()]);
  const jornada = await jornadaDe(v.usuario);
  const achada = acharAula(jornada, id);
  if (!achada) notFound();
  const { aula, modulo, proxima } = achada;
  const voltar = `/modulo/${modulo.id}`;

  if (aula.estado === "trancada") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-linha text-suave">
          <Lock className="size-7" />
        </span>
        <h1 className="mt-5 text-titulo">Essa aula ainda está trancada</h1>
        <p className="mt-2 text-corpo text-suave">{aula.motivoTrava}</p>
        <Botao asChild largura="total" className="mt-8">
          <Link href={voltar}>Voltar pro módulo</Link>
        </Botao>
      </div>
    );
  }

  const [cfg, botoes, arquivos, [nota], listaComentarios] = await Promise.all([
    getConfig(),
    db.select().from(lessonButtons).where(eq(lessonButtons.lessonId, aula.id)).orderBy(asc(lessonButtons.sort)),
    db.select().from(lessonFiles).where(eq(lessonFiles.lessonId, aula.id)).orderBy(asc(lessonFiles.sort)),
    db.select().from(notes).where(and(eq(notes.userId, v.usuario.id), eq(notes.lessonId, aula.id))).limit(1),
    aula.commentsEnabled
      ? db
          .select({ id: comments.id, texto: comments.body, status: comments.status, quando: comments.createdAt, nome: users.name, userId: comments.userId })
          .from(comments)
          .innerJoin(users, eq(users.id, comments.userId))
          .where(and(eq(comments.lessonId, aula.id), or(eq(comments.status, "aprovado"), and(eq(comments.userId, v.usuario.id), eq(comments.status, "pendente")))))
          .orderBy(desc(comments.createdAt))
          .limit(100)
      : Promise.resolve([]),
  ]);

  const video = lerVideo(aula.videoUrl);
  const tarefaPendente = aula.tarefas.some((t) => t.estado === "pendente" || t.estado === "ajuste");
  const proximaTrancada = proxima?.aula.estado === "trancada";

  const abas = [
    {
      id: "sobre",
      rotulo: "Sobre",
      conteudo: aula.description ? (
        <div className="texto-rico" dangerouslySetInnerHTML={{ __html: aula.description }} />
      ) : (
        <p className="text-apoio text-suave">Esta aula não tem descrição. É só assistir.</p>
      ),
    },
    { id: "materiais", rotulo: arquivos.length ? `Materiais (${arquivos.length})` : "Materiais", conteudo: <Materiais arquivos={arquivos} /> },
    {
      id: "tarefa",
      rotulo: "Tarefa",
      aviso: tarefaPendente,
      conteudo: aula.tarefas.length ? (
        <div className="max-w-[680px] space-y-8">
          {aula.tarefas.map((t) => (
            <FormTarefa key={t.id} tarefa={paraVisao(t)} somenteLeitura={v.somenteLeitura} />
          ))}
        </div>
      ) : (
        <p className="text-apoio text-suave">Esta aula não tem tarefa. Pode seguir pra próxima.</p>
      ),
    },
    {
      id: "anotacoes",
      rotulo: "Minhas anotações",
      conteudo: (
        <div className="max-w-[680px]">
          <Anotacoes aulaId={aula.id} inicial={nota?.body ?? ""} somenteLeitura={v.somenteLeitura} />
        </div>
      ),
    },
    ...(aula.commentsEnabled
      ? [
          {
            id: "comentarios",
            rotulo: "Comentários",
            conteudo: (
              <div className="max-w-[680px]">
                <Comentarios
                  aulaId={aula.id}
                  somenteLeitura={v.somenteLeitura}
                  lista={listaComentarios.map((c) => ({
                    id: c.id,
                    nome: c.userId === v.usuario.id ? "Você" : primeiroNome(c.nome),
                    texto: c.texto,
                    quando: haQuanto(c.quando),
                    pendente: c.status === "pendente",
                  }))}
                />
              </div>
            ),
          },
        ]
      : []),
  ];
  const abaInicial = abas.some((a) => a.id === sp.aba) ? (sp.aba as string) : "sobre";

  return (
    <div className="md:px-8 md:py-6">
      <Link href={voltar} className="mb-3 hidden h-8 items-center gap-1.5 text-apoio font-bold text-acao hover:underline md:inline-flex">
        <ArrowLeft className="size-4" />
        Módulo {modulo.number} · {modulo.title}
      </Link>

      <Player
        key={aula.id}
        aulaId={aula.id}
        titulo={aula.title}
        video={video}
        inicio={aula.estado === "concluida" && aula.durationSec > 0 && aula.positionSec >= aula.durationSec - 5 ? 0 : aula.positionSec}
        duracao={aula.durationSec}
        legenda={aula.captionsUrl}
        velocidade={v.usuario.playbackRate}
        tocar={sp.tocar === "1"}
        voltar={voltar}
        somenteLeitura={v.somenteLeitura}
        proxima={
          proxima
            ? {
                id: proxima.aula.id,
                numero: proxima.aula.number,
                titulo: proxima.aula.title,
                cor: proxima.aula.cor,
                thumb: proxima.aula.thumbUrl,
                trava: proximaTrancada ? proxima.aula.motivoTrava : null,
              }
            : null
        }
      />

      <div className="px-4 pt-4 md:px-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-apoio font-bold text-suave">
          <span className="num">
            Aula {aula.posicao} de {modulo.totalAulas}
            {aula.durationSec ? ` · ${duracao(aula.durationSec)}` : ""}
          </span>
          {aula.kind !== "aula" ? <Chip tom="neutro">{ROTULO_TIPO_AULA[aula.kind]}</Chip> : null}
          {aula.estado === "concluida" ? <Chip tom="concluida">Concluída</Chip> : null}
          {aula.rascunho ? <Chip tom="pendente">Rascunho</Chip> : null}
        </p>
        <h1 className="mt-1 text-titulo md:text-display">{aula.title}</h1>

        <div className="mt-4">
          <BotaoConcluir
            aulaId={aula.id}
            concluida={aula.estado === "concluida"}
            proximaId={proxima && !proximaTrancada ? proxima.aula.id : null}
            travaProxima={proximaTrancada ? proxima.aula.motivoTrava : null}
            voltar={voltar}
            somenteLeitura={v.somenteLeitura}
          />
          {aula.estado === "concluida" && proximaTrancada ? (
            <p className="mt-2 flex items-start gap-1.5 text-apoio text-suave">
              <Lock className="mt-0.5 size-4 shrink-0" />
              {proxima.aula.motivoTrava}
            </p>
          ) : null}
        </div>

        {botoes.length ? (
          <div className="mt-4">
            <BotoesAula botoes={botoes.map((b) => ({ id: b.id, label: b.label, url: b.url, style: b.style, target: b.target }))} appUrl={cfg.appSdmUrl} />
          </div>
        ) : null}

        <div className="mt-6">
          <AbasAula abas={abas} inicial={abaInicial} />
        </div>
      </div>
    </div>
  );
}
