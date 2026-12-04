"use client";

import Link from "next/link";
import { useState } from "react";
import { ExternalLink, Paperclip, Pencil, Plus } from "lucide-react";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Botao } from "@/components/ui/botao";
import { Avatar, EstadoVazio } from "@/components/ui/card";
import { Textarea } from "@/components/ui/campo";
import { Chip } from "@/components/ui/chip";
import { Folha } from "@/components/ui/folha";
import { haQuanto, plural } from "@/lib/utils";
import { revisarEnvio } from "@/app/admin/tarefas/acoes";
import { FormTarefa, ROTULO_RESPOSTA, type TarefaForm } from "./form-tarefa";

export type EnvioA = {
  id: string;
  tarefa: string;
  tipo: TarefaForm["answerType"];
  modulo: string;
  alunaId: string;
  alunaNome: string;
  alunaFoto: string | null;
  alunaEmail: string;
  resposta: string;
  arquivo: string | null;
  quando: string;
  marco: string | null;
};

const ehImagem = (url: string) => /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url);
const ehLink = (t: string) => /^https?:\/\/\S+$/i.test(t.trim());

export function CartaoRevisao({ envio }: { envio: EnvioA }) {
  return (
    <article className="min-w-0 rounded-card border border-linha bg-superficie p-4 md:p-5">
      <div className="flex items-center gap-3">
        <Avatar nome={envio.alunaNome} foto={envio.alunaFoto} tamanho={40} />
        <div className="min-w-0 flex-1">
          <Link href={`/admin/alunas/${envio.alunaId}`} className="block truncate text-corpo font-bold hover:text-acao hover:underline">
            {envio.alunaNome || envio.alunaEmail}
          </Link>
          <p className="truncate text-legenda text-suave">
            Enviou {haQuanto(envio.quando)} · {envio.modulo}
          </p>
        </div>
      </div>
      <h3 className="mt-3 font-sans text-corpo font-bold tracking-normal">{envio.tarefa}</h3>
      <div className="mt-1 flex flex-wrap gap-2">
        <Chip tom="nova">{ROTULO_RESPOSTA[envio.tipo]}</Chip>
        {envio.marco ? <Chip tom="concluida">Libera o selo {envio.marco}</Chip> : null}
      </div>

      {envio.resposta ? (
        <div className="mt-3 rounded-botao bg-fundo px-4 py-3">
          {ehLink(envio.resposta) ? (
            <a href={envio.resposta.trim()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 break-all text-corpo font-bold text-acao underline">
              {envio.resposta.trim()} <ExternalLink className="size-4 shrink-0" />
            </a>
          ) : (
            <p className="whitespace-pre-wrap break-words text-corpo">{envio.resposta}</p>
          )}
        </div>
      ) : null}
      {envio.arquivo ? (
        ehImagem(envio.arquivo) ? (
          <a href={envio.arquivo} target="_blank" rel="noopener noreferrer" className="mt-3 block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={envio.arquivo} alt={`Print enviado por ${envio.alunaNome}`} className="max-h-80 w-auto max-w-full rounded-xl border border-linha" />
          </a>
        ) : (
          <a href={envio.arquivo} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex h-12 items-center gap-2 text-corpo font-bold text-acao underline">
            <Paperclip className="size-4" /> Abrir o arquivo enviado
          </a>
        )
      ) : null}
      {!envio.resposta && !envio.arquivo ? <p className="mt-3 text-apoio text-suave">Ela enviou sem texto nem arquivo.</p> : null}

      <FormAcao acao={revisarEnvio.bind(null, envio.id)} className="mt-4">
        <label htmlFor={`c-${envio.id}`} className="mb-1.5 block text-apoio font-bold">
          Comentário pra aluna
        </label>
        <Textarea id={`c-${envio.id}`} name="comentario" rows={2} className="min-h-20" placeholder="Opcional pra aprovar. Obrigatório pra pedir ajuste." />
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <BotaoEnviar name="decisao" value="aprovar" tamanho="medio" className="sm:flex-1">
            Aprovar
          </BotaoEnviar>
          <BotaoEnviar name="decisao" value="ajuste" variante="secundario" tamanho="medio" className="sm:flex-1">
            Pedir ajuste
          </BotaoEnviar>
        </div>
      </FormAcao>
    </article>
  );
}

export type GrupoTarefas = { moduloId: string; modulo: string; tarefas: (TarefaForm & { aula: string | null; envios: number; marco: string | null })[] };

export function ListaTarefas({
  grupos,
  modulos,
  aulas,
  marcos,
  podeEditar,
}: {
  grupos: GrupoTarefas[];
  modulos: { id: string; rotulo: string }[];
  aulas: { id: string; rotulo: string; moduloId: string }[];
  marcos: { id: string; name: string }[];
  podeEditar: boolean;
}) {
  const [form, setForm] = useState<TarefaForm | "nova" | null>(null);
  return (
    <div className="space-y-5">
      {podeEditar ? (
        <Botao tamanho="medio" largura="celular" onClick={() => setForm("nova")} disabled={modulos.length === 0}>
          <Plus className="size-5" /> Nova tarefa
        </Botao>
      ) : null}
      {grupos.length === 0 ? <EstadoVazio titulo="Nenhuma tarefa criada" texto="Crie a primeira tarefa aqui ou dentro do editor de uma aula." /> : null}
      {grupos.map((g) => (
        <section key={g.moduloId} className="rounded-card border border-linha bg-superficie">
          <h2 className="border-b border-linha px-4 py-3 font-sans text-apoio font-bold tracking-normal text-suave">{g.modulo}</h2>
          <ul className="divide-y divide-linha">
            {g.tarefas.map((t) => {
              const corpo = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-corpo font-bold">{t.title}</span>
                    <span className="block truncate text-legenda text-suave">{t.aula ? `Aula ${t.aula}` : "Tarefa do módulo"}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-2">
                      <Chip tom="nova">{ROTULO_RESPOSTA[t.answerType]}</Chip>
                      {t.needsApproval ? <Chip tom="pendente">Precisa de aprovação</Chip> : null}
                      {t.blocksNext ? <Chip tom="trancada">Trava a próxima</Chip> : null}
                      {t.marco ? <Chip tom="concluida">Selo {t.marco}</Chip> : null}
                      {t.dueDays ? <span className="text-legenda text-suave">Prazo de {plural(t.dueDays, "dia", "dias")}</span> : null}
                      <span className="text-legenda font-bold text-suave num">{plural(t.envios, "envio", "envios")}</span>
                    </span>
                  </span>
                  {podeEditar ? <Pencil className="size-4 shrink-0 text-suave" /> : null}
                </>
              );
              return (
                <li key={t.id}>
                  {podeEditar ? (
                    <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-fundo" onClick={() => setForm(t)}>
                      {corpo}
                    </button>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-3">{corpo}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Folha aberta={!!form} aoMudar={(a) => !a && setForm(null)} titulo={form === "nova" ? "Nova tarefa" : "Editar tarefa"} lado="direita">
        {form ? <FormTarefa key={form === "nova" ? "nova" : form.id} tarefa={form === "nova" ? null : form} modulos={modulos} aulas={aulas} marcos={marcos} aoConcluir={() => setForm(null)} /> : null}
      </Folha>
    </div>
  );
}
