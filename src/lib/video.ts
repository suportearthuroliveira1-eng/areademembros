export type Provedor = "youtube" | "vimeo" | "panda" | "vturb" | "arquivo" | "outro";

export type VideoInfo = {
  provedor: Provedor;
  /** id no provedor, quando existe */
  id: string | null;
  /** URL pra usar no iframe (ou o próprio arquivo) */
  embed: string;
  /** o player avisa o tempo assistido? */
  temEventos: boolean;
};

export const NOME_PROVEDOR: Record<Provedor, string> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
  panda: "Panda Video",
  vturb: "Vturb",
  arquivo: "Arquivo de vídeo",
  outro: "Outro player",
};

export function lerVideo(url: string | null | undefined): VideoInfo | null {
  const u = (url ?? "").trim();
  if (!u) return null;

  // Código de incorporação colado inteiro: pega o src do iframe.
  const src = u.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1];
  if (src) return lerVideo(src);

  const yt = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) {
    return { provedor: "youtube", id: yt[1], embed: `https://www.youtube-nocookie.com/embed/${yt[1]}`, temEventos: true };
  }
  const vimeo = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  if (vimeo) {
    const h = vimeo[2] ? `?h=${vimeo[2]}` : "";
    return { provedor: "vimeo", id: vimeo[1], embed: `https://player.vimeo.com/video/${vimeo[1]}${h}`, temEventos: true };
  }
  if (/pandavideo\.com/.test(u)) {
    const id = u.match(/[?&]v=([\w-]+)/)?.[1] ?? null;
    return { provedor: "panda", id, embed: u, temEventos: true };
  }
  if (/vturb|converteai\.net/.test(u)) {
    return { provedor: "vturb", id: null, embed: u, temEventos: false };
  }
  if (/\.(mp4|webm|m4v|mov|ogg)(\?.*)?$/i.test(u) || u.startsWith("/api/arquivos/") || u.startsWith("/videos/")) {
    return { provedor: "arquivo", id: null, embed: u, temEventos: true };
  }
  if (/^https?:\/\//.test(u)) return { provedor: "outro", id: null, embed: u, temEventos: false };
  return null;
}

/** Tenta descobrir a duração sozinha (hoje só o Vimeo informa sem chave). */
export async function buscarDuracao(url: string): Promise<number | null> {
  const info = lerVideo(url);
  if (!info) return null;
  try {
    if (info.provedor === "vimeo") {
      const r = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${info.id}`)}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (r.ok) {
        const j = (await r.json()) as { duration?: number };
        return j.duration ?? null;
      }
    }
  } catch {}
  return null;
}
