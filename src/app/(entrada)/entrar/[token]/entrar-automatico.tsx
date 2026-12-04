"use client";

import { useEffect, useRef, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { entrarComLink } from "../../acoes";

export function EntrarAutomatico({ token }: { token: string }) {
  const [entrando, iniciar] = useTransition();
  const ja = useRef(false);

  useEffect(() => {
    if (ja.current) return;
    ja.current = true;
    iniciar(() => entrarComLink(token));
  }, [token]);

  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <h1 className="text-titulo">Abrindo sua área</h1>
      <p className="mt-2 text-corpo text-suave">Só um instante, você já vai entrar.</p>
      <Botao largura="total" className="mt-8" disabled={entrando} onClick={() => iniciar(() => entrarComLink(token))}>
        {entrando ? <LoaderCircle className="size-5 animate-spin" /> : null}
        Entrar
      </Botao>
    </div>
  );
}
