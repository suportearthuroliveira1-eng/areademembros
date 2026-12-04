import { buscarAlunas, lerFiltros, paraCsv } from "@/lib/admin/pessoas";
import { registrarAcao } from "@/lib/auditoria";
import { exigirEquipe } from "@/lib/sessao";
import { dataHora, diaLocal } from "@/lib/utils";

const ACESSO = { ativo: "Ativo", pausado: "Pausado", sem_acesso: "Sem acesso" } as const;

/** GET /admin/alunas/exportar?<mesmos filtros da lista> */
export async function GET(request: Request) {
  const eu = await exigirEquipe("alunas");
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const { linhas } = await buscarAlunas(lerFiltros(sp), { todas: true });
  const csv = paraCsv([
    ["nome", "email", "telefone", "acesso", "produtos", "trilha", "progresso", "ultima_atividade", "entrou_em", "etiquetas"],
    ...linhas.map((l) => [
      l.name,
      l.email,
      l.phone,
      ACESSO[l.acesso],
      l.produtos.join(" | "),
      l.track === "pago" ? "Pago" : l.track === "organico" ? "Orgânico" : "",
      `${l.percent}%`,
      dataHora(l.lastSeenAt),
      dataHora(l.createdAt),
      l.tags.join(", "),
    ]),
  ]);
  await registrarAcao(eu.id, "Exportou CSV de alunas", { detalhe: `${linhas.length} linhas` });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="alunas-${diaLocal()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
