import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const estilo = cva("inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-legenda font-bold", {
  variants: {
    tom: {
      nova: "bg-fundo text-suave ring-1 ring-inset ring-linha-forte",
      andamento: "bg-acao-clara text-acao-escura",
      concluida: "bg-conquista-clara text-conquista-escura",
      trancada: "bg-linha text-suave",
      pendente: "bg-alerta-clara text-[#8f3f1d]",
      neutro: "bg-linha text-texto",
      escuro: "bg-black/55 text-white backdrop-blur-sm",
      acao: "bg-acao text-white",
    },
  },
  defaultVariants: { tom: "neutro" },
});

export type TomChip = NonNullable<VariantProps<typeof estilo>["tom"]>;

export function Chip({ tom, className, children }: { tom?: TomChip; className?: string; children: React.ReactNode }) {
  return <span className={cn(estilo({ tom }), className)}>{children}</span>;
}

export const ROTULO_ESTADO = {
  nova: "Nova",
  andamento: "Em andamento",
  concluida: "Concluída",
  trancada: "Trancada",
} as const;

export const ROTULO_TIPO_AULA = { aula: "Aula", pratica: "Prática", tarefa: "Tarefa", ao_vivo: "Ao vivo" } as const;
