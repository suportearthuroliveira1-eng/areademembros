import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const estiloBotao = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-botao font-bold transition-[transform,background-color,border-color,color,opacity] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variante: {
        principal: "bg-acao text-white hover:bg-acao-escura active:bg-acao-escura",
        secundario: "border-[1.5px] border-acao bg-superficie text-acao hover:bg-acao-clara active:bg-acao-clara",
        texto: "text-acao underline-offset-4 hover:underline active:text-acao-escura",
        neutro: "border border-linha-forte bg-superficie text-texto hover:bg-fundo",
        perigo: "border-[1.5px] border-alerta bg-superficie text-alerta hover:bg-alerta-clara",
        claro: "bg-white text-texto hover:bg-white/90",
      },
      tamanho: {
        padrao: "h-[52px] px-6 text-corpo",
        medio: "h-12 px-5 text-corpo",
        pequeno: "h-10 px-4 text-apoio",
        icone: "size-12",
      },
      largura: {
        auto: "",
        total: "w-full",
        /** largura total no celular, automática no desktop */
        celular: "w-full md:w-auto",
      },
    },
    defaultVariants: { variante: "principal", tamanho: "padrao", largura: "auto" },
  },
);

export type BotaoProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof estiloBotao> & { asChild?: boolean };

export function Botao({ className, variante, tamanho, largura, asChild, type, ...props }: BotaoProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      className={cn(estiloBotao({ variante, tamanho, largura }), className)}
      {...(asChild ? {} : { type: type ?? "button" })}
      {...props}
    />
  );
}
