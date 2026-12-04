"use client";

import { useRef, useState } from "react";
import { Bold, Heading, Italic, Link2, List, ListOrdered, Pilcrow, Upload, X } from "lucide-react";
import { Campo, Input, Select } from "@/components/ui/campo";
import type { RegraDesbloqueio, StatusConteudo } from "@/db/schema";
import type { OpcoesRegra } from "@/lib/admin/conteudo";
import { cn, paraInputData } from "@/lib/utils";

/** Regra de desbloqueio (módulo ou aula). */
export function CampoRegra({ regra, opcoes, oQue }: { regra: RegraDesbloqueio; opcoes: OpcoesRegra; oQue: "módulo" | "aula" }) {
  const [tipo, setTipo] = useState<RegraDesbloqueio["tipo"]>(regra.tipo);
  return (
    <div className="space-y-3">
      <Campo rotulo="Quando libera" htmlFor="regra_tipo" ajuda={`Se ficar trancado, a aluna sempre vê o motivo e quando abre.`}>
        <Select id="regra_tipo" name="regra_tipo" value={tipo} onChange={(e) => setTipo(e.target.value as RegraDesbloqueio["tipo"])}>
          <option value="livre">Livre desde a compra</option>
          <option value="apos_modulo">Depois de concluir outro módulo</option>
          <option value="apos_aula">Depois de concluir outra aula</option>
          <option value="dias">X dias depois da compra</option>
          <option value="data">Numa data fixa</option>
          <option value="tarefa">Depois de uma tarefa aprovada</option>
        </Select>
      </Campo>
      {tipo === "apos_modulo" ? (
        <Campo rotulo="Qual módulo" htmlFor="regra_modulo">
          <Select id="regra_modulo" name="regra_modulo" defaultValue={regra.tipo === "apos_modulo" ? regra.moduloId : ""}>
            <option value="">Escolha o módulo</option>
            {opcoes.modulos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.rotulo}
              </option>
            ))}
          </Select>
        </Campo>
      ) : null}
      {tipo === "apos_aula" ? (
        <Campo rotulo="Qual aula" htmlFor="regra_aula">
          <Select id="regra_aula" name="regra_aula" defaultValue={regra.tipo === "apos_aula" ? regra.aulaId : ""}>
            <option value="">Escolha a aula</option>
            {opcoes.aulas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.rotulo}
              </option>
            ))}
          </Select>
        </Campo>
      ) : null}
      {tipo === "dias" ? (
        <Campo rotulo="Quantos dias depois da compra" htmlFor="regra_dias">
          <Input id="regra_dias" name="regra_dias" type="number" min={1} inputMode="numeric" defaultValue={regra.tipo === "dias" ? regra.dias : 7} />
        </Campo>
      ) : null}
      {tipo === "data" ? (
        <Campo rotulo="Abre em" htmlFor="regra_data" ajuda="Horário de Brasília.">
          <Input id="regra_data" name="regra_data" type="datetime-local" defaultValue={regra.tipo === "data" ? paraInputData(regra.data) : ""} />
        </Campo>
      ) : null}
      {tipo === "tarefa" ? (
        <Campo rotulo="Qual tarefa" htmlFor="regra_tarefa" ajuda={`O ${oQue} abre quando o time aprovar essa tarefa.`}>
          <Select id="regra_tarefa" name="regra_tarefa" defaultValue={regra.tipo === "tarefa" ? regra.tarefaId : ""}>
            <option value="">Escolha a tarefa</option>
            {opcoes.tarefas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.rotulo}
              </option>
            ))}
          </Select>
        </Campo>
      ) : null}
    </div>
  );
}

/** Rascunho, publicado ou agendado. */
export function CampoStatus({ status, publishAt }: { status: StatusConteudo; publishAt: string | null }) {
  const [valor, setValor] = useState<StatusConteudo>(status);
  return (
    <div className="space-y-3" id="status-bloco">
      <Campo
        rotulo="Status"
        htmlFor="status"
        ajuda={valor === "rascunho" ? "Só o time enxerga." : valor === "publicado" ? "As alunas já veem." : "Aparece trancado com a data até a hora de abrir."}
      >
        <Select id="status" name="status" value={valor} onChange={(e) => setValor(e.target.value as StatusConteudo)}>
          <option value="rascunho">Rascunho</option>
          <option value="publicado">Publicado</option>
          <option value="agendado">Agendado</option>
        </Select>
      </Campo>
      {valor === "agendado" ? (
        <Campo rotulo="Publica em" htmlFor="publish_at" ajuda="Horário de Brasília.">
          <Input id="publish_at" name="publish_at" type="datetime-local" defaultValue={paraInputData(publishAt)} />
        </Campo>
      ) : null}
    </div>
  );
}

/** Upload de imagem com prévia. Sem imagem, mostra a prévia gerada por código (children). */
export function CampoImagem({
  nome,
  rotulo,
  ajuda,
  atual,
  children,
  proporcao,
  aceita = "image/png,image/jpeg,image/webp",
}: {
  nome: string;
  rotulo: string;
  ajuda?: string;
  atual: string | null;
  /** prévia gerada por código, usada quando não há imagem */
  children?: React.ReactNode;
  proporcao: string;
  aceita?: string;
}) {
  const [previa, setPrevia] = useState<string | null>(null);
  const [remover, setRemover] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const imagem = previa ?? (remover ? null : atual);
  return (
    <div>
      <p className="mb-1.5 text-apoio font-bold">{rotulo}</p>
      <div className="flex items-start gap-4">
        <div className="w-28 shrink-0 sm:w-36">
          {imagem ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imagem} alt="" className="w-full rounded-xl border border-linha object-cover" style={{ aspectRatio: proporcao }} />
          ) : (
            (children ?? <div className="w-full rounded-xl border border-dashed border-linha-forte bg-fundo" style={{ aspectRatio: proporcao }} />)
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <label className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-botao border border-linha-forte bg-superficie px-4 text-apoio font-bold hover:bg-fundo focus-within:outline-3 focus-within:outline-acao">
            <Upload className="size-4" />
            {imagem ? "Trocar imagem" : "Subir imagem"}
            <input
              ref={input}
              type="file"
              name={nome}
              accept={aceita}
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setPrevia(f ? URL.createObjectURL(f) : null);
                if (f) setRemover(false);
              }}
            />
          </label>
          {imagem ? (
            <button
              type="button"
              className="flex h-10 items-center gap-1 text-apoio font-bold text-alerta"
              onClick={() => {
                setPrevia(null);
                setRemover(true);
                if (input.current) input.current.value = "";
              }}
            >
              <X className="size-4" /> Tirar imagem
            </button>
          ) : null}
          {remover ? <input type="hidden" name={`remover_${nome}`} value="1" /> : null}
          {ajuda ? <p className="text-apoio text-suave">{ajuda}</p> : null}
        </div>
      </div>
    </div>
  );
}

const BOTOES_EDITOR: { Icone: typeof Bold; titulo: string; cmd: string; valor?: string }[] = [
  { Icone: Bold, titulo: "Negrito", cmd: "bold" },
  { Icone: Italic, titulo: "Itálico", cmd: "italic" },
  { Icone: Heading, titulo: "Título", cmd: "formatBlock", valor: "h3" },
  { Icone: Pilcrow, titulo: "Texto normal", cmd: "formatBlock", valor: "p" },
  { Icone: List, titulo: "Lista", cmd: "insertUnorderedList" },
  { Icone: ListOrdered, titulo: "Lista numerada", cmd: "insertOrderedList" },
  { Icone: Link2, titulo: "Link", cmd: "link" },
];

/** Editor de texto rico leve: negrito, itálico, título, listas e link. */
export function EditorRico({ nome, inicial, rotulo }: { nome: string; inicial: string; rotulo: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(inicial);
  const [base] = useState(inicial);

  function comando(c: string, valor?: string) {
    ref.current?.focus();
    document.execCommand(c, false, valor);
    setHtml(ref.current?.innerHTML ?? "");
  }
  function link() {
    const url = window.prompt("Cole o link (começando com https://)");
    if (!url) return;
    if (!/^(https?:\/\/|mailto:)/i.test(url)) {
      window.alert("O link precisa começar com https://");
      return;
    }
    comando("createLink", url);
  }
  return (
    <div>
      <p className="mb-1.5 text-apoio font-bold" id={`${nome}-rotulo`}>
        {rotulo}
      </p>
      <div className="overflow-hidden rounded-botao border border-linha-forte bg-superficie focus-within:border-acao">
        <div className="sem-barra flex gap-0.5 overflow-x-auto border-b border-linha bg-fundo p-1" role="toolbar" aria-label="Formatação">
          {BOTOES_EDITOR.map((b) => (
            <button
              key={b.titulo}
              type="button"
              title={b.titulo}
              aria-label={b.titulo}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-texto hover:bg-linha"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => (b.cmd === "link" ? link() : comando(b.cmd, b.valor))}
            >
              <b.Icone className="size-4" />
            </button>
          ))}
        </div>
        <div
          ref={ref}
          role="textbox"
          aria-multiline
          aria-labelledby={`${nome}-rotulo`}
          contentEditable
          suppressContentEditableWarning
          className={cn("texto-rico min-h-40 max-w-none px-4 py-3 focus:outline-none")}
          onInput={() => setHtml(ref.current?.innerHTML ?? "")}
          onBlur={() => setHtml(ref.current?.innerHTML ?? "")}
          dangerouslySetInnerHTML={{ __html: base }}
        />
      </div>
      <input type="hidden" name={nome} value={html} />
    </div>
  );
}
