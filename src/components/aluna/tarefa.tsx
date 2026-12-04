"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, ExternalLink, LoaderCircle, MessageSquareWarning, Paperclip } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { Input, Textarea } from "@/components/ui/campo";
import { useToast } from "@/components/ui/toast";
import { useMarcos } from "@/components/aluna/marcos";
import { enviarTarefa } from "@/app/(aluna)/acoes";
import { cn } from "@/lib/utils";

export type TarefaVisao = {
  id: string;
  titulo: string;
  instrucao: string;
  tipo: "fiz" | "texto" | "link" | "arquivo" | "multipla";
  opcoes: string[];
  precisaAprovacao: boolean;
  travaProxima: boolean;
  estado: "pendente" | "enviada" | "aprovada" | "ajuste";
  resposta: string;
  arquivoUrl: string | null;
  comentarioTime: string | null;
  prazo: string | null;
};

/**
 * Tarefa: instrução, resposta no formato que o admin escolheu e o estado
 * (pendente, enviada, aprovada, ajuste pedido com o comentário do time).
 */
export function FormTarefa({
  tarefa,
  somenteLeitura,
  aoEnviar,
  principal,
}: {
  tarefa: TarefaVisao;
  somenteLeitura?: boolean;
  aoEnviar?: () => void;
  /** usa o botão verde cheio (só quando a tarefa é a ação principal da tela) */
  principal?: boolean;
}) {
  const router = useRouter();
  const avisar = useToast();
  const celebrar = useMarcos();
  const [enviando, iniciar] = React.useTransition();
  const [editando, setEditando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  const [arquivo, setArquivo] = React.useState<string | null>(null);

  const aberta = tarefa.estado === "pendente" || tarefa.estado === "ajuste" || editando;

  function enviar(form: FormData) {
    setErro(null);
    iniciar(async () => {
      const r = await enviarTarefa(tarefa.id, {}, form);
      if (r.erro) {
        setErro(r.erro);
        return;
      }
      if (r.mensagem) avisar(r.mensagem);
      celebrar(r.marcos ?? []);
      setEditando(false);
      router.refresh();
      aoEnviar?.();
    });
  }

  return (
    <div>
      <h3 className="font-titulo text-subtitulo font-semibold">{tarefa.titulo}</h3>
      {tarefa.instrucao ? <p className="mt-1 whitespace-pre-line text-corpo text-suave">{tarefa.instrucao}</p> : null}
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-legenda font-bold text-suave">
        {tarefa.precisaAprovacao ? <span>O time confere e aprova</span> : null}
        {tarefa.travaProxima ? <span>Libera a próxima aula</span> : null}
        {tarefa.prazo && tarefa.estado !== "aprovada" ? <span className="num">Sugestão: até {tarefa.prazo}</span> : null}
      </p>

      {tarefa.estado === "ajuste" ? (
        <div className="mt-4 flex items-start gap-3 rounded-card bg-alerta-clara p-4">
          <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-alerta" />
          <div>
            <p className="text-apoio font-bold text-alerta">O time pediu um ajuste</p>
            <p className="mt-0.5 whitespace-pre-line text-corpo">{tarefa.comentarioTime || "Dá uma revisada e envia de novo."}</p>
          </div>
        </div>
      ) : null}

      {tarefa.estado === "aprovada" ? (
        <div className="mt-4 flex items-start gap-3 rounded-card bg-conquista-clara p-4">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-conquista-escura" />
          <div>
            <p className="text-apoio font-bold text-conquista-escura">Aprovada</p>
            {tarefa.comentarioTime ? <p className="mt-0.5 whitespace-pre-line text-corpo">{tarefa.comentarioTime}</p> : null}
          </div>
        </div>
      ) : null}

      {tarefa.estado === "enviada" && !editando ? (
        <div className="mt-4 flex items-start gap-3 rounded-card bg-acao-clara p-4">
          {tarefa.precisaAprovacao ? <Clock className="mt-0.5 size-5 shrink-0 text-acao" /> : <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-acao" />}
          <div>
            <p className="text-apoio font-bold text-acao-escura">{tarefa.precisaAprovacao ? "Enviada. O time vai olhar e te avisar." : "Enviada. Boa!"}</p>
          </div>
        </div>
      ) : null}

      {/* o que ela respondeu */}
      {!aberta || tarefa.estado === "ajuste" ? <RespostaEnviada tarefa={tarefa} /> : null}

      {aberta && !somenteLeitura ? (
        <form action={enviar} className="mt-4">
          {tarefa.tipo === "texto" ? (
            <>
              <label htmlFor={`r-${tarefa.id}`} className="sr-only">
                Sua resposta
              </label>
              <Textarea id={`r-${tarefa.id}`} name="resposta" defaultValue={tarefa.resposta} placeholder="Escreve sua resposta aqui." maxLength={4000} required />
            </>
          ) : null}
          {tarefa.tipo === "link" ? (
            <>
              <label htmlFor={`r-${tarefa.id}`} className="sr-only">
                Seu link
              </label>
              <Input id={`r-${tarefa.id}`} name="resposta" type="url" inputMode="url" autoCapitalize="none" defaultValue={tarefa.resposta} placeholder="https://" required />
            </>
          ) : null}
          {tarefa.tipo === "multipla" ? (
            <fieldset className="space-y-2">
              <legend className="sr-only">Escolha uma opção</legend>
              {tarefa.opcoes.map((o) => (
                <label key={o} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-botao border border-linha-forte bg-superficie px-4 py-2 has-[:checked]:border-acao has-[:checked]:bg-acao-clara">
                  <input type="radio" name="resposta" value={o} defaultChecked={tarefa.resposta === o} required className="size-5 accent-acao" />
                  <span className="text-corpo">{o}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          {tarefa.tipo === "arquivo" ? (
            <>
              <label
                className={cn(
                  "flex min-h-[72px] cursor-pointer items-center gap-3 rounded-botao border-2 border-dashed border-linha-forte bg-superficie px-4 py-3 hover:border-acao",
                  arquivo && "border-solid border-acao bg-acao-clara",
                )}
              >
                <Paperclip className="size-5 shrink-0 text-acao" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-corpo font-bold">{arquivo ?? "Escolher print ou arquivo"}</span>
                  <span className="block text-legenda text-suave">Imagem ou PDF, até 10 MB</span>
                </span>
                <input type="file" name="arquivo" accept="image/*,application/pdf" className="sr-only" onChange={(e) => setArquivo(e.target.files?.[0]?.name ?? null)} />
              </label>
              <label htmlFor={`r-${tarefa.id}`} className="sr-only">
                Comentário (opcional)
              </label>
              <Textarea id={`r-${tarefa.id}`} name="resposta" defaultValue={tarefa.resposta} placeholder="Quer contar algo sobre isso? (opcional)" className="mt-2 min-h-20" maxLength={4000} />
            </>
          ) : null}

          {erro ? (
            <p role="alert" className="mt-3 rounded-botao bg-alerta-clara px-4 py-3 text-apoio font-medium text-alerta">
              {erro}
            </p>
          ) : null}

          <Botao type="submit" variante={principal ? "principal" : "secundario"} largura="celular" className="mt-4" disabled={enviando} aria-busy={enviando}>
            {enviando ? <LoaderCircle className="size-5 animate-spin" /> : null}
            {tarefa.tipo === "fiz" ? "Marcar como feito" : tarefa.estado === "ajuste" || editando ? "Enviar de novo" : "Enviar tarefa"}
          </Botao>
          {editando ? (
            <Botao variante="texto" tamanho="medio" className="ml-1" onClick={() => setEditando(false)}>
              Cancelar
            </Botao>
          ) : null}
        </form>
      ) : null}

      {tarefa.estado === "enviada" && !editando && !somenteLeitura && tarefa.tipo !== "fiz" ? (
        <Botao variante="texto" tamanho="medio" className="-ml-4 mt-1" onClick={() => setEditando(true)}>
          Mudar minha resposta
        </Botao>
      ) : null}
    </div>
  );
}

function RespostaEnviada({ tarefa }: { tarefa: TarefaVisao }) {
  if (tarefa.estado === "pendente" || tarefa.tipo === "fiz") return null;
  const imagem = tarefa.arquivoUrl && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(tarefa.arquivoUrl);
  return (
    <div className="mt-3 rounded-card border border-linha bg-superficie p-4">
      <p className="text-legenda font-bold uppercase tracking-wide text-suave">Sua resposta</p>
      {tarefa.resposta ? (
        tarefa.tipo === "link" ? (
          <a href={tarefa.resposta} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1.5 break-all text-corpo font-bold text-acao underline underline-offset-4">
            {tarefa.resposta}
            <ExternalLink className="size-4 shrink-0" />
          </a>
        ) : (
          <p className="mt-1 whitespace-pre-line text-corpo">{tarefa.resposta}</p>
        )
      ) : null}
      {tarefa.arquivoUrl ? (
        imagem ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={tarefa.arquivoUrl} alt="Arquivo enviado" className="mt-2 max-h-64 rounded-botao border border-linha" />
        ) : (
          <a href={tarefa.arquivoUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-corpo font-bold text-acao underline underline-offset-4">
            <Paperclip className="size-4" /> Ver arquivo enviado
          </a>
        )
      ) : null}
    </div>
  );
}
