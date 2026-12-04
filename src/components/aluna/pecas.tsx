import Link from "next/link";
import { Check, ChevronRight, Lock } from "lucide-react";
import { CapaModulo, MiniaturaAula } from "@/components/capas";
import { Chip, ROTULO_TIPO_AULA } from "@/components/ui/chip";
import { BarraProgresso } from "@/components/ui/progresso";
import type { AulaJ, ModuloJ, TarefaJ } from "@/lib/jornada";
import { cn, dataCurta, duracao } from "@/lib/utils";

/** Card de módulo: capa 2:3, barra fina colada na base e "4 de 9 aulas" embaixo. */
export function CartaoModulo({ modulo, className }: { modulo: ModuloJ; className?: string }) {
  return (
    <Link href={`/modulo/${modulo.id}`} className={cn("group block", className)} aria-label={`Módulo ${modulo.number}: ${modulo.title}`}>
      <CapaModulo
        numero={modulo.number}
        titulo={modulo.title}
        cor={modulo.cor}
        imagem={modulo.coverUrl}
        className={cn("shadow-leve transition-transform duration-200 ease-out group-hover:-translate-y-0.5", modulo.trancado && "opacity-70")}
      >
        {modulo.trancado ? (
          <span className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm" aria-hidden>
            <Lock className="size-4" />
          </span>
        ) : modulo.percent === 100 ? (
          <span className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-conquista text-white" aria-hidden>
            <Check className="size-4" strokeWidth={3} />
          </span>
        ) : null}
        {modulo.rascunho ? <Chip tom="escuro" className="absolute left-2 top-2">Rascunho</Chip> : null}
        <div className="absolute inset-x-0 bottom-0 px-[7%] pb-[5%]">
          <BarraProgresso valor={modulo.percent} fina escura rotulo={`Progresso do módulo ${modulo.number}`} />
        </div>
      </CapaModulo>
      <p className="mt-2 text-apoio font-bold num">
        {modulo.trancado ? "Trancado" : `${modulo.aulasFeitas} de ${modulo.totalAulas} aulas`}
      </p>
      {modulo.trancado && modulo.motivoTrava ? <p className="mt-0.5 line-clamp-3 text-legenda text-suave">{modulo.motivoTrava}</p> : null}
    </Link>
  );
}

function IconeEstado({ aula }: { aula: AulaJ }) {
  if (aula.estado === "concluida") {
    return (
      <span className="grid size-7 place-items-center rounded-full bg-conquista text-white" aria-label="Concluída">
        <Check className="size-4" strokeWidth={3} />
      </span>
    );
  }
  if (aula.estado === "trancada") {
    return (
      <span className="grid size-7 place-items-center rounded-full bg-linha text-suave" aria-label="Trancada">
        <Lock className="size-3.5" />
      </span>
    );
  }
  if (aula.estado === "andamento") {
    // círculo parcial
    const r = 11;
    const c = 2 * Math.PI * r;
    return (
      <svg width="28" height="28" className="-rotate-90" role="img" aria-label={`Em andamento, ${aula.percent}%`}>
        <circle cx="14" cy="14" r={r} fill="none" strokeWidth="3" className="stroke-linha" />
        <circle cx="14" cy="14" r={r} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * Math.max(8, aula.percent)) / 100} className="stroke-acao" />
      </svg>
    );
  }
  return <span className="block size-7 rounded-full border-2 border-linha-forte" aria-label="Nova" />;
}

/** Linha de aula: miniatura 16:9 à esquerda, título, duração e etiqueta, estado à direita. */
export function LinhaAula({ aula, atual }: { aula: AulaJ; atual?: boolean }) {
  const trancada = aula.estado === "trancada";
  const conteudo = (
    <>
      <MiniaturaAula numero={aula.number} titulo={aula.title} cor={aula.cor} imagem={aula.thumbUrl} semTitulo className={cn("w-[104px] shrink-0 sm:w-[136px]", trancada && "opacity-60")}>
        {aula.estado === "andamento" ? (
          <div className="absolute inset-x-1.5 bottom-1.5">
            <BarraProgresso valor={aula.percent} fina escura rotulo="Quanto você já assistiu" />
          </div>
        ) : null}
      </MiniaturaAula>
      <div className="min-w-0 flex-1">
        <p className={cn("line-clamp-2 text-corpo font-bold leading-snug", trancada && "text-suave")}>
          <span className="num">{aula.number}</span> · {aula.title}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-apoio text-suave">
          {aula.durationSec ? <span className="num">{duracao(aula.durationSec)}</span> : null}
          <Chip tom={aula.kind === "aula" ? "nova" : "neutro"}>{ROTULO_TIPO_AULA[aula.kind]}</Chip>
          {aula.rascunho ? <Chip tom="pendente">Rascunho</Chip> : null}
          {aula.tarefas.some((t) => t.estado === "pendente" || t.estado === "ajuste") && !trancada ? <Chip tom="pendente">Tarefa pendente</Chip> : null}
        </p>
        {trancada && aula.motivoTrava ? <p className="mt-1 text-legenda text-suave">{aula.motivoTrava}</p> : null}
      </div>
      <IconeEstado aula={aula} />
    </>
  );
  const classe = cn(
    "flex min-h-[72px] items-center gap-3 rounded-card border bg-superficie p-2.5 pr-3.5 transition-colors duration-150",
    atual ? "border-acao" : "border-linha",
    !trancada && "hover:border-acao",
  );
  return trancada ? (
    <div className={classe} aria-disabled="true">
      {conteudo}
    </div>
  ) : (
    <Link href={`/aula/${aula.id}`} className={classe}>
      {conteudo}
    </Link>
  );
}

export const ROTULO_RESPOSTA = { fiz: "Marcar como feito", texto: "Texto curto", link: "Link", arquivo: "Print ou arquivo", multipla: "Múltipla escolha" } as const;

/** Linha de tarefa (home e aba Tarefas). */
export function LinhaTarefa({ tarefa, modulo, href }: { tarefa: TarefaJ; modulo: ModuloJ; href: string }) {
  const tom = tarefa.estado === "aprovada" ? "concluida" : tarefa.estado === "enviada" ? "andamento" : "pendente";
  const rotulo = tarefa.estado === "aprovada" ? "Aprovada" : tarefa.estado === "enviada" ? (tarefa.needsApproval ? "Em revisão" : "Enviada") : tarefa.estado === "ajuste" ? "Pediram ajuste" : "Pendente";
  return (
    <Link href={href} className="flex min-h-[64px] items-center gap-3 rounded-card border border-linha bg-superficie px-4 py-3 transition-colors duration-150 hover:border-acao">
      <span className="grid size-10 shrink-0 place-items-center rounded-full font-titulo text-apoio font-semibold text-white num" style={{ background: modulo.cor }} aria-hidden>
        {modulo.number}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-corpo font-bold leading-snug">{tarefa.title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-apoio text-suave">
          <Chip tom={tom}>{rotulo}</Chip>
          <span>{ROTULO_RESPOSTA[tarefa.answerType]}</span>
          {tarefa.prazo && (tarefa.estado === "pendente" || tarefa.estado === "ajuste") ? <span className="num">até {dataCurta(tarefa.prazo)}</span> : null}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-suave" aria-hidden />
    </Link>
  );
}

export function TituloSecao({ children, acao }: { children: React.ReactNode; acao?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="text-subtitulo">{children}</h2>
      {acao}
    </div>
  );
}
