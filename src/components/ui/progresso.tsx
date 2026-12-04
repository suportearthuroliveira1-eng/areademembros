import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Barra de 8 px: trilho bege, preenchimento verde animado; em 100% vira dourada com check. */
export function BarraProgresso({
  valor,
  rotulo,
  className,
  fina,
  semCheck,
  escura,
}: {
  valor: number;
  rotulo?: string;
  className?: string;
  /** 4 px, pra colar na base das capas */
  fina?: boolean;
  semCheck?: boolean;
  /** trilho pra fundo escuro (capas e player) */
  escura?: boolean;
}) {
  const v = Math.max(0, Math.min(100, Math.round(valor)));
  const cheia = v >= 100;
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={rotulo ?? "Progresso"}
        className={cn("relative w-full overflow-hidden rounded-full", fina ? "h-1" : "h-2", escura ? "bg-white/25" : "bg-linha")}
      >
        <div
          className={cn("h-full rounded-full animate-encher", cheia ? "bg-conquista" : "bg-acao")}
          style={{ width: `${v}%` }}
        />
      </div>
      {cheia && !semCheck && !fina ? (
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-conquista text-white" aria-hidden>
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      ) : null}
    </div>
  );
}

/** Anel de progresso (sequência semanal, % do módulo). */
export function Anel({
  valor,
  tamanho = 56,
  traco = 6,
  children,
  className,
  rotulo,
}: {
  valor: number;
  tamanho?: number;
  traco?: number;
  children?: React.ReactNode;
  className?: string;
  rotulo?: string;
}) {
  const v = Math.max(0, Math.min(100, valor));
  const r = (tamanho - traco) / 2;
  const c = 2 * Math.PI * r;
  const cheio = v >= 100;
  return (
    <div
      className={cn("relative grid shrink-0 place-items-center", className)}
      style={{ width: tamanho, height: tamanho }}
      role="img"
      aria-label={rotulo ?? `${Math.round(v)}%`}
    >
      <svg width={tamanho} height={tamanho} className="-rotate-90" aria-hidden>
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" strokeWidth={traco} className="stroke-linha" />
        <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={r}
          fill="none"
          strokeWidth={traco}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * v) / 100}
          className={cn("transition-[stroke-dashoffset] duration-500 ease-out", cheio ? "stroke-conquista" : "stroke-acao")}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
