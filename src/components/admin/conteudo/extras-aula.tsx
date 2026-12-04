"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ChevronUp, FileText, MousePointerClick, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { BotaoAcao, BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Secao } from "@/components/admin/base";
import { Botao } from "@/components/ui/botao";
import { Campo, Input, Select } from "@/components/ui/campo";
import { Chip } from "@/components/ui/chip";
import { Folha } from "@/components/ui/folha";
import { useToast } from "@/components/ui/toast";
import { dataHora, plural } from "@/lib/utils";
import { adicionarMaterial, moderarComentario, removerBotao, removerMaterial, renomearMaterial, reordenarBotoes, salvarBotao } from "@/app/admin/conteudo/acoes";
import { FormTarefa, ROTULO_RESPOSTA, type TarefaForm } from "./form-tarefa";

/* -------------------------------- materiais ------------------------------- */

export type MaterialA = { id: string; name: string; url: string; size: number };

function tamanho(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function Materiais({ aulaId, materiais }: { aulaId: string; materiais: MaterialA[] }) {
  const [editando, setEditando] = useState<MaterialA | null>(null);
  return (
    <Secao titulo="Materiais" descricao="Arquivos que aparecem na aba Materiais da aula. Até 10 MB cada.">
      {materiais.length === 0 ? <p className="mb-4 text-apoio text-suave">Nenhum material nesta aula ainda.</p> : null}
      <ul className="mb-4 divide-y divide-linha">
        {materiais.map((m) => (
          <li key={m.id} className="flex items-center gap-2 py-1">
            <FileText className="size-5 shrink-0 text-suave" />
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 py-2">
              <span className="block truncate text-corpo font-medium">{m.name}</span>
              <span className="text-legenda text-suave">{tamanho(m.size)}</span>
            </a>
            <button type="button" className="grid size-12 shrink-0 place-items-center rounded-lg text-suave hover:bg-fundo" aria-label={`Renomear ${m.name}`} onClick={() => setEditando(m)}>
              <Pencil className="size-4" />
            </button>
            <BotaoAcao variante="texto" tamanho="icone" className="shrink-0 text-alerta" aria-label={`Remover ${m.name}`} confirmar={`Remover o material "${m.name}"?`} acao={() => removerMaterial(m.id)}>
              <Trash2 className="size-4" />
            </BotaoAcao>
          </li>
        ))}
      </ul>
      <FormAcao acao={adicionarMaterial.bind(null, aulaId)} limparAoConcluir className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex h-12 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-botao border border-dashed border-linha-forte bg-fundo px-4 text-apoio focus-within:outline-3 focus-within:outline-acao">
          <Upload className="size-4 shrink-0" />
          <input type="file" name="arquivos" multiple required className="w-full min-w-0 file:hidden" aria-label="Arquivos de material" />
        </label>
        <BotaoEnviar tamanho="medio" variante="secundario">
          Subir material
        </BotaoEnviar>
      </FormAcao>

      <Folha aberta={!!editando} aoMudar={(a) => !a && setEditando(null)} titulo="Renomear material">
        {editando ? (
          <FormAcao acao={renomearMaterial.bind(null, editando.id)} aoConcluir={() => setEditando(null)} className="space-y-4 pb-2">
            <Campo rotulo="Nome que a aluna vê" htmlFor="m-nome">
              <Input id="m-nome" name="nome" defaultValue={editando.name} required />
            </Campo>
            <BotaoEnviar largura="total">Salvar nome</BotaoEnviar>
          </FormAcao>
        ) : null}
      </Folha>
    </Secao>
  );
}

/* --------------------------------- botões --------------------------------- */

export type BotaoA = { id: string; label: string; url: string; style: "principal" | "secundario" | "texto"; target: "mesma" | "nova" | "app"; cliques: number };

const ROTULO_ESTILO = { principal: "Principal", secundario: "Secundário", texto: "Texto" } as const;
const ROTULO_ABRE = { mesma: "Mesma aba", nova: "Nova aba", app: "Tela do App" } as const;

export function BotoesAula({ aulaId, botoes }: { aulaId: string; botoes: BotaoA[] }) {
  const avisar = useToast();
  const [form, setForm] = useState<BotaoA | "novo" | null>(null);
  const [origem, setOrigem] = useState(botoes);
  const [lista, setLista] = useState(botoes);
  if (origem !== botoes) {
    setOrigem(botoes);
    setLista(botoes);
  }
  const [, iniciar] = useTransition();

  function passo(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= lista.length) return;
    const nova = [...lista];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    setLista(nova);
    iniciar(async () => {
      const r = await reordenarBotoes(nova.map((b) => b.id));
      if (r?.erro) avisar(r.erro, "erro");
    });
  }

  return (
    <Secao
      titulo="Botões da aula"
      descricao='Ex.: "Abrir o Diagnóstico no App", "Entrar no grupo", "Baixar a planilha".'
      acoes={
        <Botao tamanho="pequeno" onClick={() => setForm("novo")}>
          <Plus className="size-4" /> Novo botão
        </Botao>
      }
    >
      {lista.length === 0 ? <p className="text-apoio text-suave">Nenhum botão nesta aula ainda.</p> : null}
      <ul className="divide-y divide-linha">
        {lista.map((b, i) => (
          <li key={b.id} className="flex items-center gap-1 py-1">
            <button type="button" className="min-w-0 flex-1 py-2 text-left" onClick={() => setForm(b)}>
              <span className="block truncate text-corpo font-bold">{b.label}</span>
              <span className="block truncate text-legenda text-suave">{b.url}</span>
              <span className="mt-1 flex flex-wrap items-center gap-2">
                <Chip tom={b.style === "principal" ? "acao" : "neutro"}>{ROTULO_ESTILO[b.style]}</Chip>
                <Chip tom="nova">{ROTULO_ABRE[b.target]}</Chip>
                <span className="inline-flex items-center gap-1 text-legenda font-bold text-suave num">
                  <MousePointerClick className="size-3.5" />
                  {plural(b.cliques, "aluna clicou", "alunas clicaram")}
                </span>
              </span>
            </button>
            <button type="button" className="grid h-12 w-9 shrink-0 place-items-center rounded-lg text-suave hover:bg-fundo disabled:opacity-30" disabled={i === 0} onClick={() => passo(i, -1)} aria-label={`Subir botão ${b.label}`}>
              <ChevronUp className="size-5" />
            </button>
            <button type="button" className="grid h-12 w-9 shrink-0 place-items-center rounded-lg text-suave hover:bg-fundo disabled:opacity-30" disabled={i === lista.length - 1} onClick={() => passo(i, 1)} aria-label={`Descer botão ${b.label}`}>
              <ChevronDown className="size-5" />
            </button>
          </li>
        ))}
      </ul>

      <Folha aberta={!!form} aoMudar={(a) => !a && setForm(null)} titulo={form === "novo" ? "Novo botão" : "Editar botão"}>
        {form ? (
          <div className="pb-2" key={form === "novo" ? "novo" : form.id}>
            <FormAcao acao={salvarBotao.bind(null, aulaId)} aoConcluir={() => setForm(null)} className="space-y-4">
              {form !== "novo" ? <input type="hidden" name="id" value={form.id} /> : null}
              <Campo rotulo="Texto do botão" htmlFor="b-texto">
                <Input id="b-texto" name="texto" defaultValue={form === "novo" ? "" : form.label} placeholder="Ex.: Baixar a planilha" required />
              </Campo>
              <Campo rotulo="Link" htmlFor="b-link" ajuda="Pra abrir uma tela do App, cole o link da tela e escolha Tela do App.">
                <Input id="b-link" name="link" defaultValue={form === "novo" ? "" : form.url} placeholder="https://..." autoCapitalize="none" spellCheck={false} required />
              </Campo>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo rotulo="Estilo" htmlFor="b-estilo">
                  <Select id="b-estilo" name="estilo" defaultValue={form === "novo" ? "secundario" : form.style}>
                    <option value="principal">Principal (verde cheio)</option>
                    <option value="secundario">Secundário (contorno)</option>
                    <option value="texto">Texto (só a palavra)</option>
                  </Select>
                </Campo>
                <Campo rotulo="Onde abre" htmlFor="b-abre">
                  <Select id="b-abre" name="abre" defaultValue={form === "novo" ? "nova" : form.target}>
                    <option value="nova">Nova aba</option>
                    <option value="mesma">Mesma aba</option>
                    <option value="app">Tela do App</option>
                  </Select>
                </Campo>
              </div>
              <BotaoEnviar largura="total">Salvar botão</BotaoEnviar>
            </FormAcao>
            {form !== "novo" ? (
              <BotaoAcao variante="texto" tamanho="medio" className="mt-2 w-full text-alerta" confirmar={`Remover o botão "${form.label}"?`} acao={() => removerBotao(form.id)} aoConcluir={() => setForm(null)}>
                Remover botão
              </BotaoAcao>
            ) : null}
          </div>
        ) : null}
      </Folha>
    </Secao>
  );
}

/* --------------------------------- tarefas -------------------------------- */

export function TarefasAula({
  aulaId,
  moduloId,
  tarefas,
  marcos,
}: {
  aulaId: string;
  moduloId: string;
  tarefas: (TarefaForm & { envios: number })[];
  marcos: { id: string; name: string }[];
}) {
  const [form, setForm] = useState<TarefaForm | "nova" | null>(null);
  return (
    <Secao
      titulo="Tarefa da aula"
      descricao="O que ela precisa fazer depois de assistir."
      acoes={
        <Botao tamanho="pequeno" onClick={() => setForm("nova")}>
          <Plus className="size-4" /> Nova tarefa
        </Botao>
      }
    >
      {tarefas.length === 0 ? <p className="text-apoio text-suave">Esta aula não tem tarefa.</p> : null}
      <ul className="divide-y divide-linha">
        {tarefas.map((t) => (
          <li key={t.id}>
            <button type="button" className="flex w-full items-center gap-3 py-3 text-left" onClick={() => setForm(t)}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-corpo font-bold">{t.title}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2">
                  <Chip tom="nova">{ROTULO_RESPOSTA[t.answerType]}</Chip>
                  {t.needsApproval ? <Chip tom="pendente">Precisa de aprovação</Chip> : null}
                  {t.blocksNext ? <Chip tom="trancada">Trava a próxima</Chip> : null}
                  <span className="text-legenda text-suave num">{plural(t.envios, "envio", "envios")}</span>
                </span>
              </span>
              <Pencil className="size-4 shrink-0 text-suave" />
            </button>
          </li>
        ))}
      </ul>
      <Folha aberta={!!form} aoMudar={(a) => !a && setForm(null)} titulo={form === "nova" ? "Nova tarefa" : "Editar tarefa"} lado="direita">
        {form ? (
          <FormTarefa key={form === "nova" ? "nova" : form.id} tarefa={form === "nova" ? null : form} modulos={[]} aulas={[]} marcos={marcos} fixo={{ moduloId, aulaId }} aoConcluir={() => setForm(null)} />
        ) : null}
      </Folha>
    </Secao>
  );
}

/* ------------------------------- comentários ------------------------------ */

export type ComentarioA = { id: string; body: string; status: "pendente" | "aprovado" | "oculto"; nome: string; quando: string };

export function ModeracaoComentarios({ comentarios, ligado }: { comentarios: ComentarioA[]; ligado: boolean }) {
  return (
    <Secao titulo="Comentários" descricao={ligado ? "Cada comentário só aparece pras alunas depois de aprovado." : "Os comentários estão desligados nesta aula. Ligue em Regras e publicação."}>
      {comentarios.length === 0 ? <p className="text-apoio text-suave">Nenhum comentário por aqui.</p> : null}
      <ul className="divide-y divide-linha">
        {comentarios.map((c) => (
          <li key={c.id} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-apoio font-bold">{c.nome}</span>
              <span className="text-legenda text-suave">{dataHora(c.quando)}</span>
              <Chip tom={c.status === "pendente" ? "pendente" : c.status === "aprovado" ? "andamento" : "trancada"}>
                {c.status === "pendente" ? "Esperando moderação" : c.status === "aprovado" ? "Aprovado" : "Oculto"}
              </Chip>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words text-corpo">{c.body}</p>
            <div className="mt-2 flex gap-2">
              {c.status !== "aprovado" ? (
                <BotaoAcao variante="secundario" tamanho="pequeno" acao={() => moderarComentario(c.id, "aprovado")}>
                  Aprovar
                </BotaoAcao>
              ) : null}
              {c.status !== "oculto" ? (
                <BotaoAcao variante="neutro" tamanho="pequeno" acao={() => moderarComentario(c.id, "oculto")}>
                  Ocultar
                </BotaoAcao>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </Secao>
  );
}
