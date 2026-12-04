"use client";

import { useState, useTransition } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Botao } from "@/components/ui/botao";
import { Campo, Input, Textarea } from "@/components/ui/campo";
import { Chip } from "@/components/ui/chip";
import { Folha } from "@/components/ui/folha";
import { useToast } from "@/components/ui/toast";
import { cn, dataHora } from "@/lib/utils";
import { alternarAutomacao, salvarAutomacao } from "@/app/admin/automacoes/acoes";

export type AutomacaoA = {
  id: string;
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  subject: string;
  body: string;
  padrao: { subject: string; body: string } | null;
};

const VARIAVEIS = ["nome", "email", "area", "aula", "falta", "progresso", "tarefa", "comentario", "marco", "descricao"];

export function ListaAutomacoes({ automacoes }: { automacoes: AutomacaoA[] }) {
  const avisar = useToast();
  const [form, setForm] = useState<AutomacaoA | null>(null);
  const [mudando, iniciar] = useTransition();
  return (
    <>
      <ul className="space-y-3">
        {automacoes.map((a) => (
          <li key={a.id} className="rounded-card border border-linha bg-superficie p-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-sans text-corpo font-bold tracking-normal">{a.name}</h2>
                <p className="text-apoio text-suave">{a.description}</p>
              </div>
              <label className="relative inline-flex h-12 shrink-0 cursor-pointer items-center">
                <span className="sr-only">
                  {a.name}: {a.enabled ? "ligada" : "desligada"}
                </span>
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={a.enabled}
                  disabled={mudando}
                  onChange={(e) => {
                    const ligada = e.target.checked;
                    iniciar(async () => {
                      const r = await alternarAutomacao(a.id, ligada);
                      if (r?.erro) avisar(r.erro, "erro");
                      else if (r?.mensagem) avisar(r.mensagem);
                    });
                  }}
                />
                <span className="h-7 w-12 rounded-full bg-linha-forte transition-colors duration-150 peer-checked:bg-acao peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-acao" />
                <span className="absolute left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-150 peer-checked:translate-x-5" />
              </label>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-botao bg-fundo px-3 py-2">
              <p className={cn("min-w-0 flex-1 truncate text-apoio", !a.enabled && "text-suave")}>
                <span className="font-bold">Assunto:</span> {a.subject}
              </p>
              <Botao variante="texto" tamanho="pequeno" className="h-12 shrink-0 px-2" onClick={() => setForm(a)}>
                <Pencil className="size-4" /> Editar texto
              </Botao>
            </div>
          </li>
        ))}
      </ul>
      <Folha aberta={!!form} aoMudar={(x) => !x && setForm(null)} titulo={form?.name ?? ""} descricao="O botão do e-mail entra sozinho no fim do texto." lado="direita">
        {form ? <FormAutomacao key={form.id} a={form} fechar={() => setForm(null)} /> : null}
      </Folha>
    </>
  );
}

function FormAutomacao({ a, fechar }: { a: AutomacaoA; fechar: () => void }) {
  return (
    <FormAcao acao={salvarAutomacao} aoConcluir={fechar} className="space-y-4 pb-2">
      <input type="hidden" name="id" value={a.id} />
      <Campo rotulo="Assunto" htmlFor="au-assunto">
        <Input id="au-assunto" name="assunto" defaultValue={a.subject} required />
      </Campo>
      <Campo rotulo="Texto" htmlFor="au-texto" ajuda="Pule uma linha em branco pra separar parágrafos.">
        <Textarea id="au-texto" name="texto" defaultValue={a.body} rows={10} required />
      </Campo>
      <div>
        <p className="mb-1.5 text-apoio font-bold">Variáveis que você pode usar</p>
        <p className="flex flex-wrap gap-1.5">
          {VARIAVEIS.map((v) => (
            <code key={v} className="rounded-md bg-linha px-2 py-1 text-legenda">{`{{${v}}}`}</code>
          ))}
        </p>
        <p className="mt-1.5 text-apoio text-suave">Cada uma é trocada pelo dado da aluna na hora do envio. As que não fazem sentido nessa automação ficam em branco.</p>
      </div>
      {a.padrao ? (
        <Botao
          variante="neutro"
          tamanho="medio"
          largura="total"
          onClick={() => {
            const assunto = document.getElementById("au-assunto") as HTMLInputElement | null;
            const texto = document.getElementById("au-texto") as HTMLTextAreaElement | null;
            if (assunto) assunto.value = a.padrao!.subject;
            if (texto) texto.value = a.padrao!.body;
          }}
        >
          <RotateCcw className="size-4" /> Restaurar texto padrão
        </Botao>
      ) : null}
      <BotaoEnviar largura="total">Salvar texto</BotaoEnviar>
    </FormAcao>
  );
}

export type EmailA = { id: string; to: string; subject: string; kind: string; status: "enviado" | "simulado" | "erro"; error: string | null; quando: string; html: string };

const NOME_TIPO: Record<string, string> = {
  boas_vindas: "Boas-vindas",
  parada_3: "Parada 3 dias",
  parada_7: "Parada 7 dias",
  parada_14: "Parada 14 dias",
  tarefa_aprovada: "Tarefa aprovada",
  tarefa_ajuste: "Pedido de ajuste",
  marco: "Marco",
  aviso: "Aviso",
  geral: "Geral",
};

export function UltimosEmails({ emails }: { emails: EmailA[] }) {
  const [ver, setVer] = useState<EmailA | null>(null);
  if (emails.length === 0) return <p className="text-apoio text-suave">Nenhum e-mail saiu ainda. Quando sair, aparece aqui.</p>;
  return (
    <>
      <ul className="divide-y divide-linha">
        {emails.map((e) => (
          <li key={e.id}>
            <button type="button" className="flex w-full items-center gap-3 py-3 text-left hover:bg-fundo" onClick={() => setVer(e)}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-apoio font-bold">{e.subject}</span>
                <span className="block truncate text-legenda text-suave">
                  {dataHora(e.quando)} · {e.to} · {NOME_TIPO[e.kind] ?? e.kind}
                </span>
              </span>
              <Chip tom={e.status === "enviado" ? "andamento" : e.status === "erro" ? "pendente" : "trancada"}>
                {e.status === "enviado" ? "Enviado" : e.status === "erro" ? "Erro" : "Simulado"}
              </Chip>
            </button>
          </li>
        ))}
      </ul>
      <Folha aberta={!!ver} aoMudar={(x) => !x && setVer(null)} titulo={ver?.subject ?? ""} descricao={ver ? `Pra ${ver.to} em ${dataHora(ver.quando)}` : undefined} lado="direita">
        {ver ? (
          <div className="pb-2">
            {ver.status === "erro" ? <p className="mb-3 rounded-botao bg-alerta-clara px-4 py-3 text-apoio font-medium text-alerta">Não saiu: {ver.error}</p> : null}
            {ver.status === "simulado" ? (
              <p className="mb-3 rounded-botao bg-linha px-4 py-3 text-apoio">Simulado: sem a chave do Resend o e-mail só fica gravado aqui.</p>
            ) : null}
            <iframe title="Prévia do e-mail" sandbox="" srcDoc={ver.html} className="h-[60dvh] w-full rounded-botao border border-linha bg-white" />
          </div>
        ) : null}
      </Folha>
    </>
  );
}
