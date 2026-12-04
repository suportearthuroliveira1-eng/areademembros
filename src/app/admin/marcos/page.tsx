import type { Metadata } from "next";
import { asc, sql } from "drizzle-orm";
import { CabecalhoAdmin } from "@/components/admin/base";
import { ListaMarcos } from "@/components/admin/conteudo/marcos";
import { db } from "@/db";
import { milestones, tasks, userMilestones } from "@/db/schema";
import { carregarOpcoes } from "@/lib/admin/conteudo";
import { exigirEquipe } from "@/lib/sessao";

export const metadata: Metadata = { title: "Marcos" };

export default async function PaginaMarcos() {
  await exigirEquipe("conteudo");
  const [lista, { opcoes }, ligadas] = await Promise.all([
    db
      .select({
        marco: milestones,
        conquistas: sql<number>`(select count(*) from ${userMilestones} where ${userMilestones.milestoneId} = ${milestones.id})::int`,
      })
      .from(milestones)
      .orderBy(asc(milestones.sort)),
    carregarOpcoes(),
    db.select({ title: tasks.title, milestoneId: tasks.milestoneId, needsApproval: tasks.needsApproval }).from(tasks),
  ]);
  const nomeModulo = new Map(opcoes.modulos.map((m) => [m.id, m.rotulo]));
  const quando = (m: (typeof lista)[number]["marco"]) => {
    if (m.trigger.tipo === "primeira_aula") return "Ao concluir a primeira aula";
    if (m.trigger.tipo === "modulo") {
      const nomes = m.trigger.moduloIds.map((id) => nomeModulo.get(id)).filter(Boolean);
      return nomes.length ? `Ao concluir: ${nomes.join(" ou ")}` : "Nenhum módulo escolhido ainda";
    }
    const ts = ligadas.filter((t) => t.milestoneId === m.id);
    if (ts.length === 0) return "Ainda sem tarefa ligada";
    return ts.map((t) => `${t.needsApproval ? "Ao aprovar" : "Ao enviar"} a tarefa "${t.title}"`).join(" ou ");
  };
  return (
    <>
      <CabecalhoAdmin titulo="Marcos" descricao="Os selos que a aluna conquista no caminho. Cada um ganha animação curta e card pra story." />
      <ListaMarcos
        modulos={opcoes.modulos}
        marcos={lista.map(({ marco: m, conquistas }) => ({
          id: m.id,
          name: m.name,
          description: m.description,
          badge: m.badge,
          active: m.active,
          trigger: m.trigger,
          conquistas,
          quando: quando(m),
        }))}
      />
    </>
  );
}
