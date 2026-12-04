import Link from "next/link";
import { cn } from "@/lib/utils";

export function CabecalhoAdmin({
  titulo,
  descricao,
  children,
  voltar,
}: {
  titulo: string;
  descricao?: string;
  children?: React.ReactNode;
  voltar?: { href: string; texto: string };
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {voltar ? (
          <Link href={voltar.href} className="mb-1 inline-flex h-8 items-center text-apoio font-bold text-acao hover:underline">
            ← {voltar.texto}
          </Link>
        ) : null}
        <h1 className="text-titulo md:text-display">{titulo}</h1>
        {descricao ? <p className="mt-1 text-apoio text-suave md:text-corpo">{descricao}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}

/** Bloco com título, usado nas telas do admin. */
export function Secao({
  titulo,
  descricao,
  acoes,
  children,
  className,
}: {
  titulo?: string;
  descricao?: string;
  acoes?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-card border border-linha bg-superficie p-4 md:p-6", className)}>
      {titulo || acoes ? (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            {titulo ? <h2 className="text-subtitulo">{titulo}</h2> : null}
            {descricao ? <p className="mt-0.5 text-apoio text-suave">{descricao}</p> : null}
          </div>
          {acoes ? <div className="flex shrink-0 flex-wrap items-center gap-2">{acoes}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Tabela simples: rola de lado dentro do próprio bloco (a página nunca rola de lado). */
export function Tabela({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-card border border-linha bg-superficie", className)}>
      <table className="w-full min-w-[640px] border-collapse text-left text-apoio">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <th className={cn("border-b border-linha bg-fundo px-4 py-3 text-legenda font-bold uppercase tracking-wide text-suave", className)}>{children}</th>;
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("border-b border-linha px-4 py-3 align-middle", className)}>{children}</td>;
}

/** Número grande clicável da visão geral. */
export function Indicador({
  rotulo,
  valor,
  href,
  tom = "normal",
  ajuda,
}: {
  rotulo: string;
  valor: number | string;
  href?: string;
  tom?: "normal" | "alerta" | "conquista";
  ajuda?: string;
}) {
  const conteudo = (
    <>
      <span className="text-apoio font-medium text-suave">{rotulo}</span>
      <span
        className={cn(
          "mt-1 block font-titulo text-display font-semibold num",
          tom === "alerta" ? "text-alerta" : tom === "conquista" ? "text-conquista-escura" : "text-texto",
        )}
      >
        {valor}
      </span>
      {ajuda ? <span className="mt-0.5 block text-legenda text-suave">{ajuda}</span> : null}
    </>
  );
  const classe = "block rounded-card border border-linha bg-superficie p-4 transition-colors duration-150";
  return href ? (
    <Link href={href} className={cn(classe, "hover:border-acao")}>
      {conteudo}
    </Link>
  ) : (
    <div className={classe}>{conteudo}</div>
  );
}
