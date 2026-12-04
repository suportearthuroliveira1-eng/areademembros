import type { Metadata } from "next";
import { desc, sql } from "drizzle-orm";
import { CabecalhoAdmin } from "@/components/admin/base";
import { ListaAvisos, type AvisoA } from "@/components/admin/conteudo/avisos";
import { db } from "@/db";
import { announcements, users } from "@/db/schema";
import { carregarOpcoes } from "@/lib/admin/conteudo";
import { destinatariosDoAviso } from "@/lib/avisos";
import { exigirEquipe } from "@/lib/sessao";

export const metadata: Metadata = { title: "Avisos" };

export default async function PaginaAvisos() {
  await exigirEquipe("avisos");
  const [lista, { opcoes }, etiquetas] = await Promise.all([
    db.select().from(announcements).orderBy(desc(announcements.publishAt)).limit(100),
    carregarOpcoes(),
    db.select({ tag: sql<string>`distinct unnest(${users.tags})` }).from(users),
  ]);
  const nomeModulo = new Map(opcoes.modulos.map((m) => [m.id, m.rotulo]));
  const agora = new Date();
  // conta as pessoas uma vez por filtro diferente
  const contagem = new Map<string, number>();
  for (const a of lista) {
    const chave = JSON.stringify(a.filter);
    if (!contagem.has(chave)) contagem.set(chave, (await destinatariosDoAviso(a.filter)).length);
  }
  const avisos: AvisoA[] = lista.map((a) => {
    const partes = [
      a.filter.trilha ? (a.filter.trilha === "pago" ? "Trilha Pago" : "Trilha Orgânico") : null,
      a.filter.moduloId ? `quem começou ${nomeModulo.get(a.filter.moduloId) ?? "o módulo"}` : null,
      a.filter.etiqueta ? `etiqueta ${a.filter.etiqueta}` : null,
    ].filter(Boolean);
    return {
      id: a.id,
      channels: a.channels,
      title: a.title,
      body: a.body,
      imageUrl: a.imageUrl,
      linkUrl: a.linkUrl,
      filter: a.filter,
      publishAt: a.publishAt.toISOString(),
      endsAt: a.endsAt?.toISOString() ?? null,
      emailSentAt: a.emailSentAt?.toISOString() ?? null,
      situacao: a.publishAt > agora ? "agendado" : a.endsAt && a.endsAt <= agora ? "encerrado" : "no_ar",
      pessoas: contagem.get(JSON.stringify(a.filter)) ?? 0,
      publico: partes.length ? partes.join(", ") : "Todas as alunas",
    };
  });
  return (
    <>
      <CabecalhoAdmin titulo="Avisos" descricao="Banner da home, notificação no sino e e-mail. Pra todas ou por filtro, agora ou agendado." />
      <ListaAvisos avisos={avisos} listas={{ modulos: opcoes.modulos, etiquetas: etiquetas.map((e) => e.tag).filter(Boolean).sort() }} />
    </>
  );
}
