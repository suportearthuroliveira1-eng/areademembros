"use client";

import * as React from "react";
import { Share2 } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { Selo } from "@/components/selo";
import { useToast } from "@/components/ui/toast";
import { marcosVistos, type MarcoGanho } from "@/app/(aluna)/acoes";

const Ctx = React.createContext<(marcos: MarcoGanho[]) => void>(() => {});

/** Chame `celebrar(marcos)` quando uma ação devolver marcos novos. */
export function useMarcos() {
  return React.useContext(Ctx);
}

/**
 * Marco atingido: animação curta (1,5 s, uma vez), selo dourado discreto e
 * card pronto pra compartilhar no story. Sem confete, sem mascote.
 */
export function ProvedorMarcos({ iniciais, children }: { iniciais: MarcoGanho[]; children: React.ReactNode }) {
  const [fila, setFila] = React.useState<MarcoGanho[]>(iniciais);
  const avisar = useToast();
  const atual = fila[0];

  const celebrar = React.useCallback((marcos: MarcoGanho[]) => {
    if (marcos.length) setFila((f) => [...f, ...marcos.filter((m) => !f.some((x) => x.key === m.key))]);
  }, []);

  React.useEffect(() => {
    if (atual) void marcosVistos();
  }, [atual]);

  async function compartilhar(m: MarcoGanho) {
    const url = `/api/story/${m.key}`;
    try {
      const resposta = await fetch(url);
      const blob = await resposta.blob();
      const arquivo = new File([blob], `sdm-${m.key}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: m.name });
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = arquivo.name;
      link.click();
      avisar("Card salvo. É só postar no seu story.");
    } catch {
      window.open(url, "_blank");
    }
  }

  return (
    <Ctx.Provider value={celebrar}>
      {children}
      {atual ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-marco"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-player/70 animate-surgir md:items-center"
        >
          <div className="w-full max-w-md rounded-t-[20px] bg-superficie px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-8 text-center animate-subir md:rounded-[20px] md:pb-8">
            <div className="relative mx-auto grid size-28 place-items-center">
              <span className="absolute inset-0 rounded-full bg-conquista animate-brilho" aria-hidden />
              <Selo icone={atual.badge} tamanho={104} className="animate-selo" />
            </div>
            <p className="mt-5 text-legenda font-bold uppercase tracking-[0.14em] text-conquista-escura">Marco conquistado</p>
            <h2 id="titulo-marco" className="mt-1 text-titulo">
              {atual.name}
            </h2>
            {atual.description ? <p className="mt-2 text-corpo text-suave">{atual.description}</p> : null}
            <Botao largura="total" className="mt-6" onClick={() => setFila((f) => f.slice(1))} autoFocus>
              Continuar
            </Botao>
            <Botao variante="texto" tamanho="medio" largura="total" className="mt-1" onClick={() => compartilhar(atual)}>
              <Share2 className="size-5" />
              Compartilhar no story
            </Botao>
          </div>
        </div>
      ) : null}
    </Ctx.Provider>
  );
}
