"use client";

import { useState } from "react";
import { Bell, Image as IconeImagem, Mail, Pencil, Plus } from "lucide-react";
import { BotaoAcao, BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Botao } from "@/components/ui/botao";
import { Campo, Input, Select, Textarea } from "@/components/ui/campo";
import { EstadoVazio } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Folha } from "@/components/ui/folha";
import type { FiltroAviso } from "@/db/schema";
import { dataHora, paraInputData, plural } from "@/lib/utils";
import { apagarAviso, salvarAviso } from "@/app/admin/avisos/acoes";
import { CampoImagem } from "./campos";

export type AvisoA = {
  id: string;
  channels: string[];
  title: string;
  body: string;
  imageUrl: string | null;
  linkUrl: string | null;
  filter: FiltroAviso;
  publishAt: string;
  endsAt: string | null;
  emailSentAt: string | null;
  situacao: "no_ar" | "agendado" | "encerrado";
  pessoas: number;
  publico: string;
};

const ICONE_CANAL = { banner: IconeImagem, sino: Bell, email: Mail } as const;
const NOME_CANAL = { banner: "Banner da home", sino: "Sino", email: "E-mail" } as const;

type Listas = { modulos: { id: string; rotulo: string }[]; etiquetas: string[] };

export function ListaAvisos({ avisos, listas }: { avisos: AvisoA[]; listas: Listas }) {
  const [form, setForm] = useState<AvisoA | "novo" | null>(null);
  return (
    <div className="space-y-5">
      <Botao tamanho="medio" largura="celular" onClick={() => setForm("novo")}>
        <Plus className="size-5" /> Novo aviso
      </Botao>
      {avisos.length === 0 ? <EstadoVazio icone={<Bell className="size-6" />} titulo="Nenhum aviso ainda" texto="Use avisos pra lançamento, aula ao vivo ou bônus novo. Dá pra mandar pra todas ou só pra um grupo." /> : null}
      <ul className="space-y-3">
        {avisos.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => setForm(a)} className="flex w-full items-start gap-3 rounded-card border border-linha bg-superficie p-4 text-left hover:border-acao">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <Chip tom={a.situacao === "no_ar" ? "andamento" : a.situacao === "agendado" ? "concluida" : "trancada"}>
                    {a.situacao === "no_ar" ? "No ar" : a.situacao === "agendado" ? "Agendado" : "Encerrado"}
                  </Chip>
                  {a.channels.map((c) => {
                    const Icone = ICONE_CANAL[c as keyof typeof ICONE_CANAL] ?? Bell;
                    return (
                      <span key={c} className="inline-flex items-center gap-1 text-legenda font-bold text-suave">
                        <Icone className="size-3.5" />
                        {NOME_CANAL[c as keyof typeof NOME_CANAL] ?? c}
                      </span>
                    );
                  })}
                </span>
                <span className="mt-1.5 block text-corpo font-bold">{a.title}</span>
                {a.body ? <span className="line-clamp-2 block text-apoio text-suave">{a.body}</span> : null}
                <span className="mt-1.5 block text-legenda text-suave">
                  {a.situacao === "agendado" ? "Sai em" : "Desde"} {dataHora(a.publishAt)}
                  {a.endsAt ? ` · até ${dataHora(a.endsAt)}` : ""} · {a.publico} ({plural(a.pessoas, "aluna", "alunas")})
                  {a.channels.includes("email") ? (a.emailSentAt ? ` · e-mail enviado em ${dataHora(a.emailSentAt)}` : " · e-mail ainda não enviado") : ""}
                </span>
              </span>
              <Pencil className="mt-1 size-4 shrink-0 text-suave" />
            </button>
          </li>
        ))}
      </ul>
      <Folha aberta={!!form} aoMudar={(a) => !a && setForm(null)} titulo={form === "novo" ? "Novo aviso" : "Editar aviso"} lado="direita">
        {form ? <FormAviso key={form === "novo" ? "novo" : form.id} aviso={form === "novo" ? null : form} listas={listas} fechar={() => setForm(null)} /> : null}
      </Folha>
    </div>
  );
}

function FormAviso({ aviso, listas, fechar }: { aviso: AvisoA | null; listas: Listas; fechar: () => void }) {
  const temFiltro = !!aviso && Object.values(aviso.filter).some(Boolean);
  const [publico, setPublico] = useState(temFiltro ? "filtro" : "todas");
  const [quando, setQuando] = useState(aviso?.situacao === "agendado" ? "agendado" : "agora");
  const jaMandou = !!aviso?.emailSentAt;
  return (
    <div className="pb-2">
      <FormAcao acao={salvarAviso} aoConcluir={fechar} className="space-y-4">
        {aviso ? <input type="hidden" name="id" value={aviso.id} /> : null}
        <fieldset>
          <legend className="mb-1.5 text-apoio font-bold">Onde aparece</legend>
          <div className="rounded-botao border border-linha px-4 py-1">
            {(["banner", "sino", "email"] as const).map((c) => (
              <label key={c} className="flex min-h-12 cursor-pointer items-center gap-3">
                <input type="checkbox" name="canais" value={c} defaultChecked={aviso ? aviso.channels.includes(c) : c !== "email"} className="size-5 accent-acao" />
                <span className="text-corpo">{NOME_CANAL[c]}</span>
              </label>
            ))}
          </div>
          {jaMandou ? <p className="mt-1.5 text-apoio text-suave">O e-mail deste aviso já foi enviado e não sai de novo.</p> : null}
        </fieldset>
        <Campo rotulo="Título" htmlFor="av-titulo">
          <Input id="av-titulo" name="titulo" defaultValue={aviso?.title} placeholder="Ex.: Aula ao vivo nesta quinta, 20h" required />
        </Campo>
        <Campo rotulo="Texto" htmlFor="av-texto">
          <Textarea id="av-texto" name="texto" defaultValue={aviso?.body} rows={3} />
        </Campo>
        <Campo rotulo="Link (opcional)" htmlFor="av-link" ajuda="Pra onde vai quem tocar no aviso.">
          <Input id="av-link" name="link" defaultValue={aviso?.linkUrl ?? ""} placeholder="https://..." autoCapitalize="none" spellCheck={false} />
        </Campo>
        <CampoImagem nome="imagem" rotulo="Imagem do banner (opcional)" ajuda="Proporção 5:2, 1600 × 640 px." atual={aviso?.imageUrl ?? null} proporcao="5/2" />

        <Campo rotulo="Pra quem" htmlFor="av-publico">
          <Select id="av-publico" name="publico" value={publico} onChange={(e) => setPublico(e.target.value)}>
            <option value="todas">Todas as alunas</option>
            <option value="filtro">Só um grupo (filtro)</option>
          </Select>
        </Campo>
        {publico === "filtro" ? (
          <div className="space-y-3 rounded-botao border border-linha p-4">
            <Campo rotulo="Trilha" htmlFor="av-trilha">
              <Select id="av-trilha" name="trilha" defaultValue={aviso?.filter.trilha ?? ""}>
                <option value="">Qualquer trilha</option>
                <option value="pago">Trilha Pago</option>
                <option value="organico">Trilha Orgânico</option>
              </Select>
            </Campo>
            <Campo rotulo="Módulo" htmlFor="av-modulo" ajuda="Quem já começou esse módulo.">
              <Select id="av-modulo" name="modulo" defaultValue={aviso?.filter.moduloId ?? ""}>
                <option value="">Qualquer módulo</option>
                {listas.modulos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.rotulo}
                  </option>
                ))}
              </Select>
            </Campo>
            <Campo rotulo="Etiqueta" htmlFor="av-etiqueta">
              <Input id="av-etiqueta" name="etiqueta" list="av-etiquetas" defaultValue={aviso?.filter.etiqueta ?? ""} placeholder="Ex.: turma-1" autoCapitalize="none" />
              <datalist id="av-etiquetas">
                {listas.etiquetas.map((e) => (
                  <option key={e} value={e} />
                ))}
              </datalist>
            </Campo>
          </div>
        ) : null}

        <Campo rotulo="Quando publica" htmlFor="av-quando">
          <Select id="av-quando" name="quando" value={quando} onChange={(e) => setQuando(e.target.value)}>
            <option value="agora">{aviso && aviso.situacao !== "agendado" ? "Manter como está" : "Agora"}</option>
            <option value="agendado">Agendar</option>
          </Select>
        </Campo>
        {quando === "agendado" ? (
          <Campo rotulo="Publicar em" htmlFor="av-em" ajuda="Horário de Brasília.">
            <Input id="av-em" name="publicar_em" type="datetime-local" defaultValue={aviso?.situacao === "agendado" ? paraInputData(aviso.publishAt) : ""} />
          </Campo>
        ) : null}
        <Campo rotulo="Fica no ar até (opcional)" htmlFor="av-ate" ajuda="Em branco, fica até você apagar.">
          <Input id="av-ate" name="ate" type="datetime-local" defaultValue={paraInputData(aviso?.endsAt)} />
        </Campo>

        <BotaoEnviar largura="total">{aviso ? "Salvar aviso" : "Publicar aviso"}</BotaoEnviar>
      </FormAcao>
      {aviso ? (
        <BotaoAcao variante="texto" tamanho="medio" className="mt-2 w-full text-alerta" confirmar={`Apagar o aviso "${aviso.title}"?`} acao={() => apagarAviso(aviso.id)} aoConcluir={fechar}>
          Apagar aviso
        </BotaoAcao>
      ) : null}
    </div>
  );
}
