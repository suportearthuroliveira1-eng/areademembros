"use client";

import * as React from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type Aviso = { id: number; texto: string; tom: "ok" | "erro" };

const Ctx = React.createContext<(texto: string, tom?: "ok" | "erro") => void>(() => {});

/** Toast: aviso curto no topo por 3 s. */
export function ProvedorToast({ children }: { children: React.ReactNode }) {
  const [avisos, setAvisos] = React.useState<Aviso[]>([]);
  const avisar = React.useCallback((texto: string, tom: "ok" | "erro" = "ok") => {
    const id = Date.now() + Math.random();
    setAvisos((a) => [...a.slice(-1), { id, texto, tom }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tom === "erro" ? 5000 : 3000);
  }, []);
  return (
    <Ctx.Provider value={avisar}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] z-[70] flex flex-col items-center gap-2 px-4"
        aria-live="polite"
        role="status"
      >
        {avisos.map((a) => (
          <div
            key={a.id}
            className={cn(
              "pointer-events-auto flex max-w-md items-center gap-2.5 rounded-botao px-4 py-3 text-apoio font-bold text-white shadow-leve animate-descer",
              a.tom === "erro" ? "bg-alerta" : "bg-texto",
            )}
          >
            {a.tom === "erro" ? <CircleAlert className="size-5 shrink-0" /> : <CheckCircle2 className="size-5 shrink-0 text-conquista" />}
            {a.texto}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return React.useContext(Ctx);
}
