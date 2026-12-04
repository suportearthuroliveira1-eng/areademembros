"use client";

import * as React from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { MapaJornada } from "@/components/aluna/mapa";
import { PassosInstalar } from "@/components/aluna/instalar";
import { Botao } from "@/components/ui/botao";
import { Input } from "@/components/ui/campo";
import { concluirOnboarding, salvarNome } from "@/app/(aluna)/acoes";
import { cn } from "@/lib/utils";

export function Onboarding({ nomeInicial, etapas, area }: { nomeInicial: string; etapas: string[]; area: string }) {
  const [passo, setPasso] = React.useState(0);
  const [erro, setErro] = React.useState<string | null>(null);
  const [salvando, iniciar] = React.useTransition();
  const [indo, iniciarFim] = React.useTransition();

  function salvar(form: FormData) {
    setErro(null);
    iniciar(async () => {
      const r = await salvarNome({}, form);
      if (r.erro) setErro(r.erro);
      else setPasso(1);
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-6 flex justify-center gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={passo + 1} aria-label={`Passo ${passo + 1} de 3`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("h-1.5 rounded-full transition-all duration-200", i === passo ? "w-8 bg-acao" : i < passo ? "w-4 bg-conquista" : "w-4 bg-linha-forte")} />
        ))}
      </div>

      {passo === 0 ? (
        <form action={salvar} className="mt-10 flex flex-1 flex-col">
          <h1 className="text-display">Como você quer ser chamada?</h1>
          <p className="mt-2 text-corpo text-suave">É assim que a gente vai falar com você por aqui.</p>
          <label htmlFor="nome" className="sr-only">
            Seu nome
          </label>
          <Input id="nome" name="nome" defaultValue={nomeInicial} autoComplete="given-name" autoCapitalize="words" maxLength={60} className="mt-6" aria-invalid={!!erro} required autoFocus />
          {erro ? (
            <p role="alert" className="mt-2 text-apoio font-medium text-alerta">
              {erro}
            </p>
          ) : null}
          <Botao type="submit" largura="total" className="mt-5" disabled={salvando}>
            {salvando ? <LoaderCircle className="size-5 animate-spin" /> : null}
            Continuar
          </Botao>
        </form>
      ) : null}

      {passo === 1 ? (
        <div className="mt-10 flex flex-1 flex-col">
          <h1 className="text-display">Coloca o {area} na tela do celular</h1>
          <p className="mt-2 text-corpo text-suave">Ele vira um app: você abre com um toque e não precisa digitar o e-mail de novo.</p>
          <div className="mt-5">
            <PassosInstalar />
          </div>
          <Botao largura="total" className="mt-6" onClick={() => setPasso(2)}>
            Continuar
          </Botao>
          <Botao variante="texto" tamanho="medio" largura="total" className="mt-1" onClick={() => setPasso(2)}>
            Pular, faço depois
          </Botao>
        </div>
      ) : null}

      {passo === 2 ? (
        <div className="mt-10 flex flex-1 flex-col">
          <h1 className="text-display">Seu caminho</h1>
          <p className="mt-2 text-corpo text-suave">São {etapas.length} etapas até você escalar. Você começa aqui, no ponto zero, e vai vendo o avanço toda vez que entrar.</p>
          <div className="mt-6 rounded-card border border-linha bg-superficie p-5">
            <MapaJornada etapas={etapas} atual={0} vertical />
          </div>
          <Botao largura="total" className="mt-6" disabled={indo} onClick={() => iniciarFim(() => concluirOnboarding())}>
            {indo ? <LoaderCircle className="size-5 animate-spin" /> : null}
            Começar pela aula 1
            <ArrowRight className="size-5" />
          </Botao>
        </div>
      ) : null}
    </div>
  );
}
