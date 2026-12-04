import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, users } from "@/db/schema";
import { CabecalhoAdmin, Secao, Tabela, Td, Th } from "@/components/admin/base";
import { BotaoAcao, BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { PapelMembro } from "@/components/admin/pessoas/papel-membro";
import { Botao } from "@/components/ui/botao";
import { Campo, Input, Select } from "@/components/ui/campo";
import { Avatar, EstadoVazio } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DESCRICAO_PAPEL, NOME_PAPEL } from "@/lib/permissoes";
import { exigirEquipe } from "@/lib/sessao";
import { dataHora, haQuanto } from "@/lib/utils";
import { convidar, mudarPapel, reenviarConvite, removerDoTime } from "./acoes";

export const metadata: Metadata = { title: "Equipe" };

const POR_PAGINA = 40;

export default async function PaginaEquipe({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const eu = await exigirEquipe("equipe");
  const pagina = Math.max(1, Number((await searchParams).pagina) || 1);
  const [time, acoes, [{ total }]] = await Promise.all([
    db.select().from(users).where(ne(users.role, "aluna")).orderBy(asc(users.createdAt)),
    db
      .select({ a: auditLog, nome: users.name, email: users.email })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.actorId))
      .orderBy(desc(auditLog.createdAt))
      .limit(POR_PAGINA)
      .offset((pagina - 1) * POR_PAGINA),
    db.select({ total: sql<number>`count(*)::int` }).from(auditLog),
  ]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  return (
    <>
      <CabecalhoAdmin titulo="Equipe" descricao="Quem é do time, o que cada papel pode fazer e o registro de tudo que foi feito." />

      <div className="space-y-4 lg:space-y-6">
        <Secao titulo="Pessoas do time">
          <ul className="divide-y divide-linha">
            {time.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar nome={p.name || p.email} foto={p.photoUrl} tamanho={44} />
                  <div className="min-w-0">
                    <p className="truncate font-bold">
                      {p.name || "Sem nome"} {p.id === eu.id ? <span className="font-medium text-suave">(você)</span> : null}
                    </p>
                    <p className="truncate text-legenda text-suave">{p.email}</p>
                    <p className="text-legenda text-suave">
                      {p.passwordHash ? `Último acesso ${haQuanto(p.lastSeenAt)}` : null}
                      {!p.passwordHash ? <Chip tom="pendente">Ainda não criou a senha</Chip> : null}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PapelMembro acao={mudarPapel.bind(null, p.id)} papel={p.role} nome={p.name || p.email} />
                  <BotaoAcao acao={reenviarConvite.bind(null, p.id)} variante="neutro" tamanho="pequeno">
                    {p.passwordHash ? "Mandar link de senha" : "Reenviar convite"}
                  </BotaoAcao>
                  {p.id !== eu.id ? (
                    <BotaoAcao acao={removerDoTime.bind(null, p.id)} confirmar={`Tirar ${p.name || p.email} do time?`} variante="perigo" tamanho="pequeno">
                      Remover
                    </BotaoAcao>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </Secao>

        <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
          <Secao titulo="Convidar" descricao="A pessoa recebe um e-mail pra criar a senha da equipe.">
            <FormAcao acao={convidar} limparAoConcluir className="space-y-3">
              <Campo rotulo="Nome" htmlFor="c-nome">
                <Input id="c-nome" name="nome" className="h-12" autoComplete="off" />
              </Campo>
              <Campo rotulo="E-mail" htmlFor="c-email">
                <Input id="c-email" name="email" type="email" inputMode="email" autoCapitalize="none" required className="h-12" autoComplete="off" />
              </Campo>
              <Campo rotulo="Papel" htmlFor="c-papel">
                <Select id="c-papel" name="papel" defaultValue="suporte" className="h-12">
                  <option value="suporte">Suporte</option>
                  <option value="editor">Editor</option>
                  <option value="admin">Admin</option>
                  <option value="dono">Dono</option>
                </Select>
              </Campo>
              <BotaoEnviar tamanho="medio" largura="celular">
                Mandar convite
              </BotaoEnviar>
            </FormAcao>
          </Secao>

          <Secao titulo="O que cada papel faz">
            <dl className="space-y-3">
              {(["dono", "admin", "editor", "suporte"] as const).map((p) => (
                <div key={p}>
                  <dt className="font-bold">{NOME_PAPEL[p]}</dt>
                  <dd className="text-apoio text-suave">{DESCRICAO_PAPEL[p]}</dd>
                </div>
              ))}
            </dl>
          </Secao>
        </div>

        <Secao titulo="Registro de ações" descricao="Tudo que o time faz no admin fica guardado aqui.">
          {acoes.length === 0 ? (
            <EstadoVazio titulo="Nenhuma ação registrada ainda" texto="Assim que alguém do time criar um acesso, editar uma aula ou revisar uma tarefa, aparece aqui." />
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <Th>Quando</Th>
                  <Th>Quem</Th>
                  <Th>O que fez</Th>
                  <Th>Detalhe</Th>
                </tr>
              </thead>
              <tbody>
                {acoes.map(({ a, nome, email }) => (
                  <tr key={a.id}>
                    <Td className="whitespace-nowrap num">{dataHora(a.createdAt)}</Td>
                    <Td className="max-w-[180px] truncate">{nome || email || "Sistema"}</Td>
                    <Td>{a.action}</Td>
                    <Td className="max-w-[320px] break-words text-suave">{a.detail}</Td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
          {paginas > 1 ? (
            <nav aria-label="Páginas do registro" className="mt-4 flex items-center justify-between gap-3">
              {pagina > 1 ? (
                <Botao asChild variante="neutro" tamanho="pequeno">
                  <Link href={`/admin/equipe?pagina=${pagina - 1}`}>Mais recentes</Link>
                </Botao>
              ) : (
                <span />
              )}
              <span className="text-apoio text-suave num">
                Página {pagina} de {paginas}
              </span>
              {pagina < paginas ? (
                <Botao asChild variante="neutro" tamanho="pequeno">
                  <Link href={`/admin/equipe?pagina=${pagina + 1}`}>Mais antigas</Link>
                </Botao>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </Secao>
      </div>
    </>
  );
}
