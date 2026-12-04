import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
import { EstadoVazio } from "@/components/ui/card";
import { jornadaDe, tarefasDaJornada } from "@/lib/jornada";
import { exigirAluna } from "@/lib/sessao";
import { paraVisao } from "@/lib/tarefa-visao";
import { ListaTarefas, type ItemTarefa } from "./lista-tarefas";

export const metadata: Metadata = { title: "Tarefas" };

export default async function Tarefas({ searchParams }: { searchParams: Promise<{ abrir?: string; filtro?: string }> }) {
  const [sp, v] = await Promise.all([searchParams, exigirAluna()]);
  const jornada = await jornadaDe(v.usuario);
  const itens: ItemTarefa[] = tarefasDaJornada(jornada).map(({ tarefa, modulo, aula }) => ({
    tarefa: paraVisao(tarefa),
    modulo: { id: modulo.id, numero: modulo.number, titulo: modulo.title, cor: modulo.cor },
    aula: aula ? { id: aula.id, numero: aula.number, titulo: aula.title } : null,
  }));

  return (
    <div className="px-4 py-6 md:px-8">
      <h1 className="text-display">Tarefas</h1>
      {itens.length === 0 ? (
        <EstadoVazio
          className="mt-6"
          icone={<ClipboardCheck className="size-6" />}
          titulo="Nenhuma tarefa por enquanto"
          texto="Quando uma aula tiver tarefa, ela aparece aqui pra você não perder de vista."
        />
      ) : (
        <ListaTarefas itens={itens} abrir={sp.abrir ?? null} filtroInicial={sp.filtro ?? null} somenteLeitura={v.somenteLeitura} />
      )}
    </div>
  );
}
