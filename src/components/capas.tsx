import { cn } from "@/lib/utils";

const PLAYER = "#121110";
const OURO = "#C8A15A";

/**
 * Capas geradas por código, no padrão da seção 7:
 * fundo preto do player com degradê na cor da fase, número grande em Fraunces
 * dourado no topo e título branco na base. Se o admin subir uma imagem, ela entra no lugar.
 */
export function CapaModulo({
  numero,
  titulo,
  cor,
  imagem,
  className,
  children,
}: {
  numero: string;
  titulo: string;
  cor: string;
  imagem?: string | null;
  className?: string;
  /** barra de progresso, chip de estado etc. */
  children?: React.ReactNode;
}) {
  if (imagem) {
    return (
      <div className={cn("relative aspect-[2/3] overflow-hidden rounded-card bg-player", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imagem} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
        {children}
      </div>
    );
  }
  return (
    <div
      className={cn("relative aspect-[2/3] overflow-hidden rounded-card", className)}
      style={{ containerType: "inline-size", background: `linear-gradient(to top, ${cor} 0%, ${cor} 12%, ${PLAYER} 82%)` }}
    >
      {/* objeto-símbolo: anel discreto no meio */}
      <div
        aria-hidden
        className="absolute left-1/2 top-[46%] aspect-square w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ border: `0.4cqw solid ${OURO}`, opacity: 0.22 }}
      />
      <div
        aria-hidden
        className="absolute left-1/2 top-[46%] aspect-square w-[52%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, ${cor} 0%, transparent 70%)`, opacity: 0.9 }}
      />
      <span
        aria-hidden
        className="absolute left-[7%] top-[4%] font-titulo font-semibold leading-none num"
        style={{ color: OURO, fontSize: numero.length > 2 ? "26cqw" : "32cqw" }}
      >
        {numero}
      </span>
      <p
        className="absolute inset-x-[7%] bottom-[11%] line-clamp-3 font-titulo font-semibold text-white"
        style={{ fontSize: "10.5cqw", lineHeight: 1.12 }}
      >
        {titulo}
      </p>
      {children}
    </div>
  );
}

/** Miniatura 16:9 da aula: cor da fase, número pequeno, título à esquerda. */
export function MiniaturaAula({
  numero,
  titulo,
  cor,
  imagem,
  etiqueta,
  className,
  children,
  semTitulo,
}: {
  numero: string;
  titulo: string;
  cor: string;
  imagem?: string | null;
  etiqueta?: string | null;
  className?: string;
  children?: React.ReactNode;
  /** em miniaturas muito pequenas só o número cabe */
  semTitulo?: boolean;
}) {
  if (imagem) {
    return (
      <div className={cn("relative aspect-video overflow-hidden rounded-xl bg-player", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imagem} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
        {children}
      </div>
    );
  }
  return (
    <div
      className={cn("relative aspect-video overflow-hidden rounded-xl", className)}
      style={{ containerType: "inline-size", background: cor }}
    >
      <div
        aria-hidden
        className="absolute -right-[8%] top-1/2 aspect-square w-[52%] -translate-y-1/2 rounded-full"
        style={{ background: "rgba(18,17,16,0.28)" }}
      />
      <span
        aria-hidden
        className="absolute right-[6%] top-1/2 -translate-y-1/2 font-titulo font-semibold leading-none num"
        style={{ color: OURO, fontSize: semTitulo ? "30cqw" : "22cqw", opacity: 0.95 }}
      >
        {numero}
      </span>
      {!semTitulo ? (
        <>
          <span className="absolute left-[5%] top-[7%] font-bold text-white/90 num" style={{ fontSize: "4.6cqw" }}>
            {numero}
          </span>
          <p
            className="absolute left-[5%] top-1/2 line-clamp-3 w-[52%] -translate-y-1/2 font-titulo font-semibold text-white"
            style={{ fontSize: "7.4cqw", lineHeight: 1.12 }}
          >
            {titulo}
          </p>
          {etiqueta ? (
            <span
              className="absolute bottom-[7%] left-[5%] rounded-full bg-black/45 font-bold text-white"
              style={{ fontSize: "4cqw", padding: "0.8cqw 2.6cqw" }}
            >
              {etiqueta}
            </span>
          ) : null}
        </>
      ) : null}
      {children}
    </div>
  );
}

/** Banner 16:9 do topo do módulo. */
export function BannerModulo({
  numero,
  titulo,
  cor,
  imagem,
  fase,
  className,
  children,
}: {
  numero: string;
  titulo: string;
  cor: string;
  imagem?: string | null;
  fase?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn("relative aspect-video max-h-[420px] w-full overflow-hidden bg-player md:rounded-card", className)}
      style={imagem ? undefined : { containerType: "inline-size", background: `linear-gradient(105deg, ${PLAYER} 0%, ${PLAYER} 30%, ${cor} 100%)` }}
    >
      {imagem ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imagem} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <span
            aria-hidden
            className="absolute -right-[2%] top-1/2 -translate-y-1/2 font-titulo font-semibold leading-none num"
            style={{ color: OURO, fontSize: "38cqw", opacity: 0.9 }}
          >
            {numero}
          </span>
          <div className="absolute inset-y-0 left-[6%] flex w-[60%] flex-col justify-center">
            {fase ? (
              <span className="font-bold uppercase tracking-[0.12em] text-white/75" style={{ fontSize: "max(11px, 2.4cqw)" }}>
                {fase}
              </span>
            ) : null}
            <h1 className="mt-[1.5cqw] line-clamp-3 font-titulo font-semibold text-white" style={{ fontSize: "max(22px, 6.4cqw)", lineHeight: 1.1 }}>
              {titulo}
            </h1>
          </div>
        </>
      )}
      {children}
    </div>
  );
}
