import { cn } from "@/lib/utils";

/** Logo: usa a imagem das configurações ou o nome em Fraunces. */
export function Logo({ nome = "SDM", url, className, claro }: { nome?: string; url?: string | null; className?: string; claro?: boolean }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={nome} className={cn("h-8 w-auto", className)} />;
  }
  return (
    <span className={cn("inline-flex items-center gap-2 font-titulo text-[22px] font-semibold leading-none", claro ? "text-white" : "text-acao", className)}>
      <span className={cn("grid size-8 place-items-center rounded-[10px] text-[15px]", claro ? "bg-white text-acao" : "bg-acao text-white")} aria-hidden>
        $
      </span>
      {nome}
    </span>
  );
}
