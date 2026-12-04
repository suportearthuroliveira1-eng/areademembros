import { Award, Flag, Footprints, Megaphone, Package, Rocket, ShoppingBag, Sparkles, Star, Trophy, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";

export const ICONES_SELO = {
  passo: Footprints,
  base: Flag,
  produto: Package,
  funil: Workflow,
  anuncio: Megaphone,
  venda: ShoppingBag,
  escala: Rocket,
  estrela: Star,
  trofeu: Trophy,
  medalha: Award,
  brilho: Sparkles,
} as const;

export type IconeSelo = keyof typeof ICONES_SELO;

/** Selo de conquista: dourado, discreto, sem mascote. */
export function Selo({
  icone,
  tamanho = 64,
  conquistado = true,
  className,
}: {
  icone: string;
  tamanho?: number;
  conquistado?: boolean;
  className?: string;
}) {
  const Icone = ICONES_SELO[icone as IconeSelo] ?? Star;
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full",
        conquistado ? "bg-conquista text-white shadow-[inset_0_0_0_3px_rgba(255,255,255,0.35),0_2px_8px_rgba(122,92,34,0.35)]" : "bg-linha text-suave/60",
        className,
      )}
      style={{ width: tamanho, height: tamanho }}
    >
      <span
        className={cn("absolute rounded-full border", conquistado ? "border-white/50" : "border-linha-forte")}
        style={{ inset: Math.max(3, tamanho * 0.09) }}
      />
      <Icone style={{ width: tamanho * 0.42, height: tamanho * 0.42 }} strokeWidth={1.8} />
    </span>
  );
}
