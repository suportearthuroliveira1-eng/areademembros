import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, eq, sql } from "drizzle-orm";
import { Package, Webhook } from "lucide-react";
import { db } from "@/db";
import { moduleProducts, modules, phases, products, webhookLogs } from "@/db/schema";
import { CabecalhoAdmin, Secao, Tabela, Td, Th } from "@/components/admin/base";
import { BotaoAcao } from "@/components/admin/form-acao";
import { CampoCopiar } from "@/components/admin/pessoas/copiar";
import { FormProduto } from "@/components/admin/pessoas/form-produto";
import { EstadoVazio } from "@/components/ui/card";
import { Chip, type TomChip } from "@/components/ui/chip";
import { getConfig, urlBase } from "@/lib/config";
import { exigirEquipe } from "@/lib/sessao";
import { cn, dataHora, plural } from "@/lib/utils";
import { PLATAFORMAS } from "@/lib/webhooks";
import { apagarProduto, criarProduto, gerarSegredo, reprocessar, salvarProduto } from "./acoes";

export const metadata: Metadata = { title: "Produtos e acessos" };

const NOME = { hubla: "Hubla", lastlink: "Lastlink", hotmart: "Hotmart", manual: "Manual" } as const;
const CABECALHO = { hubla: "x-hubla-token", lastlink: "x-lastlink-token", hotmart: "x-hotmart-hottok" } as const;
const STATUS: Record<string, { texto: string; tom: TomChip }> = {
  processado: { texto: "Processado", tom: "andamento" },
  ignorado: { texto: "Ignorado", tom: "trancada" },
  erro: { texto: "Erro", tom: "pendente" },
  recebido: { texto: "Recebido", tom: "nova" },
};
const FILTROS = ["", "processado", "ignorado", "erro"] as const;

export default async function PaginaProdutos({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await exigirEquipe("produtos");
  const sp = await searchParams;
  const filtro = (FILTROS as readonly string[]).includes(sp.status ?? "") ? (sp.status ?? "") : "";

  const [lista, vinculos, listaModulos, cfg, logs] = await Promise.all([
    db
      .select({ p: products, alunas: sql<number>`(select count(*)::int from enrollments e where e.product_id = "products"."id")` })
      .from(products)
      .orderBy(asc(products.createdAt)),
    db.select().from(moduleProducts),
    db
      .select({ id: modules.id, number: modules.number, title: modules.title, fase: phases.name })
      .from(modules)
      .innerJoin(phases, eq(phases.id, modules.phaseId))
      .orderBy(asc(phases.sort), asc(modules.sort)),
    getConfig(),
    db
      .select()
      .from(webhookLogs)
      .where(filtro ? eq(webhookLogs.status, filtro as "processado") : undefined)
      .orderBy(desc(webhookLogs.createdAt))
      .limit(60),
  ]);
  const base = urlBase();

  return (
    <>
      <CabecalhoAdmin titulo="Produtos e acessos" descricao="O que cada produto do checkout libera, e os webhooks que criam o acesso sozinhos." />

      <div className="space-y-4 lg:space-y-6">
        <Secao titulo="Produtos" descricao="Módulo sem nenhum produto marcado fica aberto pra qualquer aluna com acesso ativo.">
          {lista.length === 0 ? (
            <EstadoVazio icone={<Package className="size-6" />} titulo="Nenhum produto ainda" texto="Cadastre aqui embaixo o produto principal do checkout e marque os módulos que ele libera." />
          ) : (
            <ul className="space-y-2">
              {lista.map(({ p, alunas }) => {
                const marcados = vinculos.filter((v) => v.productId === p.id).map((v) => v.moduleId);
                return (
                  <li key={p.id} className="rounded-botao border border-linha">
                    <details>
                      <summary className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
                        <span className="min-w-0 flex-1 basis-full font-bold sm:basis-0">{p.name}</span>
                        <Chip>{NOME[p.platform]}</Chip>
                        <span className="text-legenda text-suave num">
                          {plural(marcados.length, "módulo", "módulos")} · {plural(alunas, "aluna", "alunas")}
                        </span>
                      </summary>
                      <div className="border-t border-linha p-4">
                        <FormProduto acao={salvarProduto.bind(null, p.id)} modulos={listaModulos} produto={p} marcados={marcados} textoBotao="Salvar produto">
                          <BotaoAcao acao={apagarProduto.bind(null, p.id)} confirmar={`Apagar o produto "${p.name}"?`} variante="perigo" tamanho="medio">
                            Apagar
                          </BotaoAcao>
                        </FormProduto>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
          <details className="mt-4 rounded-botao bg-fundo" open={lista.length === 0}>
            <summary className="flex h-12 items-center px-4 text-apoio font-bold text-acao">Cadastrar novo produto</summary>
            <div className="p-4 pt-1">
              <FormProduto acao={criarProduto} modulos={listaModulos} textoBotao="Criar produto" />
            </div>
          </details>
        </Secao>

        <Secao titulo="Webhooks do checkout" descricao="Cole a URL e a chave na plataforma. Compra aprovada libera o acesso; reembolso, chargeback ou cancelamento pausa.">
          <div className="grid gap-4 lg:grid-cols-3">
            {PLATAFORMAS.map((pl) => (
              <div key={pl} className="min-w-0 space-y-3 rounded-botao border border-linha p-4">
                <h3 className="font-sans text-corpo font-bold">{NOME[pl]}</h3>
                <CampoCopiar rotulo="URL do webhook" valor={`${base}/api/webhooks/${pl}`} />
                <CampoCopiar rotulo="Chave secreta" valor={cfg.segredos[pl]} oculto />
                <p className="text-legenda text-suave">
                  A chave vai no cabeçalho <code>{CABECALHO[pl]}</code> ou no fim da URL, assim: <code>?token=CHAVE</code>
                </p>
                <BotaoAcao
                  acao={gerarSegredo.bind(null, pl)}
                  confirmar={cfg.segredos[pl] ? "Gerar uma chave nova? A antiga para de funcionar na hora." : undefined}
                  variante="neutro"
                  tamanho="pequeno"
                >
                  Gerar chave nova
                </BotaoAcao>
              </div>
            ))}
          </div>
        </Secao>

        <Secao titulo="Webhooks recebidos" descricao="Os 60 mais recentes. Cada transação só é processada uma vez.">
          <nav aria-label="Filtrar por status" className="mb-3 flex flex-wrap gap-2">
            {FILTROS.map((s) => (
              <Link
                key={s || "todos"}
                href={s ? `/admin/produtos?status=${s}` : "/admin/produtos"}
                aria-current={filtro === s ? "true" : undefined}
                className={cn(
                  "inline-flex h-10 items-center rounded-full border px-4 text-apoio font-bold",
                  filtro === s ? "border-acao bg-acao-clara text-acao-escura" : "border-linha-forte text-suave hover:bg-fundo",
                )}
              >
                {s ? STATUS[s].texto : "Todos"}
              </Link>
            ))}
          </nav>
          {logs.length === 0 ? (
            <EstadoVazio
              icone={<Webhook className="size-6" />}
              titulo={filtro ? "Nenhum webhook com esse status" : "Nenhum webhook chegou ainda"}
              texto="Configure a URL no checkout e faça uma compra de teste. Ela aparece aqui em segundos."
            />
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Quando</Th>
                  <Th>Plataforma</Th>
                  <Th>Evento</Th>
                  <Th>E-mail</Th>
                  <Th>Status</Th>
                  <Th>O que aconteceu</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <Td className="whitespace-nowrap num">{dataHora(l.createdAt)}</Td>
                    <Td>{NOME[l.platform]}</Td>
                    <Td className="max-w-[180px] break-words">{l.event || "sem nome"}</Td>
                    <Td className="max-w-[200px] truncate">{l.email ?? ""}</Td>
                    <Td>
                      <Chip tom={STATUS[l.status]?.tom}>{STATUS[l.status]?.texto ?? l.status}</Chip>
                    </Td>
                    <Td className="min-w-[220px]">
                      <span className="break-words">{l.message}</span>
                      <details>
                        <summary className="inline-flex h-8 items-center text-legenda font-bold text-acao">Ver o que chegou</summary>
                        <pre className="mt-1 max-h-64 max-w-[420px] overflow-auto rounded-botao bg-fundo p-3 text-legenda">{JSON.stringify(l.payload, null, 2)}</pre>
                      </details>
                    </Td>
                    <Td>
                      <BotaoAcao acao={reprocessar.bind(null, l.id)} variante="neutro" tamanho="pequeno">
                        Reprocessar
                      </BotaoAcao>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
        </Secao>
      </div>
    </>
  );
}
