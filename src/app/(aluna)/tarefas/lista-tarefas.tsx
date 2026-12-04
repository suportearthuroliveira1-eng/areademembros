"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, ClipboardCheck } from "lucide-react";
import { FormTarefa, type TarefaVisao } from "@/components/aluna/tarefa";
import { Botao } from "@/components/ui/botao";
import { Chip } from "@/components/ui/chip";
import { Folha } from "@/components/ui/folha";
import { cn } from "@/lib/utils";

export type ItemTarefa = {
  tarefa: TarefaVisao;
  modulo: { id: string; numero: string; titulo: string; cor: string };
  aula: { id: string; numero: string; titulo: string } | null;
};

const FILTROS = [
  { id: "pendentes", rotulo: "Pendentes" },
  { id: "enviadas", rotulo: "Enviadas" },
  { id: "aprovadas", rotulo: "Aprovadas" },
] as const;
type Filtro = (typeof FILTROS)[number]["id"];

const noFiltro = (t: TarefaVisao, f: Filtro) =>
  f === "pendentes" ? t.estado === "pendente" || t.estado === "ajuste" : f === "enviadas" ? t.estado === "enviada" : t.estado === "aprovada";

const TIPO = { fiz: "Marcar como feito", texto: "Texto curto", link: "Link", arquivo: "Print ou arquivo", multipla: "Múltipla escolha" } as const;

export function ListaTarefas({ itens, abrir, filtroInicial, somenteLeitura }: { itens: ItemTarefa[]; abrir: string | null; filtroInicial: string | null; somenteLeitura: boolean }) {
  const [filtro, setFiltro] = React.useState<Filtro>(FILTROS.some((f) => f.id === filtroInicial) ? (filtroInicial as Filtro) : "pendentes");
  const [abertaId, setAbertaId] = React.useState<string | null>(abrir && itens.some((i) => i.tarefa.id === abrir) ? abrir : null);

  const contagem = (f: Filtro) => itens.filter((i) => noFiltro(i.tarefa, f)).length;
  const visiveis = itens.filter((i) => noFiltro(i.tarefa, filtro));
  const pendentes = itens.filter((i) => noFiltro(i.tarefa, "pendentes"));
  // ajuste pedido vem primeiro: é o que está travando ela
  const proxima = pendentes.find((i) => i.tarefa.estado === "ajuste") ?? pendentes[0] ?? null;
  const aberta = itens.find((i) => i.tarefa.id === abertaId) ?? null;

  // agrupa por módulo, na ordem da jornada
  const grupos: { modulo: ItemTarefa["modulo"]; itens: ItemTarefa[] }[] = [];
  for (const item of visiveis) {
    const g = grupos.find((x) => x.modulo.id === item.modulo.id);
    if (g) g.itens.push(item);
    else grupos.push({ modulo: item.modulo, itens: [item] });
  }

  return (
    <>
      {proxima ? (
        <Botao largura="celular" className="mt-4" onClick={() => setAbertaId(proxima.tarefa.id)}>
          Fazer a próxima tarefa
          <ChevronRight className="size-5" />
        </Botao>
      ) : (
        <p className="mt-4 flex items-center gap-2 rounded-card bg-acao-clara px-4 py-3 text-apoio font-bold text-acao-escura">
          <ClipboardCheck className="size-5 shrink-0" />
          Você está em dia com as tarefas.
        </p>
      )}

      <div className="sem-barra -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" role="tablist" aria-label="Filtrar tarefas">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filtro === f.id}
            onClick={() => setFiltro(f.id)}
            className={cn(
              "h-12 shrink-0 rounded-full border px-4 text-apoio font-bold transition-colors duration-150",
              filtro === f.id ? "border-acao bg-acao text-white" : "border-linha-forte bg-superficie text-suave",
            )}
          >
            {f.rotulo} <span className="num">({contagem(f.id)})</span>
          </button>
        ))}
      </div>

      {grupos.length === 0 ? (
        <p className="mt-6 rounded-card border border-dashed border-linha-forte px-4 py-8 text-center text-apoio text-suave">
          {filtro === "pendentes" ? "Você está em dia com as tarefas." : filtro === "enviadas" ? "Nenhuma tarefa esperando o time." : "Nenhuma tarefa aprovada ainda. A primeira já já chega."}
        </p>
      ) : (
        <div className="mt-5 space-y-6">
          {grupos.map((g) => (
            <section key={g.modulo.id} aria-label={`Módulo ${g.modulo.numero}`}>
              <h2 className="mb-2 flex items-center gap-2 font-sans text-apoio font-bold text-suave">
                <span className="size-2.5 rounded-full" style={{ background: g.modulo.cor }} aria-hidden />
                Módulo <span className="num">{g.modulo.numero}</span> · {g.modulo.titulo}
              </h2>
              <ul className="space-y-2">
                {g.itens.map(({ tarefa }) => {
                  const tom = tarefa.estado === "aprovada" ? "concluida" : tarefa.estado === "enviada" ? "andamento" : "pendente";
                  const rotulo =
                    tarefa.estado === "aprovada" ? "Aprovada" : tarefa.estado === "enviada" ? (tarefa.precisaAprovacao ? "Em revisão" : "Enviada") : tarefa.estado === "ajuste" ? "Pediram ajuste" : "Pendente";
                  return (
                    <li key={tarefa.id}>
                      <button
                        type="button"
                        onClick={() => setAbertaId(tarefa.id)}
                        className="flex min-h-[64px] w-full items-center gap-3 rounded-card border border-linha bg-superficie px-4 py-3 text-left transition-colors duration-150 hover:border-acao"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 block text-corpo font-bold leading-snug">{tarefa.titulo}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-apoio text-suave">
                            <Chip tom={tom}>{rotulo}</Chip>
                            <span>{TIPO[tarefa.tipo]}</span>
                            {tarefa.prazo && (tarefa.estado === "pendente" || tarefa.estado === "ajuste") ? <span className="num">até {tarefa.prazo}</span> : null}
                          </span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-suave" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Folha aberta={!!aberta} aoMudar={(o) => !o && setAbertaId(null)} titulo="Tarefa" descricao={aberta ? `Módulo ${aberta.modulo.numero} · ${aberta.modulo.titulo}` : undefined}>
        {aberta ? (
          <div className="pt-1">
            <FormTarefa tarefa={aberta.tarefa} somenteLeitura={somenteLeitura} />
            {aberta.aula ? (
              <Link href={`/aula/${aberta.aula.id}`} className="mt-4 inline-flex h-12 items-center text-apoio font-bold text-acao hover:underline">
                Rever a aula {aberta.aula.numero}
              </Link>
            ) : null}
          </div>
        ) : null}
      </Folha>
    </>
  );
}
