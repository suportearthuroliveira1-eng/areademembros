"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Link2, LoaderCircle } from "lucide-react";
import { Botao, type BotaoProps } from "@/components/ui/botao";
import { useToast } from "@/components/ui/toast";
import type { Resultado } from "@/lib/resultado";

async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

export function BotaoCopiar({ texto, rotulo = "Copiar", ...props }: { texto: string; rotulo?: string } & Omit<BotaoProps, "onClick" | "children">) {
  const [copiado, setCopiado] = useState(false);
  const avisar = useToast();
  return (
    <Botao
      variante="neutro"
      tamanho="pequeno"
      {...props}
      onClick={async () => {
        if (await copiarTexto(texto)) {
          setCopiado(true);
          setTimeout(() => setCopiado(false), 2000);
        } else avisar("Não consegui copiar sozinho. Seleciona o texto e copia na mão.", "erro");
      }}
    >
      {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copiado ? "Copiado" : rotulo}
    </Botao>
  );
}

/** Gera o link de entrada direta e mostra pra copiar. */
export function LinkEntrada({ gerar }: { gerar: () => Promise<Resultado & { link?: string }> }) {
  const [link, setLink] = useState<string | null>(null);
  const [rodando, iniciar] = useTransition();
  const avisar = useToast();
  return (
    <div className="w-full">
      <Botao
        variante="neutro"
        tamanho="medio"
        largura="total"
        disabled={rodando}
        onClick={() =>
          iniciar(async () => {
            const r = await gerar();
            if (r.erro || !r.link) return avisar(r.erro ?? "Não consegui gerar o link. Tenta de novo.", "erro");
            setLink(r.link);
            if (await copiarTexto(r.link)) avisar("Link copiado. Vale por 7 dias e só funciona uma vez.");
          })
        }
      >
        {rodando ? <LoaderCircle className="size-4 animate-spin" /> : <Link2 className="size-5" />}
        Copiar link de entrada direta
      </Botao>
      {link ? (
        <div className="mt-2 rounded-botao border border-linha bg-fundo p-3">
          <p className="break-all text-legenda text-suave">{link}</p>
          <BotaoCopiar texto={link} className="mt-2" />
        </div>
      ) : null}
    </div>
  );
}

/** Campo somente leitura com botão de copiar (URL de webhook, chave secreta). */
export function CampoCopiar({ rotulo, valor, oculto }: { rotulo: string; valor: string; oculto?: boolean }) {
  const [mostrar, setMostrar] = useState(!oculto);
  return (
    <div>
      <p className="mb-1.5 text-apoio font-bold">{rotulo}</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-botao border border-linha bg-fundo px-3 py-3 text-legenda">
          {valor ? (mostrar ? valor : "•".repeat(24)) : "Ainda não tem chave. Gere uma."}
        </code>
        {oculto && valor ? (
          <Botao variante="neutro" tamanho="pequeno" onClick={() => setMostrar((m) => !m)}>
            {mostrar ? "Esconder" : "Mostrar"}
          </Botao>
        ) : null}
        {valor ? <BotaoCopiar texto={valor} /> : null}
      </div>
    </div>
  );
}
