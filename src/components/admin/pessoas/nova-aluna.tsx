"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Botao } from "@/components/ui/botao";
import { Campo, Chave, Input, Textarea } from "@/components/ui/campo";
import { Folha } from "@/components/ui/folha";
import { cn } from "@/lib/utils";
import { criarAluna, criarVarias, importarCsv } from "@/app/admin/alunas/acoes";
import { CamposAcesso, type OpcaoProduto } from "./campos-acesso";

const MODOS = [
  { id: "uma", texto: "Uma aluna" },
  { id: "varias", texto: "Colar e-mails" },
  { id: "csv", texto: "Importar CSV" },
] as const;

export function NovaAluna({ produtos }: { produtos: OpcaoProduto[] }) {
  const [aberta, setAberta] = useState(false);
  const [modo, setModo] = useState<(typeof MODOS)[number]["id"]>("uma");
  const router = useRouter();
  const concluir = () => {
    setAberta(false);
    router.refresh();
  };
  return (
    <Folha
      aberta={aberta}
      aoMudar={setAberta}
      lado="direita"
      titulo="Nova aluna"
      descricao="Salvou, ela recebe o e-mail de acesso na hora."
      gatilho={
        <Botao tamanho="medio">
          <UserPlus className="size-5" />
          Nova aluna
        </Botao>
      }
    >
      <div role="tablist" aria-label="Como criar" className="mb-5 grid grid-cols-3 gap-1 rounded-botao bg-fundo p-1">
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={modo === m.id}
            onClick={() => setModo(m.id)}
            className={cn("h-10 rounded-[9px] text-legenda font-bold transition-colors duration-150", modo === m.id ? "bg-superficie text-acao shadow-leve" : "text-suave")}
          >
            {m.texto}
          </button>
        ))}
      </div>

      {modo === "uma" ? (
        <FormAcao acao={criarAluna} aoConcluir={concluir} limparAoConcluir className="space-y-4">
          <Campo rotulo="Nome" htmlFor="na-nome">
            <Input id="na-nome" name="nome" autoComplete="off" placeholder="Como ela se chama" />
          </Campo>
          <Campo rotulo="E-mail da compra" htmlFor="na-email">
            <Input id="na-email" name="email" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" required placeholder="ela@gmail.com" />
          </Campo>
          <CamposAcesso produtos={produtos} prefixo="na" />
          <BotaoEnviar largura="total">Criar acesso e mandar e-mail</BotaoEnviar>
        </FormAcao>
      ) : null}

      {modo === "varias" ? (
        <FormAcao acao={criarVarias} aoConcluir={concluir} limparAoConcluir className="space-y-4">
          <Campo rotulo="E-mails" htmlFor="nv-emails" ajuda="Um por linha. Todas recebem o mesmo produto e a mesma validade.">
            <Textarea id="nv-emails" name="emails" rows={7} required autoCapitalize="none" spellCheck={false} placeholder={"ana@gmail.com\nbia@hotmail.com"} />
          </Campo>
          <CamposAcesso produtos={produtos} prefixo="nv" />
          <BotaoEnviar largura="total">Criar acessos e mandar e-mails</BotaoEnviar>
        </FormAcao>
      ) : null}

      {modo === "csv" ? (
        <FormAcao acao={importarCsv} aoConcluir={concluir} limparAoConcluir className="space-y-4">
          <Campo rotulo="Arquivo CSV" htmlFor="nc-arquivo" ajuda="Primeira linha com os nomes das colunas: nome, email, telefone.">
            <input
              id="nc-arquivo"
              name="arquivo"
              type="file"
              accept=".csv,text/csv,text/plain"
              required
              className="block w-full rounded-botao border border-linha-forte bg-superficie text-apoio file:mr-3 file:h-12 file:border-0 file:bg-acao-clara file:px-4 file:font-bold file:text-acao-escura"
            />
          </Campo>
          <CamposAcesso produtos={produtos} prefixo="nc" />
          <Campo rotulo="Etiquetas (opcional)" htmlFor="nc-etiquetas" ajuda="Separadas por vírgula. Ex.: turma-2">
            <Input id="nc-etiquetas" name="etiquetas" autoComplete="off" />
          </Campo>
          <Chave name="mandarEmail" defaultChecked rotulo="Mandar o e-mail de acesso" ajuda="Desliga se elas já receberam o acesso por outro caminho." />
          <BotaoEnviar largura="total">Importar</BotaoEnviar>
        </FormAcao>
      ) : null}
    </Folha>
  );
}
