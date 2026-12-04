"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { ICONES_SELO, Selo } from "@/components/selo";
import { Botao } from "@/components/ui/botao";
import { Campo, Chave, Input, Select, Textarea } from "@/components/ui/campo";
import { EstadoVazio } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Folha } from "@/components/ui/folha";
import type { GatilhoMarco } from "@/db/schema";
import { cn, plural } from "@/lib/utils";
import { salvarMarco } from "@/app/admin/marcos/acoes";

export type MarcoA = {
  id: string;
  name: string;
  description: string;
  badge: string;
  active: boolean;
  trigger: GatilhoMarco;
  conquistas: number;
  quando: string;
};

export function ListaMarcos({ marcos, modulos }: { marcos: MarcoA[]; modulos: { id: string; rotulo: string }[] }) {
  const [form, setForm] = useState<MarcoA | "novo" | null>(null);
  return (
    <div className="space-y-5">
      <Botao tamanho="medio" largura="celular" onClick={() => setForm("novo")}>
        <Plus className="size-5" /> Novo marco
      </Botao>
      {marcos.length === 0 ? <EstadoVazio titulo="Nenhum marco ainda" texto="Marcos são os selos que a aluna conquista no caminho até a primeira venda." /> : null}
      <ul className="grid gap-3 md:grid-cols-2">
        {marcos.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => setForm(m)} className="flex w-full items-center gap-4 rounded-card border border-linha bg-superficie p-4 text-left hover:border-acao">
              <Selo icone={m.badge} tamanho={56} conquistado={m.active} />
              <span className="min-w-0 flex-1">
                <span className="block text-corpo font-bold">{m.name}</span>
                <span className="block text-apoio text-suave">{m.quando}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2">
                  {m.active ? null : <Chip tom="trancada">Desligado</Chip>}
                  <span className="text-legenda font-bold text-suave num">{plural(m.conquistas, "aluna conquistou", "alunas conquistaram")}</span>
                </span>
              </span>
              <Pencil className="size-4 shrink-0 text-suave" />
            </button>
          </li>
        ))}
      </ul>
      <Folha aberta={!!form} aoMudar={(a) => !a && setForm(null)} titulo={form === "novo" ? "Novo marco" : "Editar marco"} lado="direita">
        {form ? <FormMarco key={form === "novo" ? "novo" : form.id} marco={form === "novo" ? null : form} modulos={modulos} fechar={() => setForm(null)} /> : null}
      </Folha>
    </div>
  );
}

function FormMarco({ marco, modulos, fechar }: { marco: MarcoA | null; modulos: { id: string; rotulo: string }[]; fechar: () => void }) {
  const [selo, setSelo] = useState(marco?.badge ?? "estrela");
  const [gatilho, setGatilho] = useState<GatilhoMarco["tipo"]>(marco?.trigger.tipo ?? "tarefa");
  const marcados = marco?.trigger.tipo === "modulo" ? marco.trigger.moduloIds : [];
  return (
    <FormAcao acao={salvarMarco} aoConcluir={fechar} className="space-y-4 pb-2">
      {marco ? <input type="hidden" name="id" value={marco.id} /> : null}
      <Campo rotulo="Nome" htmlFor="mk-nome">
        <Input id="mk-nome" name="nome" defaultValue={marco?.name} placeholder="Ex.: Funil no ar" required />
      </Campo>
      <Campo rotulo="Descrição" htmlFor="mk-desc" ajuda="Aparece na animação e no e-mail do marco.">
        <Textarea id="mk-desc" name="descricao" defaultValue={marco?.description} rows={2} className="min-h-20" />
      </Campo>
      <div>
        <p className="mb-1.5 text-apoio font-bold">Selo</p>
        <div className="flex flex-wrap gap-2">
          {Object.keys(ICONES_SELO).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setSelo(k)}
              aria-label={`Selo ${k}`}
              aria-pressed={selo === k}
              className={cn("grid size-14 place-items-center rounded-full border-2", selo === k ? "border-acao bg-acao-clara" : "border-transparent")}
            >
              <Selo icone={k} tamanho={44} conquistado={selo === k} />
            </button>
          ))}
        </div>
        <input type="hidden" name="selo" value={selo} />
      </div>
      <Campo rotulo="Quando dispara" htmlFor="mk-gatilho">
        <Select id="mk-gatilho" name="gatilho" value={gatilho} onChange={(e) => setGatilho(e.target.value as GatilhoMarco["tipo"])}>
          <option value="primeira_aula">Quando concluir a primeira aula</option>
          <option value="modulo">Quando concluir um destes módulos</option>
          <option value="tarefa">Quando enviar (ou ter aprovada) uma tarefa</option>
        </Select>
      </Campo>
      {gatilho === "modulo" ? (
        <fieldset className="max-h-64 overflow-y-auto rounded-botao border border-linha px-4 py-1">
          <legend className="sr-only">Módulos que disparam o marco</legend>
          {modulos.map((m) => (
            <label key={m.id} className="flex min-h-12 cursor-pointer items-center gap-3">
              <input type="checkbox" name="modulos" value={m.id} defaultChecked={marcados.includes(m.id)} className="size-5 shrink-0 accent-acao" />
              <span className="text-apoio">{m.rotulo}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {gatilho === "tarefa" ? (
        <p className="rounded-botao bg-acao-clara px-4 py-3 text-apoio text-acao-escura">
          Esse marco se liga na própria tarefa: abra a tarefa e escolha este marco em &quot;Dispara qual marco?&quot;. Se a tarefa precisa de aprovação, o selo sai quando o time aprovar.
        </p>
      ) : null}
      <div className="rounded-botao border border-linha px-4 py-1">
        <Chave name="ativo" rotulo="Marco ligado" ajuda="Desligado, ninguém mais conquista (quem já tem, mantém)." defaultChecked={marco?.active ?? true} />
      </div>
      <BotaoEnviar largura="total">{marco ? "Salvar marco" : "Criar marco"}</BotaoEnviar>
    </FormAcao>
  );
}
