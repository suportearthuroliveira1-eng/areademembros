"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { Botao, type BotaoProps } from "@/components/ui/botao";
import { useToast } from "@/components/ui/toast";
import type { Resultado } from "@/lib/resultado";

/**
 * Formulário ligado a uma server action `(anterior, formData) => Resultado`.
 * Mostra toast de sucesso ou erro e chama aoConcluir quando dá certo.
 */
export function FormAcao({
  acao,
  children,
  aoConcluir,
  className,
  limparAoConcluir,
}: {
  acao: (anterior: Resultado, form: FormData) => Promise<Resultado>;
  children: React.ReactNode;
  aoConcluir?: (r: Resultado) => void;
  className?: string;
  limparAoConcluir?: boolean;
}) {
  const avisar = useToast();
  const ref = React.useRef<HTMLFormElement>(null);
  const [estado, enviar] = React.useActionState(async (anterior: Resultado, form: FormData) => {
    const r = await acao(anterior, form);
    if (r?.erro) avisar(r.erro, "erro");
    else if (r?.ok) {
      if (r.mensagem) avisar(r.mensagem);
      if (limparAoConcluir) ref.current?.reset();
      aoConcluir?.(r);
    }
    return r ?? {};
  }, {} as Resultado);
  return (
    <form ref={ref} action={enviar} className={className}>
      {children}
      {estado?.erro ? (
        <p role="alert" className="mt-3 rounded-botao bg-alerta-clara px-4 py-3 text-apoio font-medium text-alerta">
          {estado.erro}
        </p>
      ) : null}
    </form>
  );
}

/** Botão de enviar que mostra o carregando sozinho. */
export function BotaoEnviar({ children, ...props }: BotaoProps) {
  const { pending } = useFormStatus();
  return (
    <Botao type="submit" disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending ? <LoaderCircle className="size-5 animate-spin" /> : null}
      {children}
    </Botao>
  );
}

/** Botão que roda uma ação direta (sem campos), com confirmação opcional. */
export function BotaoAcao({
  acao,
  confirmar,
  children,
  aoConcluir,
  ...props
}: Omit<BotaoProps, "onClick"> & {
  acao: () => Promise<Resultado | void>;
  confirmar?: string;
  aoConcluir?: () => void;
}) {
  const avisar = useToast();
  const [rodando, iniciar] = React.useTransition();
  return (
    <Botao
      {...props}
      disabled={rodando || props.disabled}
      aria-busy={rodando}
      onClick={() => {
        if (confirmar && !window.confirm(confirmar)) return;
        iniciar(async () => {
          const r = await acao();
          if (r?.erro) avisar(r.erro, "erro");
          else {
            if (r?.mensagem) avisar(r.mensagem);
            aoConcluir?.();
          }
        });
      }}
    >
      {rodando ? <LoaderCircle className="size-4 animate-spin" /> : null}
      {children}
    </Botao>
  );
}
