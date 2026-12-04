import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/base";
import { FormAula } from "@/components/admin/conteudo/form-aula";
import { EstadoVazio } from "@/components/ui/card";
import { carregarOpcoes } from "@/lib/admin/conteudo";
import { exigirEquipe } from "@/lib/sessao";

export const metadata: Metadata = { title: "Nova aula" };

export default async function NovaAula({ searchParams }: { searchParams: Promise<{ modulo?: string }> }) {
  await exigirEquipe("conteudo");
  const [{ fases, modulos, opcoes }, sp] = await Promise.all([carregarOpcoes(), searchParams]);
  const cores = new Map(fases.map((f) => [f.id, f.color]));
  const voltar = sp.modulo ? { href: `/admin/conteudo/modulo/${sp.modulo}`, texto: "Módulo" } : { href: "/admin/conteudo", texto: "Conteúdo" };
  return (
    <>
      <CabecalhoAdmin titulo="Nova aula" voltar={voltar} descricao="Depois de criar, você adiciona materiais, botões e tarefa." />
      {modulos.length === 0 ? (
        <EstadoVazio titulo="Crie um módulo primeiro" texto="Toda aula fica dentro de um módulo. Volte pra Conteúdo e crie o primeiro." />
      ) : (
        <FormAula
          aula={null}
          modulos={modulos.map((m) => ({ id: m.id, rotulo: `${m.number ? m.number + " · " : ""}${m.title}`, cor: cores.get(m.phaseId) ?? "#0F5C4A" }))}
          opcoes={opcoes}
          moduloInicial={sp.modulo}
        />
      )}
    </>
  );
}
