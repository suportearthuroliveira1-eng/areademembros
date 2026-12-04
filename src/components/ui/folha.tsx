"use client";

import * as React from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Bottom sheet: no celular abre de baixo (nunca modal no meio da tela).
 * Com lado="direita" vira painel lateral no desktop (usado no admin).
 */
export function Folha({
  aberta,
  aoMudar,
  titulo,
  descricao,
  children,
  lado = "baixo",
  gatilho,
  className,
}: {
  aberta?: boolean;
  aoMudar?: (aberta: boolean) => void;
  titulo: string;
  descricao?: string;
  children: React.ReactNode;
  lado?: "baixo" | "direita";
  gatilho?: React.ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open={aberta} onOpenChange={aoMudar}>
      {gatilho ? <Dialog.Trigger asChild>{gatilho}</Dialog.Trigger> : null}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-player/45 animate-surgir" />
        <Dialog.Content
          aria-describedby={descricao ? undefined : undefined}
          className={cn(
            "fixed z-50 flex flex-col bg-superficie shadow-leve focus:outline-none",
            "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[20px] animate-subir",
            lado === "direita"
              ? "md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[480px] md:rounded-none md:rounded-l-[20px] md:animate-lado"
              : "md:left-1/2 md:w-[520px] md:-translate-x-1/2",
            className,
          )}
        >
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-linha-forte md:hidden" aria-hidden />
          <div className="flex shrink-0 items-start justify-between gap-4 px-5 pb-2 pt-3 md:px-6 md:pt-5">
            <div>
              <Dialog.Title className="font-titulo text-subtitulo font-semibold">{titulo}</Dialog.Title>
              {descricao ? <Dialog.Description className="mt-0.5 text-apoio text-suave">{descricao}</Dialog.Description> : null}
            </div>
            <Dialog.Close
              className="-mr-2 -mt-1 grid size-12 shrink-0 place-items-center rounded-full text-suave hover:bg-fundo"
              aria-label="Fechar"
            >
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <div className="overflow-y-auto overscroll-contain px-5 pb-[max(20px,env(safe-area-inset-bottom))] md:px-6 md:pb-6">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const FecharFolha = Dialog.Close;
