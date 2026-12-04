"use client";

import { useState } from "react";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Secao } from "@/components/admin/base";
import { BannerModulo, CapaModulo } from "@/components/capas";
import { Campo, Input, Select, Textarea } from "@/components/ui/campo";
import type { RegraDesbloqueio, StatusConteudo, TrilhaModulo } from "@/db/schema";
import type { OpcoesRegra } from "@/lib/admin/conteudo";
import { salvarModulo } from "@/app/admin/conteudo/acoes";
import { CampoImagem, CampoRegra, CampoStatus } from "./campos";

export type ModuloForm = {
  id: string;
  title: string;
  number: string;
  description: string;
  phaseId: string;
  track: TrilhaModulo;
  stage: number | null;
  coverUrl: string | null;
  bannerUrl: string | null;
  unlockRule: RegraDesbloqueio;
  status: StatusConteudo;
  publishAt: string | null;
};

export function FormModulo({
  modulo,
  fases,
  produtos,
  marcados,
  opcoes,
  etapas,
  faseInicial,
}: {
  modulo: ModuloForm | null;
  fases: { id: string; name: string; color: string }[];
  produtos: { id: string; name: string }[];
  marcados: string[];
  opcoes: OpcoesRegra;
  etapas: readonly string[];
  faseInicial?: string;
}) {
  const [titulo, setTitulo] = useState(modulo?.title ?? "");
  const [numero, setNumero] = useState(modulo?.number ?? "");
  const [faseId, setFaseId] = useState(modulo?.phaseId ?? faseInicial ?? fases[0]?.id ?? "");
  const fase = fases.find((f) => f.id === faseId);
  const cor = fase?.color ?? "#0F5C4A";

  return (
    <FormAcao acao={salvarModulo} className="space-y-5">
      {modulo ? <input type="hidden" name="id" value={modulo.id} /> : null}

      <Secao titulo="O básico">
        <div className="grid gap-4 md:grid-cols-[1fr_140px]">
          <Campo rotulo="Título" htmlFor="titulo" ajuda="Até 2 linhas de 22 caracteres ficam bem na capa.">
            <Input id="titulo" name="titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Seu funil no ar" required />
          </Campo>
          <Campo rotulo="Número" htmlFor="numero" ajuda="Ex.: 4, P2, B1">
            <Input id="numero" name="numero" value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={4} />
          </Campo>
        </div>
        <Campo rotulo="Descrição curta" htmlFor="descricao" className="mt-4">
          <Textarea id="descricao" name="descricao" defaultValue={modulo?.description} rows={2} className="min-h-20" placeholder="Uma frase sobre o que ela conquista neste módulo." />
        </Campo>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Campo rotulo="Fase" htmlFor="fase" ajuda="Define a cor da capa.">
            <Select id="fase" name="fase" value={faseId} onChange={(e) => setFaseId(e.target.value)} required>
              {fases.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo rotulo="Trilha" htmlFor="trilha" ajuda="Núcleo conta pra todas.">
            <Select id="trilha" name="trilha" defaultValue={modulo?.track ?? "nucleo"}>
              <option value="nucleo">Núcleo</option>
              <option value="pago">Trilha Pago</option>
              <option value="organico">Trilha Orgânico</option>
              <option value="bonus">Bônus (não conta na jornada)</option>
            </Select>
          </Campo>
          <Campo rotulo="Etapa do mapa" htmlFor="etapa" ajuda="Onde a aluna aparece no mapa.">
            <Select id="etapa" name="etapa" defaultValue={modulo?.stage ?? ""}>
              <option value="">Nenhuma</option>
              {etapas.map((e, i) => (
                <option key={e} value={i}>
                  {i + 1}. {e}
                </option>
              ))}
            </Select>
          </Campo>
        </div>
      </Secao>

      <Secao titulo="Capas" descricao="Sem imagem, a capa é gerada sozinha na cor da fase.">
        <div className="grid gap-6 md:grid-cols-2">
          <CampoImagem nome="capa" rotulo="Capa vertical (2:3)" ajuda="1000 × 1500 px, WebP ou JPG até 300 KB." atual={modulo?.coverUrl ?? null} proporcao="2/3">
            <CapaModulo numero={numero || "0"} titulo={titulo || "Título do módulo"} cor={cor} />
          </CampoImagem>
          <CampoImagem nome="banner" rotulo="Banner (16:9)" ajuda="1600 × 900 px. Aparece no topo do módulo." atual={modulo?.bannerUrl ?? null} proporcao="16/9">
            <BannerModulo numero={numero || "0"} titulo={titulo || "Título do módulo"} cor={cor} fase={fase?.name} className="rounded-xl md:rounded-xl" />
          </CampoImagem>
        </div>
      </Secao>

      <Secao titulo="Acesso e desbloqueio">
        <div className="grid gap-6 md:grid-cols-2">
          <CampoRegra regra={modulo?.unlockRule ?? { tipo: "livre" }} opcoes={{ ...opcoes, modulos: opcoes.modulos.filter((m) => m.id !== modulo?.id) }} oQue="módulo" />
          <fieldset>
            <legend className="mb-1.5 text-apoio font-bold">Quais produtos dão acesso</legend>
            {produtos.length === 0 ? <p className="text-apoio text-suave">Nenhum produto cadastrado ainda. Cadastre em Produtos e acessos.</p> : null}
            {produtos.map((p) => (
              <label key={p.id} className="flex min-h-12 cursor-pointer items-center gap-3">
                <input type="checkbox" name="produtos" value={p.id} defaultChecked={marcados.includes(p.id)} className="size-5 accent-acao" />
                <span className="text-corpo">{p.name}</span>
              </label>
            ))}
            <p className="mt-1 text-apoio text-suave">Sem nenhum marcado, qualquer aluna com acesso ativo vê o módulo.</p>
          </fieldset>
        </div>
      </Secao>

      <Secao titulo="Publicação">
        <div className="max-w-sm">
          <CampoStatus status={modulo?.status ?? "rascunho"} publishAt={modulo?.publishAt ?? null} />
        </div>
      </Secao>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-linha bg-fundo/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <BotaoEnviar largura="celular">{modulo ? "Salvar módulo" : "Criar módulo"}</BotaoEnviar>
      </div>
    </FormAcao>
  );
}
