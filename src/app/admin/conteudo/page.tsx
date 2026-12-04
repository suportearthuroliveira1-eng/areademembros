import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { Plus } from "lucide-react";
import { CabecalhoAdmin } from "@/components/admin/base";
import { Arvore, type FaseA } from "@/components/admin/conteudo/arvore";
import { Botao } from "@/components/ui/botao";
import { db } from "@/db";
import { lessons, modules, phases } from "@/db/schema";
import { exigirEquipe } from "@/lib/sessao";

export const metadata: Metadata = { title: "Conteúdo" };

export default async function PaginaConteudo() {
  await exigirEquipe("conteudo");
  const [fases, mods, aulas] = await Promise.all([
    db.select().from(phases).orderBy(asc(phases.sort)),
    db.select().from(modules).orderBy(asc(modules.sort)),
    db.select().from(lessons).orderBy(asc(lessons.sort)),
  ]);
  const arvore: FaseA[] = fases.map((f) => ({
    id: f.id,
    name: f.name,
    color: f.color,
    modulos: mods
      .filter((m) => m.phaseId === f.id)
      .map((m) => ({
        id: m.id,
        number: m.number,
        title: m.title,
        status: m.status,
        publishAt: m.publishAt?.toISOString() ?? null,
        trilha: m.track,
        aulas: aulas
          .filter((a) => a.moduleId === m.id)
          .map((a) => ({ id: a.id, number: a.number, title: a.title, status: a.status, publishAt: a.publishAt?.toISOString() ?? null, kind: a.kind })),
      })),
  }));
  return (
    <>
      <CabecalhoAdmin titulo="Conteúdo" descricao="Fase, módulo e aula. Arraste pra mudar a ordem ou use as setas.">
        {fases.length > 0 ? (
          <Botao asChild tamanho="medio" largura="celular">
            <Link href="/admin/conteudo/modulo/novo">
              <Plus className="size-5" /> Novo módulo
            </Link>
          </Botao>
        ) : null}
      </CabecalhoAdmin>
      <Arvore inicial={arvore} />
    </>
  );
}
