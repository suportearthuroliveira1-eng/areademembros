"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Megaphone, PenLine } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { Folha } from "@/components/ui/folha";
import { useToast } from "@/components/ui/toast";
import { escolherTrilha } from "@/app/(aluna)/acoes";
import { cn } from "@/lib/utils";

const OPCOES = [
  { id: "pago", nome: "Trilha Pago", texto: "Você divulga com anúncios. Vai mais rápido, mas precisa de um valor pra investir.", icone: Megaphone, cor: "#1D4E5F" },
  { id: "organico", nome: "Trilha Orgânico", texto: "Você divulga postando conteúdo. Não precisa investir, pede constância.", icone: PenLine, cor: "#9C4A2B" },
] as const;

/** Escolha da trilha: a escolhida conta na jornada, a outra vira "Trilha extra". */
export function EscolherTrilha({ atual, children }: { atual: "pago" | "organico" | null; children: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const [escolha, setEscolha] = useState<"pago" | "organico" | null>(atual);
  const [salvando, iniciar] = useTransition();
  const avisar = useToast();
  const router = useRouter();

  function salvar() {
    if (!escolha) return;
    iniciar(async () => {
      const r = await escolherTrilha(escolha);
      if (r.erro) avisar(r.erro, "erro");
      else {
        if (r.mensagem) avisar(r.mensagem);
        setAberta(false);
        router.refresh();
      }
    });
  }

  return (
    <Folha aberta={aberta} aoMudar={setAberta} titulo="Qual trilha você vai seguir?" descricao="Dá pra trocar depois no seu perfil. A outra trilha continua aberta como extra." gatilho={children}>
      <div role="radiogroup" aria-label="Trilha" className="space-y-3 pt-2">
        {OPCOES.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={escolha === o.id}
            onClick={() => setEscolha(o.id)}
            className={cn(
              "flex w-full items-start gap-3 rounded-card border-2 p-4 text-left transition-colors duration-150",
              escolha === o.id ? "border-acao bg-acao-clara" : "border-linha bg-superficie",
            )}
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full text-white" style={{ background: o.cor }} aria-hidden>
              <o.icone className="size-5" />
            </span>
            <span>
              <span className="block text-corpo font-bold">{o.nome}</span>
              <span className="block text-apoio text-suave">{o.texto}</span>
            </span>
          </button>
        ))}
      </div>
      <Botao largura="total" className="mt-5" disabled={!escolha || salvando} onClick={salvar}>
        {salvando ? <LoaderCircle className="size-5 animate-spin" /> : null}
        Confirmar minha trilha
      </Botao>
    </Folha>
  );
}
