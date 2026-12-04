import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { CabecalhoAdmin } from "@/components/admin/base";
import { FormModulo } from "@/components/admin/conteudo/form-modulo";
import { EstadoVazio } from "@/components/ui/card";
import { db } from "@/db";
import { products } from "@/db/schema";
import { carregarOpcoes } from "@/lib/admin/conteudo";
import { ETAPAS } from "@/lib/jornada";
import { exigirEquipe } from "@/lib/sessao";

export const metadata: Metadata = { title: "Novo módulo" };

export default async function NovoModulo({ searchParams }: { searchParams: Promise<{ fase?: string }> }) {
  await exigirEquipe("conteudo");
  const [{ fases, opcoes }, produtos, sp] = await Promise.all([carregarOpcoes(), db.select().from(products).orderBy(asc(products.name)), searchParams]);
  return (
    <>
      <CabecalhoAdmin titulo="Novo módulo" voltar={{ href: "/admin/conteudo", texto: "Conteúdo" }} />
      {fases.length === 0 ? (
        <EstadoVazio titulo="Crie uma fase primeiro" texto="Todo módulo fica dentro de uma fase. Volte pra Conteúdo e crie a primeira." />
      ) : (
        <FormModulo
          modulo={null}
          fases={fases.map((f) => ({ id: f.id, name: f.name, color: f.color }))}
          produtos={produtos.map((p) => ({ id: p.id, name: p.name }))}
          marcados={[]}
          opcoes={opcoes}
          etapas={ETAPAS}
          faseInicial={sp.fase}
        />
      )}
    </>
  );
}
