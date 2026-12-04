import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { Eye, Plus } from "lucide-react";
import { CabecalhoAdmin, Secao } from "@/components/admin/base";
import { FormModulo } from "@/components/admin/conteudo/form-modulo";
import { Botao } from "@/components/ui/botao";
import { Chip, ROTULO_TIPO_AULA } from "@/components/ui/chip";
import { db } from "@/db";
import { lessons, moduleProducts, modules, products, tasks } from "@/db/schema";
import { carregarOpcoes } from "@/lib/admin/conteudo";
import { ETAPAS } from "@/lib/jornada";
import { exigirEquipe } from "@/lib/sessao";
import { dataCurta, duracao } from "@/lib/utils";

export const metadata: Metadata = { title: "Editar módulo" };

export default async function EditarModulo({ params }: { params: Promise<{ id: string }> }) {
  await exigirEquipe("conteudo");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [[m], { fases, opcoes }, produtos, vinculos, aulas, tarefasModulo] = await Promise.all([
    db.select().from(modules).where(eq(modules.id, id)).limit(1),
    carregarOpcoes(),
    db.select().from(products).orderBy(asc(products.name)),
    db.select().from(moduleProducts).where(eq(moduleProducts.moduleId, id)),
    db.select().from(lessons).where(eq(lessons.moduleId, id)).orderBy(asc(lessons.sort)),
    db.select().from(tasks).where(eq(tasks.moduleId, id)).orderBy(asc(tasks.sort)),
  ]);
  if (!m) notFound();
  return (
    <>
      <CabecalhoAdmin titulo={m.title} descricao={m.number ? `Módulo ${m.number}` : "Módulo"} voltar={{ href: "/admin/conteudo", texto: "Conteúdo" }}>
        <Botao asChild variante="neutro" tamanho="medio" largura="celular">
          <a href={`/modulo/${m.id}`} target="_blank" rel="noopener noreferrer">
            <Eye className="size-5" /> Pré-visualizar como aluna
          </a>
        </Botao>
      </CabecalhoAdmin>

      <div className="space-y-5">
        <Secao
          titulo="Aulas deste módulo"
          acoes={
            <Botao asChild tamanho="pequeno">
              <Link href={`/admin/conteudo/aula/nova?modulo=${m.id}`}>
                <Plus className="size-4" /> Nova aula
              </Link>
            </Botao>
          }
        >
          {aulas.length === 0 ? (
            <p className="text-apoio text-suave">Nenhuma aula ainda. Crie a primeira no botão acima.</p>
          ) : (
            <ul className="-my-1 divide-y divide-linha">
              {aulas.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/conteudo/aula/${a.id}`} className="flex min-h-12 items-center gap-3 py-2 hover:text-acao">
                    <span className="w-10 shrink-0 text-apoio text-suave num">{a.number}</span>
                    <span className="min-w-0 flex-1 truncate text-corpo font-medium">{a.title}</span>
                    <span className="hidden text-legenda text-suave sm:block">
                      {ROTULO_TIPO_AULA[a.kind]}
                      {a.durationSec ? ` · ${duracao(a.durationSec)}` : ""}
                    </span>
                    {a.status === "publicado" ? (
                      <Chip tom="andamento">Publicado</Chip>
                    ) : a.status === "agendado" ? (
                      <Chip tom="concluida">{dataCurta(a.publishAt)}</Chip>
                    ) : (
                      <Chip tom="trancada">Rascunho</Chip>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {tarefasModulo.length > 0 ? (
            <p className="mt-4 text-apoio text-suave">
              {tarefasModulo.length === 1 ? "1 tarefa" : `${tarefasModulo.length} tarefas`} neste módulo.{" "}
              <Link href="/admin/tarefas?aba=todas" className="font-bold text-acao hover:underline">
                Ver tarefas
              </Link>
            </p>
          ) : null}
        </Secao>

        <FormModulo
          key={m.id}
          modulo={{
            id: m.id,
            title: m.title,
            number: m.number,
            description: m.description,
            phaseId: m.phaseId,
            track: m.track,
            stage: m.stage,
            coverUrl: m.coverUrl,
            bannerUrl: m.bannerUrl,
            unlockRule: m.unlockRule,
            status: m.status,
            publishAt: m.publishAt?.toISOString() ?? null,
          }}
          fases={fases.map((f) => ({ id: f.id, name: f.name, color: f.color }))}
          produtos={produtos.map((p) => ({ id: p.id, name: p.name }))}
          marcados={vinculos.map((v) => v.productId)}
          opcoes={opcoes}
          etapas={ETAPAS}
        />
      </div>
    </>
  );
}
