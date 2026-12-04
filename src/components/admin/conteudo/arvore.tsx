"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Copy, Eye, EyeOff, GripVertical, MoreHorizontal, Pencil, Plus, Send, CalendarClock, Trash2 } from "lucide-react";
import { BotaoAcao, BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Botao } from "@/components/ui/botao";
import { Campo, Input } from "@/components/ui/campo";
import { EstadoVazio } from "@/components/ui/card";
import { Chip, ROTULO_TIPO_AULA } from "@/components/ui/chip";
import { Folha } from "@/components/ui/folha";
import { useToast } from "@/components/ui/toast";
import type { StatusConteudo, TipoAula } from "@/db/schema";
import { cn, dataCurta, plural } from "@/lib/utils";
import { duplicarAula, duplicarModulo, excluirAula, excluirFase, excluirModulo, mudarStatus, reordenar, salvarFase } from "@/app/admin/conteudo/acoes";

export type AulaA = { id: string; number: string; title: string; status: StatusConteudo; publishAt: string | null; kind: TipoAula };
export type ModuloA = { id: string; number: string; title: string; status: StatusConteudo; publishAt: string | null; trilha: string; aulas: AulaA[] };
export type FaseA = { id: string; name: string; color: string; modulos: ModuloA[] };

const CORES = ["#0F5C4A", "#5B3A5E", "#1D4E5F", "#9C4A2B", "#8A6A2E", "#2B2A28", "#6B2234"];
const abertosGuardados = new Set<string>();

function ChipStatus({ status, publishAt }: { status: StatusConteudo; publishAt: string | null }) {
  if (status === "publicado") return <Chip tom="andamento">Publicado</Chip>;
  if (status === "agendado") return <Chip tom="concluida">Agendado pra {dataCurta(publishAt)}</Chip>;
  return <Chip tom="trancada">Rascunho</Chip>;
}

type Arrasto = { tipo: "modulo" | "aula"; id: string } | null;
type Item = { tipo: "modulo"; item: ModuloA } | { tipo: "aula"; item: AulaA };

function mover<T>(lista: T[], de: number, para: number) {
  const copia = [...lista];
  const [x] = copia.splice(de, 1);
  copia.splice(para, 0, x);
  return copia;
}

export function Arvore({ inicial }: { inicial: FaseA[] }) {
  const avisar = useToast();
  const [origem, setOrigem] = useState(inicial);
  const [fases, setFases] = useState(inicial);
  if (origem !== inicial) {
    setOrigem(inicial);
    setFases(inicial);
  }
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set(abertosGuardados));
  const [arrasto, setArrasto] = useState<Arrasto>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  const [acoes, setAcoes] = useState<Item | null>(null);
  const [faseForm, setFaseForm] = useState<FaseA | "nova" | null>(null);
  const [, iniciar] = useTransition();

  function alternar(id: string) {
    setAbertos((a) => {
      const n = new Set(a);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      abertosGuardados.clear();
      n.forEach((x) => abertosGuardados.add(x));
      return n;
    });
  }

  function gravar(tipo: "fase" | "modulo" | "aula", paiId: string | null, ids: string[]) {
    iniciar(async () => {
      const r = await reordenar(tipo, paiId, ids);
      if (r?.erro) avisar(r.erro, "erro");
    });
  }

  /* ---------------------------- subir e descer ---------------------------- */
  function passoFase(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= fases.length) return;
    const nova = mover(fases, i, j);
    setFases(nova);
    gravar("fase", null, nova.map((f) => f.id));
  }
  function passoModulo(faseId: string, i: number, d: -1 | 1) {
    const fase = fases.find((f) => f.id === faseId)!;
    const j = i + d;
    if (j < 0 || j >= fase.modulos.length) return;
    const mods = mover(fase.modulos, i, j);
    setFases(fases.map((f) => (f.id === faseId ? { ...f, modulos: mods } : f)));
    gravar("modulo", faseId, mods.map((m) => m.id));
  }
  function passoAula(moduloId: string, i: number, d: -1 | 1) {
    const mod = fases.flatMap((f) => f.modulos).find((m) => m.id === moduloId)!;
    const j = i + d;
    if (j < 0 || j >= mod.aulas.length) return;
    const aulas = mover(mod.aulas, i, j);
    setFases(fases.map((f) => ({ ...f, modulos: f.modulos.map((m) => (m.id === moduloId ? { ...m, aulas } : m)) })));
    gravar("aula", moduloId, aulas.map((a) => a.id));
  }

  /* --------------------------- arrastar e soltar -------------------------- */
  function soltarModulo(faseId: string, antesDe: string | null) {
    if (!arrasto || arrasto.tipo !== "modulo" || arrasto.id === antesDe) return;
    const mod = fases.flatMap((f) => f.modulos).find((m) => m.id === arrasto.id);
    if (!mod) return;
    const nova = fases.map((f) => {
      let mods = f.modulos.filter((m) => m.id !== mod.id);
      if (f.id === faseId) {
        const i = antesDe ? mods.findIndex((m) => m.id === antesDe) : -1;
        mods = i >= 0 ? [...mods.slice(0, i), mod, ...mods.slice(i)] : [...mods, mod];
      }
      return { ...f, modulos: mods };
    });
    setFases(nova);
    gravar("modulo", faseId, nova.find((f) => f.id === faseId)!.modulos.map((m) => m.id));
  }
  function soltarAula(moduloId: string, antesDe: string | null) {
    if (!arrasto || arrasto.tipo !== "aula" || arrasto.id === antesDe) return;
    const aula = fases.flatMap((f) => f.modulos).flatMap((m) => m.aulas).find((a) => a.id === arrasto.id);
    if (!aula) return;
    let destino: string[] = [];
    const nova = fases.map((f) => ({
      ...f,
      modulos: f.modulos.map((m) => {
        let aulas = m.aulas.filter((a) => a.id !== aula.id);
        if (m.id === moduloId) {
          const i = antesDe ? aulas.findIndex((a) => a.id === antesDe) : -1;
          aulas = i >= 0 ? [...aulas.slice(0, i), aula, ...aulas.slice(i)] : [...aulas, aula];
          destino = aulas.map((a) => a.id);
        }
        return { ...m, aulas };
      }),
    }));
    setFases(nova);
    gravar("aula", moduloId, destino);
  }
  const fimArrasto = () => {
    setArrasto(null);
    setAlvo(null);
  };

  const setas = (i: number, total: number, sobe: () => void, desce: () => void, nome: string) => (
    <span className="flex shrink-0">
      <button type="button" className="grid h-12 w-9 place-items-center rounded-lg text-suave hover:bg-fundo disabled:opacity-30" disabled={i === 0} onClick={sobe} aria-label={`Subir ${nome}`}>
        <ChevronUp className="size-5" />
      </button>
      <button type="button" className="grid h-12 w-9 place-items-center rounded-lg text-suave hover:bg-fundo disabled:opacity-30" disabled={i === total - 1} onClick={desce} aria-label={`Descer ${nome}`}>
        <ChevronDown className="size-5" />
      </button>
    </span>
  );

  return (
    <div className="space-y-5">
      {fases.length === 0 ? (
        <EstadoVazio titulo="Nenhuma fase ainda" texto="Comece criando a primeira fase. A cor dela vira a cor das capas dos módulos.">
          <Botao tamanho="medio" onClick={() => setFaseForm("nova")}>
            <Plus className="size-5" /> Criar fase
          </Botao>
        </EstadoVazio>
      ) : null}

      {fases.map((fase, iFase) => (
        <section
          key={fase.id}
          className={cn("rounded-card border bg-superficie", alvo === `fase:${fase.id}` ? "border-acao" : "border-linha")}
          onDragOver={(e) => {
            if (arrasto?.tipo === "modulo") {
              e.preventDefault();
              setAlvo(`fase:${fase.id}`);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            soltarModulo(fase.id, null);
            fimArrasto();
          }}
        >
          <header className="flex items-center gap-2 border-b border-linha py-1 pl-4 pr-1">
            <span className="size-3.5 shrink-0 rounded-full" style={{ background: fase.color }} aria-hidden />
            <h2 className="min-w-0 flex-1 truncate text-corpo font-bold font-sans tracking-normal">{fase.name}</h2>
            <span className="hidden text-legenda text-suave sm:block">{plural(fase.modulos.length, "módulo", "módulos")}</span>
            {setas(iFase, fases.length, () => passoFase(iFase, -1), () => passoFase(iFase, 1), `fase ${fase.name}`)}
            <button type="button" className="grid size-12 shrink-0 place-items-center rounded-lg text-suave hover:bg-fundo" onClick={() => setFaseForm(fase)} aria-label={`Editar fase ${fase.name}`}>
              <Pencil className="size-4" />
            </button>
          </header>

          <ul>
            {fase.modulos.map((mod, iMod) => {
              const aberto = abertos.has(mod.id);
              return (
                <li key={mod.id} className="border-b border-linha last:border-b-0">
                  <div
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", mod.id);
                      setArrasto({ tipo: "modulo", id: mod.id });
                    }}
                    onDragEnd={fimArrasto}
                    onDragOver={(e) => {
                      if (arrasto) {
                        e.preventDefault();
                        e.stopPropagation();
                        setAlvo(mod.id);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (arrasto?.tipo === "modulo") soltarModulo(fase.id, mod.id);
                      else if (arrasto?.tipo === "aula") {
                        soltarAula(mod.id, null);
                        if (!aberto) alternar(mod.id);
                      }
                      fimArrasto();
                    }}
                    className={cn(
                      "flex items-center gap-1 py-1 pl-1 pr-1 transition-colors duration-150",
                      alvo === mod.id && "bg-acao-clara",
                      arrasto?.id === mod.id && "opacity-40",
                    )}
                  >
                    <GripVertical className="hidden size-4 shrink-0 cursor-grab text-linha-forte md:block" aria-hidden />
                    <button
                      type="button"
                      className="grid h-12 w-9 shrink-0 place-items-center rounded-lg text-suave hover:bg-fundo"
                      onClick={() => alternar(mod.id)}
                      aria-expanded={aberto}
                      aria-label={`${aberto ? "Fechar" : "Abrir"} aulas de ${mod.title}`}
                    >
                      <ChevronRight className={cn("size-5 transition-transform duration-150", aberto && "rotate-90")} />
                    </button>
                    <Link href={`/admin/conteudo/modulo/${mod.id}`} className="min-w-0 flex-1 py-2">
                      <span className="block truncate text-corpo font-bold">
                        {mod.number ? <span className="mr-2 text-suave num">{mod.number}</span> : null}
                        {mod.title}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2">
                        <ChipStatus status={mod.status} publishAt={mod.publishAt} />
                        <span className="text-legenda text-suave">{plural(mod.aulas.length, "aula", "aulas")}</span>
                      </span>
                    </Link>
                    {setas(iMod, fase.modulos.length, () => passoModulo(fase.id, iMod, -1), () => passoModulo(fase.id, iMod, 1), `módulo ${mod.title}`)}
                    <button type="button" className="grid size-12 shrink-0 place-items-center rounded-lg text-suave hover:bg-fundo" onClick={() => setAcoes({ tipo: "modulo", item: mod })} aria-label={`Ações do módulo ${mod.title}`}>
                      <MoreHorizontal className="size-5" />
                    </button>
                  </div>

                  {aberto ? (
                    <ul className="ml-4 border-l-2 border-linha pb-2 md:ml-9">
                      {mod.aulas.map((aula, iAula) => (
                        <li
                          key={aula.id}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", aula.id);
                            setArrasto({ tipo: "aula", id: aula.id });
                          }}
                          onDragEnd={fimArrasto}
                          onDragOver={(e) => {
                            if (arrasto?.tipo === "aula") {
                              e.preventDefault();
                              e.stopPropagation();
                              setAlvo(aula.id);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            soltarAula(mod.id, aula.id);
                            fimArrasto();
                          }}
                          className={cn("flex items-center gap-1 pl-2 pr-1 transition-colors duration-150", alvo === aula.id && "bg-acao-clara", arrasto?.id === aula.id && "opacity-40")}
                        >
                          <GripVertical className="hidden size-4 shrink-0 cursor-grab text-linha-forte md:block" aria-hidden />
                          <Link href={`/admin/conteudo/aula/${aula.id}`} className="min-w-0 flex-1 py-2">
                            <span className="block truncate text-apoio font-medium">
                              {aula.number ? <span className="mr-2 text-suave num">{aula.number}</span> : null}
                              {aula.title}
                            </span>
                            <span className="mt-1 flex flex-wrap items-center gap-2">
                              <ChipStatus status={aula.status} publishAt={aula.publishAt} />
                              <span className="text-legenda text-suave">{ROTULO_TIPO_AULA[aula.kind]}</span>
                            </span>
                          </Link>
                          {setas(iAula, mod.aulas.length, () => passoAula(mod.id, iAula, -1), () => passoAula(mod.id, iAula, 1), `aula ${aula.title}`)}
                          <button type="button" className="grid size-12 shrink-0 place-items-center rounded-lg text-suave hover:bg-fundo" onClick={() => setAcoes({ tipo: "aula", item: aula })} aria-label={`Ações da aula ${aula.title}`}>
                            <MoreHorizontal className="size-5" />
                          </button>
                        </li>
                      ))}
                      <li className="pl-2 pt-1">
                        <Botao asChild variante="texto" tamanho="pequeno" className="h-12 px-2">
                          <Link href={`/admin/conteudo/aula/nova?modulo=${mod.id}`}>
                            <Plus className="size-4" /> Nova aula
                          </Link>
                        </Botao>
                      </li>
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {fase.modulos.length === 0 ? <p className="px-4 py-3 text-apoio text-suave">Nenhum módulo nesta fase ainda.</p> : null}
          <div className="border-t border-linha px-2">
            <Botao asChild variante="texto" tamanho="pequeno" className="h-12 px-2">
              <Link href={`/admin/conteudo/modulo/novo?fase=${fase.id}`}>
                <Plus className="size-4" /> Novo módulo
              </Link>
            </Botao>
          </div>
        </section>
      ))}

      {fases.length > 0 ? (
        <Botao variante="neutro" tamanho="medio" onClick={() => setFaseForm("nova")}>
          <Plus className="size-5" /> Nova fase
        </Botao>
      ) : null}

      {/* ações de módulo ou aula */}
      <Folha aberta={!!acoes} aoMudar={(a) => !a && setAcoes(null)} titulo={acoes ? acoes.item.title : ""} descricao={acoes?.tipo === "modulo" ? "Módulo" : "Aula"}>
        {acoes ? <AcoesItem alvo={acoes} fechar={() => setAcoes(null)} /> : null}
      </Folha>

      {/* criar ou editar fase */}
      <Folha aberta={!!faseForm} aoMudar={(a) => !a && setFaseForm(null)} titulo={faseForm === "nova" ? "Nova fase" : "Editar fase"} descricao="A cor da fase vira o fundo das capas e miniaturas.">
        {faseForm ? <FormFase key={faseForm === "nova" ? "nova" : faseForm.id} fase={faseForm === "nova" ? null : faseForm} fechar={() => setFaseForm(null)} /> : null}
      </Folha>
    </div>
  );
}

function AcoesItem({ alvo, fechar }: { alvo: Item; fechar: () => void }) {
  const { tipo, item } = alvo;
  const editar = `/admin/conteudo/${tipo}/${item.id}`;
  const previa = tipo === "modulo" ? `/modulo/${item.id}` : `/aula/${item.id}`;
  const linha = "h-12 justify-start px-3";
  return (
    <div className="flex flex-col gap-1 pb-2">
      <Botao asChild variante="neutro" tamanho="medio" className={linha}>
        <Link href={editar}>
          <Pencil className="size-5" /> Editar
        </Link>
      </Botao>
      <Botao asChild variante="neutro" tamanho="medio" className={linha}>
        <a href={previa} target="_blank" rel="noopener noreferrer">
          <Eye className="size-5" /> Pré-visualizar como aluna
        </a>
      </Botao>
      <BotaoAcao variante="neutro" tamanho="medio" className={linha} acao={() => (tipo === "modulo" ? duplicarModulo(item.id) : duplicarAula(item.id))} aoConcluir={fechar}>
        <Copy className="size-5" /> Duplicar
      </BotaoAcao>
      {item.status === "publicado" ? (
        <BotaoAcao variante="neutro" tamanho="medio" className={linha} acao={() => mudarStatus(tipo, item.id, "rascunho")} aoConcluir={fechar}>
          <EyeOff className="size-5" /> Despublicar
        </BotaoAcao>
      ) : (
        <BotaoAcao variante="neutro" tamanho="medio" className={linha} acao={() => mudarStatus(tipo, item.id, "publicado")} aoConcluir={fechar}>
          <Send className="size-5" /> Publicar agora
        </BotaoAcao>
      )}
      <Botao asChild variante="neutro" tamanho="medio" className={linha}>
        <Link href={`${editar}#status-bloco`}>
          <CalendarClock className="size-5" /> Agendar
        </Link>
      </Botao>
      <BotaoAcao
        variante="perigo"
        tamanho="medio"
        className={linha}
        confirmar={
          tipo === "modulo"
            ? `Excluir o módulo "${item.title}" com todas as aulas, tarefas e o progresso das alunas nele? Isso não tem volta.`
            : `Excluir a aula "${item.title}" e o progresso das alunas nela? Isso não tem volta.`
        }
        acao={() => (tipo === "modulo" ? excluirModulo(item.id) : excluirAula(item.id))}
        aoConcluir={fechar}
      >
        <Trash2 className="size-5" /> Excluir
      </BotaoAcao>
    </div>
  );
}

function FormFase({ fase, fechar }: { fase: FaseA | null; fechar: () => void }) {
  const [cor, setCor] = useState(fase?.color ?? CORES[0]);
  return (
    <div className="pb-2">
      <FormAcao acao={salvarFase} aoConcluir={fechar} className="space-y-4">
        {fase ? <input type="hidden" name="id" value={fase.id} /> : null}
        <Campo rotulo="Nome da fase" htmlFor="fase-nome">
          <Input id="fase-nome" name="nome" defaultValue={fase?.name} placeholder="Ex.: Começo e fundamentos" required />
        </Campo>
        <div>
          <p className="mb-1.5 text-apoio font-bold">Cor</p>
          <div className="flex flex-wrap items-center gap-2">
            {CORES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCor(c)}
                aria-label={`Cor ${c}`}
                aria-pressed={cor.toLowerCase() === c.toLowerCase()}
                className={cn("size-12 rounded-full border-4", cor.toLowerCase() === c.toLowerCase() ? "border-conquista" : "border-superficie")}
                style={{ background: c }}
              />
            ))}
            <label className="flex h-12 items-center gap-2 text-apoio text-suave">
              outra
              <input type="color" value={cor} onChange={(e) => setCor(e.target.value)} className="size-10 rounded" aria-label="Escolher outra cor" />
            </label>
          </div>
          <input type="hidden" name="cor" value={cor} />
        </div>
        <BotaoEnviar largura="total">Salvar fase</BotaoEnviar>
      </FormAcao>
      {fase ? (
        <BotaoAcao variante="texto" tamanho="medio" className="mt-2 w-full text-alerta" confirmar={`Excluir a fase "${fase.name}"?`} acao={() => excluirFase(fase.id)} aoConcluir={fechar}>
          Excluir fase
        </BotaoAcao>
      ) : null}
    </div>
  );
}
