"use client";

import { useEffect, useRef } from "react";
import { Check, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

/** Mapa da jornada: as 8 etapas e o ponto "você está aqui". Mesmos nomes do App. */
export function MapaJornada({ etapas, atual, concluida, vertical }: { etapas: readonly string[]; atual: number; concluida?: boolean; vertical?: boolean }) {
  const aqui = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const el = aqui.current;
    const pai = el?.parentElement;
    if (el && pai && !vertical) pai.scrollLeft = el.offsetLeft - pai.clientWidth / 2 + el.clientWidth / 2;
  }, [atual, vertical]);

  if (vertical) {
    return (
      <ol className="relative">
        {etapas.map((nome, i) => {
          const feita = concluida || i < atual;
          const eAqui = !concluida && i === atual;
          return (
            <li key={nome} className="relative flex min-h-14 items-start gap-4 pb-4 last:pb-0" aria-current={eAqui ? "step" : undefined}>
              {i < etapas.length - 1 ? <span className={cn("absolute left-[15px] top-8 h-[calc(100%-32px)] w-0.5", feita ? "bg-conquista" : "bg-linha")} aria-hidden /> : null}
              <Ponto feita={feita} aqui={eAqui} numero={i + 1} />
              <div className="pt-1">
                <p className={cn("text-corpo font-bold", !feita && !eAqui && "text-suave")}>{nome}</p>
                {eAqui ? <p className="text-apoio font-bold text-acao">Você está aqui</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol className="sem-barra -mx-4 flex snap-x overflow-x-auto px-4 md:mx-0 md:px-0" aria-label="Mapa da jornada">
      {etapas.map((nome, i) => {
        const feita = concluida || i < atual;
        const eAqui = !concluida && i === atual;
        return (
          <li
            key={nome}
            ref={eAqui ? aqui : undefined}
            aria-current={eAqui ? "step" : undefined}
            className="relative flex w-[84px] shrink-0 snap-center flex-col items-center text-center md:w-auto md:flex-1"
          >
            {i > 0 ? <span className={cn("absolute right-1/2 top-[15px] h-0.5 w-full", feita || eAqui ? "bg-conquista" : "bg-linha")} aria-hidden /> : null}
            <Ponto feita={feita} aqui={eAqui} numero={i + 1} />
            <span className={cn("mt-2 px-1 text-legenda font-bold leading-tight", eAqui ? "text-acao" : feita ? "text-texto" : "text-suave")}>{nome}</span>
            {eAqui ? (
              <span className="mt-1 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-acao px-2 py-0.5 text-[11px] font-bold leading-4 text-white">
                <MapPin className="size-3" />
                você está aqui
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function Ponto({ feita, aqui, numero }: { feita: boolean; aqui: boolean; numero: number }) {
  return (
    <span
      className={cn(
        "relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-apoio font-bold num",
        feita ? "bg-conquista text-white" : aqui ? "bg-acao text-white ring-4 ring-acao-clara" : "border-2 border-linha-forte bg-fundo text-suave",
      )}
      aria-hidden
    >
      {feita ? <Check className="size-4" strokeWidth={3} /> : numero}
    </span>
  );
}
