"use client";

import { useState } from "react";
import { CircleAlert, CircleCheck, Upload } from "lucide-react";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Secao } from "@/components/admin/base";
import { MiniaturaAula } from "@/components/capas";
import { Campo, Chave, Input, Select } from "@/components/ui/campo";
import { ROTULO_TIPO_AULA } from "@/components/ui/chip";
import type { RegraDesbloqueio, StatusConteudo, TipoAula } from "@/db/schema";
import type { OpcoesRegra } from "@/lib/admin/conteudo";
import { lerVideo, NOME_PROVEDOR } from "@/lib/video";
import { salvarAula } from "@/app/admin/conteudo/acoes";
import { CampoImagem, CampoRegra, CampoStatus, EditorRico } from "./campos";

export type AulaForm = {
  id: string;
  title: string;
  number: string;
  moduleId: string;
  kind: TipoAula;
  videoUrl: string | null;
  duracao: string;
  thumbUrl: string | null;
  captionsUrl: string | null;
  description: string;
  commentsEnabled: boolean;
  unlockRule: RegraDesbloqueio;
  status: StatusConteudo;
  publishAt: string | null;
};

function emMinutos(seg: number) {
  const s = Math.round(seg);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function FormAula({
  aula,
  modulos,
  opcoes,
  moduloInicial,
}: {
  aula: AulaForm | null;
  modulos: { id: string; rotulo: string; cor: string }[];
  opcoes: OpcoesRegra;
  moduloInicial?: string;
}) {
  const [titulo, setTitulo] = useState(aula?.title ?? "");
  const [numero, setNumero] = useState(aula?.number ?? "");
  const [moduloId, setModuloId] = useState(aula?.moduleId ?? moduloInicial ?? modulos[0]?.id ?? "");
  const [tipo, setTipo] = useState<TipoAula>(aula?.kind ?? "aula");
  const [video, setVideo] = useState(aula?.videoUrl ?? "");
  const [duracao, setDuracao] = useState(aula?.duracao ?? "");
  const [removerLegenda, setRemoverLegenda] = useState(false);
  const info = lerVideo(video);
  const cor = modulos.find((m) => m.id === moduloId)?.cor ?? "#0F5C4A";

  return (
    <FormAcao acao={salvarAula} className="space-y-5">
      {aula ? <input type="hidden" name="id" value={aula.id} /> : null}

      <Secao titulo="O básico">
        <div className="grid gap-4 md:grid-cols-[1fr_140px]">
          <Campo rotulo="Título" htmlFor="titulo" ajuda="Curto: 3 a 5 palavras ficam bem na miniatura.">
            <Input id="titulo" name="titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Montando sua página" required />
          </Campo>
          <Campo rotulo="Número" htmlFor="numero" ajuda="Ex.: 3.4">
            <Input id="numero" name="numero" value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={8} />
          </Campo>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Campo rotulo="Módulo" htmlFor="modulo">
            <Select id="modulo" name="modulo" value={moduloId} onChange={(e) => setModuloId(e.target.value)} required>
              {modulos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.rotulo}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo rotulo="Tipo" htmlFor="tipo">
            <Select id="tipo" name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoAula)}>
              {(Object.keys(ROTULO_TIPO_AULA) as TipoAula[]).map((t) => (
                <option key={t} value={t}>
                  {ROTULO_TIPO_AULA[t]}
                </option>
              ))}
            </Select>
          </Campo>
        </div>
      </Secao>

      <Secao titulo="Vídeo">
        <Campo rotulo="Link do vídeo" htmlFor="video" ajuda="YouTube, Vimeo, Panda, Vturb ou o link de um arquivo .mp4. Pode colar o código de incorporação inteiro.">
          <Input id="video" name="video" value={video} onChange={(e) => setVideo(e.target.value)} placeholder="https://..." inputMode="url" autoCapitalize="none" spellCheck={false} />
        </Campo>
        {video.trim() ? (
          info ? (
            <p className={`mt-2 flex items-start gap-2 rounded-botao px-3 py-2 text-apoio font-medium ${info.temEventos ? "bg-acao-clara text-acao-escura" : "bg-alerta-clara text-alerta"}`}>
              {info.temEventos ? <CircleCheck className="mt-0.5 size-4 shrink-0" /> : <CircleAlert className="mt-0.5 size-4 shrink-0" />}
              <span>
                Player detectado: <strong>{NOME_PROVEDOR[info.provedor]}</strong>.{" "}
                {info.temEventos
                  ? "Ele avisa o tempo assistido, então a aula conclui sozinha em 90%."
                  : "Esse player não avisa o tempo assistido. A aluna conclui a aula pelo botão."}
              </span>
            </p>
          ) : (
            <p className="mt-2 flex items-start gap-2 rounded-botao bg-alerta-clara px-3 py-2 text-apoio font-medium text-alerta">
              <CircleAlert className="mt-0.5 size-4 shrink-0" /> Não reconheci esse link. Confere se ele começa com https://
            </p>
          )
        ) : null}
        {/* arquivo de vídeo: o navegador lê a duração sozinho */}
        {info?.provedor === "arquivo" ? (
          <video
            key={info.embed}
            src={info.embed}
            preload="metadata"
            muted
            className="hidden"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setDuracao(emMinutos(d));
            }}
          />
        ) : null}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Campo rotulo="Duração" htmlFor="duracao" ajuda="Minutos:segundos. Em branco, a área tenta descobrir sozinha (e completa na primeira vez que alguém assistir).">
            <Input id="duracao" name="duracao" value={duracao} onChange={(e) => setDuracao(e.target.value)} placeholder="8:30" inputMode="numeric" className="num" />
          </Campo>
          <div>
            <p className="mb-1.5 text-apoio font-bold">Legenda (.vtt)</p>
            {aula?.captionsUrl && !removerLegenda ? (
              <p className="mb-2 flex flex-wrap items-center gap-x-3 text-apoio">
                <a href={aula.captionsUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-acao underline">
                  Legenda atual
                </a>
                <button type="button" className="h-10 font-bold text-alerta" onClick={() => setRemoverLegenda(true)}>
                  Tirar
                </button>
              </p>
            ) : null}
            {removerLegenda ? <input type="hidden" name="remover_legenda" value="1" /> : null}
            <label className="flex h-12 cursor-pointer items-center gap-2 rounded-botao border border-linha-forte bg-superficie px-4 text-apoio font-bold hover:bg-fundo focus-within:outline-3 focus-within:outline-acao">
              <Upload className="size-4 shrink-0" />
              <input type="file" name="legenda" accept=".vtt,text/vtt" className="w-full min-w-0 text-apoio font-normal file:hidden" aria-label="Arquivo de legenda .vtt" />
            </label>
            <p className="mt-1.5 text-apoio text-suave">Aparece no player quando o vídeo é um arquivo.</p>
          </div>
        </div>
      </Secao>

      <Secao titulo="Miniatura e descrição">
        <CampoImagem nome="miniatura" rotulo="Miniatura (16:9)" ajuda="1280 × 720 px. Sem imagem, a miniatura é gerada na cor da fase." atual={aula?.thumbUrl ?? null} proporcao="16/9">
          <MiniaturaAula numero={numero || "0.0"} titulo={titulo || "Título da aula"} cor={cor} etiqueta={tipo === "pratica" ? "Prática" : tipo === "tarefa" ? "Tarefa" : null} />
        </CampoImagem>
        <div className="mt-5">
          <EditorRico nome="descricao" rotulo="Descrição (aba Sobre)" inicial={aula?.description ?? ""} />
        </div>
      </Secao>

      <Secao titulo="Regras e publicação">
        <div className="grid gap-6 md:grid-cols-2">
          <CampoRegra regra={aula?.unlockRule ?? { tipo: "livre" }} opcoes={{ ...opcoes, aulas: opcoes.aulas.filter((a) => a.id !== aula?.id) }} oQue="aula" />
          <div className="space-y-4">
            <CampoStatus status={aula?.status ?? "rascunho"} publishAt={aula?.publishAt ?? null} />
            <div className="rounded-botao border border-linha px-4 py-1">
              <Chave name="comentarios" rotulo="Comentários nesta aula" ajuda="Desligado por padrão. Ligado, cada comentário passa pela moderação." defaultChecked={aula?.commentsEnabled} />
            </div>
          </div>
        </div>
      </Secao>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-linha bg-fundo/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <BotaoEnviar largura="celular">{aula ? "Salvar aula" : "Criar aula"}</BotaoEnviar>
      </div>
    </FormAcao>
  );
}
