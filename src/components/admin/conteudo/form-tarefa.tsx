"use client";

import { useState } from "react";
import { BotaoAcao, BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Campo, Chave, Input, Select, Textarea } from "@/components/ui/campo";
import type { TipoResposta } from "@/db/schema";
import { excluirTarefa, salvarTarefa } from "@/app/admin/tarefas/acoes";

export type TarefaForm = {
  id: string;
  title: string;
  instructions: string;
  moduleId: string;
  lessonId: string | null;
  answerType: TipoResposta;
  options: string[];
  needsApproval: boolean;
  blocksNext: boolean;
  milestoneId: string | null;
  dueDays: number | null;
};

export const ROTULO_RESPOSTA: Record<TipoResposta, string> = {
  fiz: 'Só marcar "fiz"',
  texto: "Texto curto",
  link: "Link",
  arquivo: "Print ou arquivo",
  multipla: "Múltipla escolha",
};

export function FormTarefa({
  tarefa,
  modulos,
  aulas,
  marcos,
  fixo,
  aoConcluir,
}: {
  tarefa: TarefaForm | null;
  modulos: { id: string; rotulo: string }[];
  aulas: { id: string; rotulo: string; moduloId: string }[];
  marcos: { id: string; name: string }[];
  /** quando o formulário abre dentro do editor de aula */
  fixo?: { moduloId: string; aulaId: string };
  aoConcluir?: () => void;
}) {
  const [tipo, setTipo] = useState<TipoResposta>(tarefa?.answerType ?? "fiz");
  const [moduloId, setModuloId] = useState(tarefa?.moduleId ?? fixo?.moduloId ?? modulos[0]?.id ?? "");
  const [aulaId, setAulaId] = useState(tarefa?.lessonId ?? fixo?.aulaId ?? "");
  const aulasDoModulo = aulas.filter((a) => a.moduloId === moduloId);

  return (
    <div className="pb-2">
      <FormAcao acao={salvarTarefa} aoConcluir={aoConcluir} className="space-y-4">
        {tarefa ? <input type="hidden" name="id" value={tarefa.id} /> : null}
        <Campo rotulo="Título" htmlFor="t-titulo">
          <Input id="t-titulo" name="titulo" defaultValue={tarefa?.title} placeholder="Ex.: Link da minha página" required />
        </Campo>
        <Campo rotulo="Instrução" htmlFor="t-instrucao" ajuda="O que ela precisa fazer, em uma ou duas frases.">
          <Textarea id="t-instrucao" name="instrucao" defaultValue={tarefa?.instructions} rows={3} />
        </Campo>

        {fixo ? (
          <>
            <input type="hidden" name="modulo" value={fixo.moduloId} />
            <input type="hidden" name="aula" value={fixo.aulaId} />
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Módulo" htmlFor="t-modulo">
              <Select
                id="t-modulo"
                name="modulo"
                value={moduloId}
                onChange={(e) => {
                  setModuloId(e.target.value);
                  setAulaId("");
                }}
              >
                {modulos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.rotulo}
                  </option>
                ))}
              </Select>
            </Campo>
            <Campo rotulo="Aula (opcional)" htmlFor="t-aula">
              <Select id="t-aula" name="aula" value={aulaId} onChange={(e) => setAulaId(e.target.value)}>
                <option value="">Tarefa do módulo, sem aula</option>
                {aulasDoModulo.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.rotulo}
                  </option>
                ))}
              </Select>
            </Campo>
          </div>
        )}

        <Campo rotulo="Como ela responde" htmlFor="t-tipo">
          <Select id="t-tipo" name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoResposta)}>
            {(Object.keys(ROTULO_RESPOSTA) as TipoResposta[]).map((t) => (
              <option key={t} value={t}>
                {ROTULO_RESPOSTA[t]}
              </option>
            ))}
          </Select>
        </Campo>
        {tipo === "multipla" ? (
          <Campo rotulo="Opções" htmlFor="t-opcoes" ajuda="Uma opção por linha.">
            <Textarea id="t-opcoes" name="opcoes" defaultValue={tarefa?.options.join("\n")} rows={4} />
          </Campo>
        ) : null}

        <div className="rounded-botao border border-linha px-4 py-1">
          <Chave name="aprova" rotulo="Precisa de aprovação?" ajuda="O envio entra na fila de revisão do time." defaultChecked={tarefa?.needsApproval} />
          {aulaId || fixo ? (
            <Chave name="trava" rotulo="Trava a próxima aula?" ajuda="A próxima aula só abre depois que ela enviar." defaultChecked={tarefa?.blocksNext} />
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Dispara qual marco?" htmlFor="t-marco" ajuda="Com aprovação, o selo sai quando o time aprovar.">
            <Select id="t-marco" name="marco" defaultValue={tarefa?.milestoneId ?? ""}>
              <option value="">Nenhum</option>
              {marcos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo rotulo="Prazo (opcional)" htmlFor="t-prazo" ajuda="Dias depois da compra.">
            <Input id="t-prazo" name="prazo" type="number" min={1} inputMode="numeric" defaultValue={tarefa?.dueDays ?? ""} placeholder="Sem prazo" />
          </Campo>
        </div>

        <BotaoEnviar largura="total">{tarefa ? "Salvar tarefa" : "Criar tarefa"}</BotaoEnviar>
      </FormAcao>
      {tarefa ? (
        <BotaoAcao
          variante="texto"
          tamanho="medio"
          className="mt-2 w-full text-alerta"
          confirmar={`Excluir a tarefa "${tarefa.title}" e todos os envios dela? Isso não tem volta.`}
          acao={() => excluirTarefa(tarefa.id)}
          aoConcluir={aoConcluir}
        >
          Excluir tarefa
        </BotaoAcao>
      ) : null}
    </div>
  );
}
