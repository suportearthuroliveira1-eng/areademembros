import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-card border border-linha bg-superficie shadow-leve", className)} {...props} />;
}

export function EstadoVazio({
  icone,
  titulo,
  texto,
  children,
  className,
}: {
  icone?: React.ReactNode;
  titulo: string;
  texto?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-card border border-dashed border-linha-forte px-6 py-10 text-center", className)}>
      {icone ? <div className="mb-3 grid size-12 place-items-center rounded-full bg-acao-clara text-acao">{icone}</div> : null}
      <p className="font-titulo text-subtitulo font-semibold">{titulo}</p>
      {texto ? <p className="mt-1 max-w-sm text-apoio text-suave">{texto}</p> : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulsar rounded-card bg-linha", className)} aria-hidden />;
}

export function Avatar({ nome, foto, tamanho = 48, className }: { nome: string; foto?: string | null; tamanho?: number; className?: string }) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const ini = partes.length ? (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase() : "•";
  return foto ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={foto}
      alt=""
      width={tamanho}
      height={tamanho}
      className={cn("shrink-0 rounded-full object-cover", className)}
      style={{ width: tamanho, height: tamanho }}
    />
  ) : (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-full bg-acao-clara font-bold text-acao-escura", className)}
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.36) }}
    >
      {ini}
    </span>
  );
}
