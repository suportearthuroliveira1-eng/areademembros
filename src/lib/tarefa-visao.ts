import type { TarefaJ } from "./jornada";
import { dataCurta } from "./utils";
import type { TarefaVisao } from "@/components/aluna/tarefa";

/** Só o que a tela precisa (nada de ids internos do time). */
export function paraVisao(t: TarefaJ): TarefaVisao {
  return {
    id: t.id,
    titulo: t.title,
    instrucao: t.instructions,
    tipo: t.answerType,
    opcoes: t.options,
    precisaAprovacao: t.needsApproval,
    travaProxima: t.blocksNext,
    estado: t.estado,
    resposta: t.envio?.answer ?? "",
    arquivoUrl: t.envio?.fileUrl ?? null,
    comentarioTime: t.envio?.teamComment ?? null,
    prazo: t.prazo ? dataCurta(t.prazo) : null,
  };
}
