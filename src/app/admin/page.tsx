import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { ShieldAlert } from "lucide-react";
import { db } from "@/db";
import { modules, phases, taskSubmissions, tasks, users } from "@/db/schema";
import { CabecalhoAdmin, Indicador, Secao } from "@/components/admin/base";
import { EstadoVazio } from "@/components/ui/card";
import { sqlAcesso, sqlEmRisco } from "@/lib/admin/pessoas";
import { pode } from "@/lib/permissoes";
import { exigirEquipe } from "@/lib/sessao";
import { plural, primeiroNome } from "@/lib/utils";

export const metadata: Metadata = { title: "Visão geral" };

export default async function VisaoGeral({ searchParams }: { searchParams: Promise<{ "sem-permissao"?: string }> }) {
  const eu = await exigirEquipe("visao");
  const sp = await searchParams;
  const veAlunas = pode(eu.role, "alunas");

  const [[n], [fila], [vendas], funil, suspeitas] = await Promise.all([
    db
      .select({
        ativas: sql<number>`count(*) filter (where ${sqlAcesso} = 'ativo')::int`,
        novas: sql<number>`count(*) filter (where ${users.createdAt} > now() - interval '7 days')::int`,
        ativas7: sql<number>`count(*) filter (where ${users.lastSeenAt} > now() - interval '7 days')::int`,
        risco: sql<number>`count(*) filter (where ${sqlEmRisco})::int`,
      })
      .from(users)
      .where(eq(users.role, "aluna")),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(taskSubmissions)
      .innerJoin(tasks, eq(tasks.id, taskSubmissions.taskId))
      .where(and(eq(taskSubmissions.status, "enviada"), eq(tasks.needsApproval, true))),
    db.execute<{ n: number }>(sql`
      select count(distinct ts.user_id)::int as n
      from task_submissions ts
      join tasks t on t.id = ts.task_id
      join milestones m on m.id = t.milestone_id
      where ts.status = 'aprovada' and m.key = 'primeira_venda'`),
    db
      .select({
        id: modules.id,
        number: modules.number,
        title: modules.title,
        cor: phases.color,
        chegaram: sql<number>`(
          select count(distinct lp.user_id)::int
          from lesson_progress lp
          join lessons l on l.id = lp.lesson_id
          join users u on u.id = lp.user_id
          where l.module_id = ${modules.id} and u.role = 'aluna')`,
      })
      .from(modules)
      .innerJoin(phases, eq(phases.id, modules.phaseId))
      .where(and(eq(modules.track, "nucleo"), ne(modules.status, "rascunho")))
      .orderBy(asc(phases.sort), asc(modules.sort)),
    db.execute<{ id: string; name: string; email: string; ips: number }>(sql`
      select u.id, u.name, u.email, count(distinct s.ip)::int as ips
      from sessions s join users u on u.id = s.user_id
      where s.created_at > now() - interval '7 days' and s.ip is not null and u.role = 'aluna'
      group by u.id, u.name, u.email
      having count(distinct s.ip) >= 4
      order by ips desc limit 20`),
  ]);

  const maior = Math.max(1, ...funil.map((f) => f.chegaram));
  const lista = (q: string) => (veAlunas ? `/admin/alunas?${q}` : undefined);

  return (
    <>
      <CabecalhoAdmin titulo={`Oi, ${primeiroNome(eu.name) === "aluna" ? "time" : primeiroNome(eu.name)}`} descricao="Quem está andando, onde travam e o que precisa de você agora." />

      {sp["sem-permissao"] ? (
        <p role="alert" className="mb-4 rounded-botao bg-alerta-clara px-4 py-3 text-apoio font-medium text-alerta">
          Seu papel não abre essa parte do admin. Se precisar, peça pro dono mudar seu papel em Equipe.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Indicador rotulo="Alunas ativas" valor={n.ativas} href={lista("status=ativo")} ajuda="com acesso liberado" />
        <Indicador rotulo="Novas na semana" valor={n.novas} href={lista("novas=1")} ajuda="últimos 7 dias" />
        <Indicador rotulo="Ativas em 7 dias" valor={n.ativas7} href={lista("atividade=7")} ajuda="abriram a área" />
        <Indicador
          rotulo="Tarefas pra revisar"
          valor={fila.n}
          href="/admin/tarefas?aba=revisao"
          tom={fila.n > 0 ? "alerta" : "normal"}
          ajuda={fila.n > 0 ? "esperando o time" : "tudo em dia"}
        />
        <Indicador rotulo="Em risco" valor={n.risco} href={lista("risco=1")} tom={n.risco > 0 ? "alerta" : "normal"} ajuda="paradas há 7+ dias" />
        <Indicador rotulo="Primeiras vendas" valor={vendas?.n ?? 0} href={lista("venda=1")} tom="conquista" ajuda="aprovadas pelo time" />
      </div>

      {suspeitas.length > 0 ? (
        <Secao className="mt-6 border-alerta/40" titulo="Alerta de segurança" descricao="E-mails que entraram de 4 ou mais lugares diferentes nos últimos 7 dias. Pode ser acesso compartilhado.">
          <ul className="divide-y divide-linha">
            {suspeitas.map((s) => (
              <li key={s.id} className="flex min-h-12 items-center gap-3 py-2">
                <ShieldAlert className="size-5 shrink-0 text-alerta" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{s.name || s.email}</span>
                  <span className="block truncate text-legenda text-suave">{s.email}</span>
                </span>
                <span className="shrink-0 text-apoio num">{s.ips} lugares</span>
                {veAlunas ? (
                  <Link href={`/admin/alunas/${s.id}`} className="shrink-0 text-apoio font-bold text-acao hover:underline">
                    Abrir ficha
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}

      <Secao className="mt-6" titulo="Onde travam" descricao="Quantas alunas chegaram em cada módulo do núcleo. A queda entre uma barra e a próxima mostra onde elas param.">
        {funil.length === 0 ? (
          <EstadoVazio titulo="Ainda não tem módulo publicado" texto="Quando você publicar os módulos em Conteúdo, o caminho das alunas aparece aqui." />
        ) : (
          <ol className="space-y-2">
            {funil.map((f, i) => {
              const anterior = i > 0 ? funil[i - 1].chegaram : null;
              const queda = anterior && anterior > 0 ? Math.round(((anterior - f.chegaram) / anterior) * 100) : 0;
              const linha = (
                <>
                  <span className="w-8 shrink-0 font-titulo text-subtitulo font-semibold num">{f.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-apoio font-bold">{f.title}</span>
                      <span className="shrink-0 text-apoio num">
                        {plural(f.chegaram, "aluna", "alunas")}
                        {queda > 0 ? <span className="ml-2 text-legenda font-bold text-alerta">-{queda}%</span> : null}
                      </span>
                    </span>
                    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-linha">
                      <span className="block h-full rounded-full animate-encher" style={{ width: `${Math.round((f.chegaram / maior) * 100)}%`, background: f.cor }} />
                    </span>
                  </span>
                </>
              );
              return (
                <li key={f.id}>
                  {veAlunas ? (
                    <Link href={`/admin/alunas?modulo=${f.id}`} className="flex min-h-12 items-center gap-3 rounded-botao px-2 py-1.5 hover:bg-fundo">
                      {linha}
                    </Link>
                  ) : (
                    <div className="flex min-h-12 items-center gap-3 px-2 py-1.5">{linha}</div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Secao>
    </>
  );
}
