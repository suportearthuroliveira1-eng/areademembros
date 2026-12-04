import type { Metadata } from "next";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { taskSubmissions, tasks } from "@/db/schema";
import { NavAdmin, type ItemNav } from "@/components/admin/nav";
import { ProvedorToast } from "@/components/ui/toast";
import { getConfig } from "@/lib/config";
import { NOME_PAPEL, pode, type AreaAdmin } from "@/lib/permissoes";
import { exigirEquipe } from "@/lib/sessao";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin SDM" } };

const MENU: (Omit<ItemNav, "contador"> & { area: AreaAdmin })[] = [
  { href: "/admin", texto: "Visão geral", icone: "visao", area: "visao" },
  { href: "/admin/alunas", texto: "Alunas", icone: "alunas", area: "alunas" },
  { href: "/admin/conteudo", texto: "Conteúdo", icone: "conteudo", area: "conteudo" },
  { href: "/admin/tarefas", texto: "Tarefas", icone: "tarefas", area: "tarefas" },
  { href: "/admin/marcos", texto: "Marcos", icone: "marcos", area: "conteudo" },
  { href: "/admin/avisos", texto: "Avisos", icone: "avisos", area: "avisos" },
  { href: "/admin/automacoes", texto: "Automações", icone: "automacoes", area: "automacoes" },
  { href: "/admin/produtos", texto: "Produtos e acessos", icone: "produtos", area: "produtos" },
  { href: "/admin/equipe", texto: "Equipe", icone: "equipe", area: "equipe" },
  { href: "/admin/configuracoes", texto: "Configurações", icone: "configuracoes", area: "configuracoes" },
];

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const eu = await exigirEquipe();
  const [cfg, [fila]] = await Promise.all([
    getConfig(),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(taskSubmissions)
      .innerJoin(tasks, eq(tasks.id, taskSubmissions.taskId))
      .where(and(eq(taskSubmissions.status, "enviada"), eq(tasks.needsApproval, true))),
  ]);
  const itens: ItemNav[] = MENU.filter((m) => pode(eu.role, m.area)).map((m) => ({
    href: m.href,
    texto: m.texto,
    icone: m.icone,
    contador: m.href === "/admin/tarefas" && pode(eu.role, "revisao") ? fila.n : undefined,
  }));
  return (
    <ProvedorToast>
      <NavAdmin itens={itens} nome={eu.name || eu.email} papel={NOME_PAPEL[eu.role]} area={cfg.nome} />
      <div className="lg:pl-60">
        <main className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </ProvedorToast>
  );
}
