"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Play } from "lucide-react";
import { MiniaturaAula } from "@/components/capas";
import { Botao } from "@/components/ui/botao";
import { useToast } from "@/components/ui/toast";
import { useMarcos } from "@/components/aluna/marcos";
import { salvarVelocidade, type MarcoGanho } from "@/app/(aluna)/acoes";
import type { VideoInfo } from "@/lib/video";
import { cn } from "@/lib/utils";

const VELOCIDADES = [1, 1.25, 1.5, 2] as const;
const INTERVALO_SALVAR = 10_000;

type Proxima = { id: string; numero: string; titulo: string; cor: string; thumb: string | null; trava: string | null };

type Props = {
  aulaId: string;
  titulo: string;
  video: VideoInfo | null;
  /** segundo exato onde ela parou */
  inicio: number;
  duracao: number;
  legenda: string | null;
  velocidade: number;
  tocar: boolean;
  proxima: Proxima | null;
  voltar: string;
  somenteLeitura: boolean;
};

type YTPlayer = {
  getCurrentTime: () => number;
  getDuration: () => number;
  setPlaybackRate: (v: number) => void;
  destroy: () => void;
};
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

function carregarYouTube(): Promise<NonNullable<Window["YT"]>> {
  return new Promise((resolver) => {
    if (window.YT?.Player) return resolver(window.YT);
    const anterior = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      anterior?.();
      resolver(window.YT!);
    };
    if (!document.querySelector("script[data-yt-api]")) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.dataset.ytApi = "1";
      document.head.appendChild(s);
    }
  });
}

/**
 * Player 16:9 fixo no topo. Guarda o segundo exato a cada 10 s, conclui sozinho
 * em 90%, lembra a velocidade e mostra "Próxima aula em 5" no fim.
 */
export function Player({ aulaId, titulo, video, inicio, duracao, legenda, velocidade, tocar, proxima, voltar, somenteLeitura }: Props) {
  const router = useRouter();
  const avisar = useToast();
  const celebrar = useMarcos();

  const videoRef = React.useRef<HTMLVideoElement>(null);
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const ytDiv = React.useRef<HTMLDivElement>(null);
  const yt = React.useRef<YTPlayer | null>(null);

  const estado = React.useRef({ posicao: inicio, duracao, maior: 0, ultimoEnvio: 0, ultimaPosicao: -1, concluiu: false });
  const [vel, setVel] = React.useState<number>(VELOCIDADES.includes(velocidade as 1) ? velocidade : 1);
  const [contagem, setContagem] = React.useState<number | null>(null);
  const [fim, setFim] = React.useState(false);

  const enviar = React.useCallback(
    async (forcar = false) => {
      const e = estado.current;
      if (somenteLeitura) return;
      const agora = Date.now();
      if (!forcar && agora - e.ultimoEnvio < INTERVALO_SALVAR) return;
      if (Math.floor(e.posicao) === e.ultimaPosicao) return;
      e.ultimoEnvio = agora;
      e.ultimaPosicao = Math.floor(e.posicao);
      const percent = e.duracao > 0 ? Math.min(100, (e.maior / e.duracao) * 100) : 0;
      try {
        const r = await fetch("/api/progresso", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ aulaId, posicao: e.posicao, percent, duracao: e.duracao }),
          keepalive: true,
        });
        if (!r.ok) return;
        const dados = (await r.json()) as { concluiu: boolean; marcos: MarcoGanho[] };
        if (dados.concluiu && !e.concluiu) {
          e.concluiu = true;
          avisar("Aula concluída. Bora pra próxima?");
          celebrar(dados.marcos);
          router.refresh();
        }
      } catch {
        // sem internet: tenta de novo no próximo ciclo
        e.ultimaPosicao = -1;
      }
    },
    [aulaId, avisar, celebrar, router, somenteLeitura],
  );

  const aoTempo = React.useCallback(
    (posicao: number, dur?: number) => {
      const e = estado.current;
      if (dur && dur > 0 && Number.isFinite(dur)) e.duracao = dur;
      if (!Number.isFinite(posicao)) return;
      e.posicao = posicao;
      if (posicao > e.maior) e.maior = posicao;
      // chegou em 90%: avisa na hora, sem esperar os 10 s
      const passou = e.duracao > 0 && e.maior / e.duracao >= 0.9 && !e.concluiu;
      void enviar(passou);
    },
    [enviar],
  );

  const aoTerminar = React.useCallback(() => {
    const e = estado.current;
    if (e.duracao > 0) e.maior = e.duracao;
    void enviar(true);
    setFim(true);
    if (proxima && !proxima.trava) setContagem(5);
  }, [enviar, proxima]);

  // Salva ao sair da tela ou fechar a aba.
  React.useEffect(() => {
    const sair = () => void enviar(true);
    const visib = () => document.visibilityState === "hidden" && sair();
    window.addEventListener("pagehide", sair);
    document.addEventListener("visibilitychange", visib);
    return () => {
      window.removeEventListener("pagehide", sair);
      document.removeEventListener("visibilitychange", visib);
      sair();
    };
  }, [enviar]);

  // Contagem "Próxima aula em 5".
  React.useEffect(() => {
    if (contagem === null || !proxima) return;
    if (contagem <= 0) {
      router.push(`/aula/${proxima.id}?tocar=1`);
      return;
    }
    const t = setTimeout(() => setContagem((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [contagem, proxima, router]);

  const provedor = video?.provedor ?? null;
  const retomar = inicio > 3 && (duracao === 0 || inicio < duracao - 5) ? Math.floor(inicio) : 0;

  /* ------------------------------ arquivo (mp4) ----------------------------- */
  React.useEffect(() => {
    if (provedor !== "arquivo") return;
    const v = videoRef.current;
    if (!v) return;
    const pronto = () => {
      if (retomar && v.currentTime < 1) v.currentTime = retomar;
      v.playbackRate = vel;
      estado.current.duracao = v.duration || estado.current.duracao;
      if (tocar) v.play().catch(() => {});
    };
    if (v.readyState >= 1) pronto();
    else v.addEventListener("loadedmetadata", pronto, { once: true });
    return () => v.removeEventListener("loadedmetadata", pronto);
    // só na montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provedor]);

  /* --------------------------------- YouTube -------------------------------- */
  React.useEffect(() => {
    if (provedor !== "youtube" || !video?.id || !ytDiv.current) return;
    let vivo = true;
    let relogio: ReturnType<typeof setInterval> | undefined;
    const alvo = document.createElement("div");
    ytDiv.current.appendChild(alvo);
    carregarYouTube().then((YT) => {
      if (!vivo) return;
      yt.current = new YT.Player(alvo, {
        videoId: video.id,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: { start: retomar, autoplay: tocar ? 1 : 0, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onReady: (ev: { target: YTPlayer }) => {
            ev.target.setPlaybackRate(vel);
            relogio = setInterval(() => {
              const p = yt.current;
              if (p?.getCurrentTime) aoTempo(p.getCurrentTime(), p.getDuration());
            }, 1000);
          },
          onStateChange: (ev: { data: number }) => {
            if (ev.data === 0) aoTerminar();
            if (ev.data === 2) void enviar(true);
            if (ev.data === 1) {
              setFim(false);
              setContagem(null);
            }
          },
        },
      });
    });
    return () => {
      vivo = false;
      if (relogio) clearInterval(relogio);
      try {
        yt.current?.destroy();
      } catch {}
      yt.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provedor, video?.id]);

  /* ------------------------------ Vimeo e Panda ----------------------------- */
  React.useEffect(() => {
    if (provedor !== "vimeo" && provedor !== "panda") return;
    const mandar = (msg: unknown) => iframeRef.current?.contentWindow?.postMessage(provedor === "vimeo" ? JSON.stringify(msg) : msg, "*");
    const ouvir = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      let d: Record<string, unknown> | null = null;
      try {
        d = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
      } catch {
        return;
      }
      if (!d) return;
      if (provedor === "vimeo") {
        if (d.event === "ready") {
          for (const evento of ["timeupdate", "ended", "pause", "play"]) mandar({ method: "addEventListener", value: evento });
          mandar({ method: "setPlaybackRate", value: vel });
        }
        const dados = d.data as { seconds?: number; duration?: number } | undefined;
        if (d.event === "timeupdate" && dados) aoTempo(dados.seconds ?? 0, dados.duration);
        if (d.event === "ended") aoTerminar();
        if (d.event === "pause") void enviar(true);
        if (d.event === "play") {
          setFim(false);
          setContagem(null);
        }
      } else {
        const tipo = String(d.message ?? "");
        if (tipo === "panda_ready" && retomar) mandar({ type: "currentTime", parameter: retomar });
        if (tipo === "panda_allData") {
          const dur = (d.playerData as { duration?: number } | undefined)?.duration;
          if (dur) estado.current.duracao = dur;
        }
        if (tipo === "panda_timeupdate") aoTempo(Number(d.currentTime ?? 0), Number(d.duration ?? 0) || undefined);
        if (tipo === "panda_pause") void enviar(true);
        if (tipo === "panda_ended") aoTerminar();
      }
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provedor]);

  function trocarVelocidade(v: number) {
    setVel(v);
    if (videoRef.current) videoRef.current.playbackRate = v;
    yt.current?.setPlaybackRate?.(v);
    if (provedor === "vimeo") iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ method: "setPlaybackRate", value: v }), "*");
    if (provedor === "panda") iframeRef.current?.contentWindow?.postMessage({ type: "speed", parameter: v }, "*");
    void salvarVelocidade(v);
  }

  const srcIframe = React.useMemo(() => {
    if (!video) return "";
    if (provedor === "vimeo") {
      const sep = video.embed.includes("?") ? "&" : "?";
      return `${video.embed}${sep}api=1&playsinline=1${tocar ? "&autoplay=1" : ""}${retomar ? `#t=${retomar}s` : ""}`;
    }
    return video.embed;
  }, [video, provedor, tocar, retomar]);

  const temVelocidade = provedor === "arquivo" || provedor === "youtube" || provedor === "vimeo" || provedor === "panda";

  return (
    <div className="sticky top-0 z-20 md:static">
      <div className="relative aspect-video w-full overflow-hidden bg-player md:rounded-card">
        {!video ? (
          <div className="grid size-full place-items-center px-6 text-center text-apoio text-white/80">
            <span>
              <Play className="mx-auto mb-2 size-8 opacity-60" />
              O vídeo desta aula ainda não foi publicado. Veja o material logo abaixo.
            </span>
          </div>
        ) : provedor === "arquivo" ? (
          <video
            ref={videoRef}
            src={video.embed}
            controls
            playsInline
            preload="metadata"
            controlsList="nodownload"
            className="size-full bg-player"
            aria-label={titulo}
            onTimeUpdate={(e) => aoTempo(e.currentTarget.currentTime, e.currentTarget.duration)}
            onPause={() => void enviar(true)}
            onEnded={aoTerminar}
            onPlay={() => {
              setFim(false);
              setContagem(null);
            }}
            onRateChange={(e) => {
              const r = e.currentTarget.playbackRate;
              if (r !== vel && VELOCIDADES.includes(r as 1)) trocarVelocidade(r);
            }}
          >
            {legenda ? <track kind="captions" src={legenda} srcLang="pt-BR" label="Português" default /> : null}
          </video>
        ) : provedor === "youtube" ? (
          <div ref={ytDiv} className="size-full [&_iframe]:size-full" />
        ) : (
          <iframe
            ref={iframeRef}
            src={srcIframe}
            title={titulo}
            className="size-full border-0"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
          />
        )}

        <Link
          href={voltar}
          className="absolute left-2 top-2 grid size-11 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm md:hidden"
          aria-label="Voltar pro módulo"
        >
          <ArrowLeft className="size-5" />
        </Link>

        {/* fim do vídeo: próxima aula em 5 */}
        {fim && proxima ? (
          <div className="absolute inset-0 flex items-center justify-center gap-3 bg-player/90 p-4 text-white animate-surgir" role="status">
            <MiniaturaAula numero={proxima.numero} titulo={proxima.titulo} cor={proxima.cor} imagem={proxima.thumb} semTitulo className="hidden w-32 shrink-0 min-[400px]:block sm:w-48" />
            <div className="min-w-0">
              {proxima.trava ? (
                <>
                  <p className="flex items-center gap-1.5 text-apoio font-bold text-white/80">
                    <Lock className="size-4" /> Próxima aula trancada
                  </p>
                  <p className="mt-1 text-apoio">{proxima.trava}</p>
                </>
              ) : (
                <>
                  <p className="text-apoio font-bold text-white/80 num">{contagem !== null ? `Próxima aula em ${contagem}` : "Próxima aula"}</p>
                  <p className="mt-0.5 line-clamp-2 text-corpo font-bold">
                    {proxima.numero} · {proxima.titulo}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Botao variante="claro" tamanho="pequeno" onClick={() => router.push(`/aula/${proxima.id}?tocar=1`)}>
                      Ir agora
                    </Botao>
                    {contagem !== null ? (
                      <Botao tamanho="pequeno" className="bg-white/15 text-white hover:bg-white/25" onClick={() => setContagem(null)}>
                        Cancelar
                      </Botao>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* velocidade lembrada por aluna */}
      {video && temVelocidade ? (
        <div className="flex items-center gap-1 border-b border-linha bg-fundo px-4 py-1.5 md:border-0 md:px-0 md:pt-3" role="group" aria-label="Velocidade do vídeo">
          <span className="mr-1 text-legenda font-bold text-suave">Velocidade</span>
          {VELOCIDADES.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={vel === v}
              onClick={() => trocarVelocidade(v)}
              className={cn(
                "h-9 min-w-12 rounded-full px-2.5 text-apoio font-bold transition-colors duration-150 num",
                vel === v ? "bg-acao text-white" : "text-suave hover:bg-linha",
              )}
            >
              {String(v).replace(".", ",")}x
            </button>
          ))}
        </div>
      ) : video && !video.temEventos ? (
        <p className="border-b border-linha bg-fundo px-4 py-2 text-legenda text-suave md:border-0 md:px-0">
          Esse player não avisa o tempo assistido. Quando terminar, toca em Concluir.
        </p>
      ) : null}
    </div>
  );
}
