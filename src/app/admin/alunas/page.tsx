import type { Metadata } from "next";
import Link from "next/link";
import { asc, ne, sql } from "drizzle-orm";
import { Download, Users } from "lucide-react";
import { db } from "@/db";
import { modules, products, users } from "@/db/schema";
import { CabecalhoAdmin } from "@/components/admin/base";
import { NovaAluna } from "@/components/admin/pessoas/nova-aluna";
import { TabelaAlunas } from "@/components/admin/pessoas/tabela-alunas";
import { Botao } from "@/components/ui/botao";
import { Input, Select } from "@/components/ui/campo";
import { EstadoVazio } from "@/components/ui/card";
import { POR_PAGINA, buscarAlunas, filtrosParaQuery, lerFiltros } from "@/lib/admin/pessoas";
import { exigirEquipe } from "@/lib/sessao";
import { diasDesde, plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Alunas" };

export default async function PaginaAlunas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirEquipe("alunas");
  const f = lerFiltros(await searchParams);
  const [{ linhas, total }, listaProdutos, etiquetas, listaModulos] = await Promise.all([
    buscarAlunas(f),
    db.select({ id: products.id, name: products.name }).from(products).orderBy(asc(products.createdAt)),
    db.execute<{ tag: string }>(sql`select distinct unnest(${users.tags}) as tag from ${users} order by 1 limit 200`),
    db.select({ id: modules.id, number: modules.number, title: modules.title }).from(modules).where(ne(modules.status, "rascunho")).orderBy(asc(modules.sort)),
  ]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const temFiltro = !!filtrosParaQuery(f);
  const sel = "h-12 text-apoio";

  return (
    <>
      <CabecalhoAdmin titulo="Alunas" descricao={`${plural(total, "aluna", "alunas")}${temFiltro ? " com esse filtro" : ""}`}>
        <Botao asChild variante="neutro" tamanho="medio">
          <a href={`/admin/alunas/exportar?${filtrosParaQuery(f)}`} download>
            <Download className="size-5" />
            Exportar CSV
          </a>
        </Botao>
        <NovaAluna produtos={listaProdutos} />
      </CabecalhoAdmin>

      <form method="get" className="mb-4 rounded-card border border-linha bg-superficie p-3">
        <div className="flex gap-2">
          <label htmlFor="q" className="sr-only">
            Buscar por nome ou e-mail
          </label>
          <Input id="q" name="q" type="search" defaultValue={f.q ?? ""} placeholder="Buscar por nome ou e-mail" className="h-12" />
          <Botao type="submit" tamanho="medio">
            Filtrar
          </Botao>
        </div>
        <details className="mt-2 group" open={temFiltro && !(f.q && filtrosParaQuery({ ...f, q: undefined }) === "")}>
          <summary className="flex h-10 items-center text-apoio font-bold text-acao">Mais filtros</summary>
          <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Select name="produto" defaultValue={f.produto ?? ""} aria-label="Produto" className={sel}>
              <option value="">Todos os produtos</option>
              {listaProdutos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Select name="status" defaultValue={f.status ?? ""} aria-label="Status do acesso" className={sel}>
              <option value="">Qualquer acesso</option>
              <option value="ativo">Acesso ativo</option>
              <option value="pausado">Acesso pausado ou vencido</option>
              <option value="sem_acesso">Sem acesso</option>
            </Select>
            <Select name="trilha" defaultValue={f.trilha ?? ""} aria-label="Trilha" className={sel}>
              <option value="">Qualquer trilha</option>
              <option value="pago">Trilha Pago</option>
              <option value="organico">Trilha Orgânico</option>
              <option value="nenhuma">Ainda não escolheu</option>
            </Select>
            <Select name="progresso" defaultValue={f.progresso ?? ""} aria-label="Progresso" className={sel}>
              <option value="">Qualquer progresso</option>
              <option value="0">Não começou (0%)</option>
              <option value="1-49">De 1% a 49%</option>
              <option value="50-99">De 50% a 99%</option>
              <option value="100">Concluiu (100%)</option>
            </Select>
            <Select name="atividade" defaultValue={f.atividade ?? ""} aria-label="Última atividade" className={sel}>
              <option value="">Qualquer atividade</option>
              <option value="7">Ativa nos últimos 7 dias</option>
              <option value="30">Ativa nos últimos 30 dias</option>
              <option value="parada7">Parada há 7+ dias</option>
              <option value="parada14">Parada há 14+ dias</option>
              <option value="nunca">Nunca entrou</option>
            </Select>
            <Select name="etiqueta" defaultValue={f.etiqueta ?? ""} aria-label="Etiqueta" className={sel}>
              <option value="">Qualquer etiqueta</option>
              {etiquetas.map((e) => (
                <option key={e.tag} value={e.tag}>
                  {e.tag}
                </option>
              ))}
            </Select>
            <Select name="modulo" defaultValue={f.modulo ?? ""} aria-label="Chegou no módulo" className={sel}>
              <option value="">Chegou em qualquer módulo</option>
              {listaModulos.map((m) => (
                <option key={m.id} value={m.id}>
                  Chegou no {m.number} · {m.title}
                </option>
              ))}
            </Select>
            <div className="flex flex-wrap items-center gap-x-4 px-1">
              {(
                [
                  ["risco", "Em risco", f.risco],
                  ["novas", "Novas na semana", f.novas],
                  ["venda", "Primeira venda", f.venda],
                ] as const
              ).map(([nome, texto, ligado]) => (
                <label key={nome} className="flex h-12 items-center gap-2 text-apoio font-medium">
                  <input type="checkbox" name={nome} value="1" defaultChecked={ligado} className="size-5 accent-acao" />
                  {texto}
                </label>
              ))}
            </div>
          </div>
          {temFiltro ? (
            <Link href="/admin/alunas" className="mt-1 inline-flex h-10 items-center text-apoio font-bold text-acao hover:underline">
              Limpar filtros
            </Link>
          ) : null}
        </details>
      </form>

      {linhas.length === 0 ? (
        <EstadoVazio
          icone={<Users className="size-6" />}
          titulo={temFiltro ? "Ninguém com esse filtro" : "Ainda não tem aluna"}
          texto={temFiltro ? "Tira um dos filtros ou confere a busca." : "Quando uma compra cair pelo webhook ela aparece aqui. Você também pode criar um acesso na mão em Nova aluna."}
        />
      ) : (
        <TabelaAlunas
          linhas={linhas.map((l) => ({
            id: l.id,
            name: l.name,
            email: l.email,
            track: l.track,
            tags: l.tags,
            lastSeenAt: l.lastSeenAt?.toISOString() ?? null,
            acesso: l.acesso,
            produtos: l.produtos,
            percent: l.percent,
            emRisco: l.acesso === "ativo" && diasDesde(l.lastSeenAt ?? l.createdAt) >= 7,
          }))}
        />
      )}

      {paginas > 1 ? (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-3">
          {f.pagina > 1 ? (
            <Botao asChild variante="neutro" tamanho="medio">
              <Link href={`/admin/alunas?${filtrosParaQuery(f, { pagina: f.pagina - 1 })}`}>Anterior</Link>
            </Botao>
          ) : (
            <span />
          )}
          <span className="text-apoio text-suave num">
            Página {f.pagina} de {paginas}
          </span>
          {f.pagina < paginas ? (
            <Botao asChild variante="neutro" tamanho="medio">
              <Link href={`/admin/alunas?${filtrosParaQuery(f, { pagina: f.pagina + 1 })}`}>Próxima</Link>
            </Botao>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </>
  );
}
