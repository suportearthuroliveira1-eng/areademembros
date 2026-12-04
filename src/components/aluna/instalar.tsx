"use client";

import * as React from "react";
import { Download, EllipsisVertical, PlusSquare, Share, Smartphone } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { cn } from "@/lib/utils";

type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const PASSOS = {
  iphone: [
    { icone: Share, titulo: "Toque em Compartilhar", texto: "É o quadradinho com a seta pra cima, na barra do Safari." },
    { icone: PlusSquare, titulo: "Escolha “Adicionar à Tela de Início”", texto: "Role a lista um pouquinho pra baixo até achar." },
    { icone: Smartphone, titulo: "Toque em Adicionar", texto: "Pronto: o SDM aparece junto com os seus apps." },
  ],
  android: [
    { icone: EllipsisVertical, titulo: "Toque nos três pontinhos", texto: "Ficam no canto de cima do Chrome." },
    { icone: Download, titulo: "Escolha “Instalar app”", texto: "Em alguns celulares aparece como “Adicionar à tela inicial”." },
    { icone: Smartphone, titulo: "Confirme em Instalar", texto: "Pronto: o SDM aparece junto com os seus apps." },
  ],
} as const;

/** Passo a passo pra colocar o SDM na tela do celular (iPhone e Android). */
export function PassosInstalar() {
  const [sistema, setSistema] = React.useState<"iphone" | "android">("iphone");
  const [evento, setEvento] = React.useState<EventoInstalar | null>(null);
  const [instalado, setInstalado] = React.useState(false);

  React.useEffect(() => {
    // Só dá pra saber o aparelho depois de montar no navegador.
    const detectar = window.setTimeout(() => {
      if (/android/i.test(navigator.userAgent)) setSistema("android");
      if (window.matchMedia("(display-mode: standalone)").matches) setInstalado(true);
    }, 0);
    const guardar = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
    };
    window.addEventListener("beforeinstallprompt", guardar);
    return () => {
      window.clearTimeout(detectar);
      window.removeEventListener("beforeinstallprompt", guardar);
    };
  }, []);

  if (instalado) {
    return <p className="rounded-card bg-acao-clara px-4 py-4 text-corpo font-bold text-acao-escura">Você já está usando o SDM instalado. Tudo certo por aqui.</p>;
  }

  return (
    <div>
      {evento ? (
        <Botao
          variante="secundario"
          largura="total"
          className="mb-4"
          onClick={async () => {
            await evento.prompt();
            const r = await evento.userChoice;
            if (r.outcome === "accepted") setInstalado(true);
            setEvento(null);
          }}
        >
          <Download className="size-5" />
          Instalar agora
        </Botao>
      ) : null}
      <div className="grid grid-cols-2 gap-1 rounded-botao bg-linha p-1" role="tablist" aria-label="Seu celular">
        {(["iphone", "android"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={sistema === s}
            onClick={() => setSistema(s)}
            className={cn("h-11 rounded-[9px] text-apoio font-bold transition-colors duration-150", sistema === s ? "bg-superficie text-texto shadow-leve" : "text-suave")}
          >
            {s === "iphone" ? "iPhone" : "Android"}
          </button>
        ))}
      </div>
      <ol className="mt-4 space-y-3">
        {PASSOS[sistema].map((p, i) => (
          <li key={p.titulo} className="flex items-start gap-3 rounded-card border border-linha bg-superficie p-4">
            <span className="relative grid size-12 shrink-0 place-items-center rounded-botao bg-acao-clara text-acao">
              <p.icone className="size-6" />
              <span className="absolute -left-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-acao text-legenda font-bold text-white num">{i + 1}</span>
            </span>
            <span>
              <span className="block text-corpo font-bold">{p.titulo}</span>
              <span className="block text-apoio text-suave">{p.texto}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-legenda text-suave">{sistema === "iphone" ? "No iPhone, precisa abrir pelo Safari." : "No Android, funciona melhor pelo Chrome."}</p>
    </div>
  );
}
