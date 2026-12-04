import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { Eye, Mail, MonitorSmartphone } from "lucide-react";
import { db } from "@/db";
import {
  enrollments,
  lessonProgress,
  lessons,
  milestones,
  products,
  sessions,
  taskSubmissions,
  tasks,
  userMilestones,
  users,
} from "@/db/schema";
import { CabecalhoAdmin, Secao } from "@/components/admin/base";
import { BotaoAcao, BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { CamposAcesso } from "@/components/admin/pessoas/campos-acesso";
import { LinkEntrada } from "@/components/admin/pessoas/copiar";
import { Botao } from "@/components/ui/botao";
import { Campo, Input, Select, Textarea } from "@/components/ui/campo";
import { Avatar, EstadoVazio } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { BarraProgresso } from "@/components/ui/progresso";
import { ehUuid } from "@/lib/admin/pessoas";
import { montarJornada } from "@/lib/jornada";
import { ehEquipe } from "@/lib/permissoes";
import { exigirEquipe, situacaoAcesso } from "@/lib/sessao";
import { dataCompleta, dataHora, haQuanto } from "@/lib/utils";
import {
  adicionarProduto,
  derrubarTodas,
  gerarLinkEntrada,
  marcarAulaFeita,
  mudarMatricula,
  mudarStatusConta,
  reenviarAcesso,
  salvarAnotacoes,
  salvarDados,
  verComoAluna,
} from "../acoes";

export const metadata: Metadata = { title: "Ficha da aluna" };

const ORIGEM = {
  webhook: "Checkout",
  manual: "Criado na mão",
  csv: "Importado por CSV",
} as const;
const ENVIO = {
  enviada: { texto: "Enviada", tom: "andamento" },
  aprovada: { texto: "Aprovada", tom: "concluida" },
  ajuste: { texto: "Ajuste pedido", tom: "pendente" },
} as const;

export default async function FichaAluna({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirEquipe("alunas");
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const [aluna] = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!aluna) notFound();

  const [
    matriculas,
    listaProdutos,
    jornada,
    listaSessoes,
    envios,
    concluidas,
    marcos,
    acesso,
  ] = await Promise.all([
    db
      .select({ m: enrollments, produto: products.name })
      .from(enrollments)
      .innerJoin(products, eq(products.id, enrollments.productId))
      .where(eq(enrollments.userId, id))
      .orderBy(asc(enrollments.createdAt)),
    db
      .select({ id: products.id, name: products.name })
      .from(products)
      .orderBy(asc(products.createdAt)),
    montarJornada(aluna),
    db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, id))
      .orderBy(desc(sessions.createdAt))
      .limit(30),
    db
      .select({
        e: taskSubmissions,
        titulo: tasks.title,
        precisa: tasks.needsApproval,
      })
      .from(taskSubmissions)
      .innerJoin(tasks, eq(tasks.id, taskSubmissions.taskId))
      .where(eq(taskSubmissions.userId, id))
      .orderBy(desc(taskSubmissions.updatedAt)),
    db
      .select({
        quando: lessonProgress.completedAt,
        numero: lessons.number,
        titulo: lessons.title,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .where(eq(lessonProgress.userId, id))
      .orderBy(desc(lessonProgress.completedAt))
      .limit(60),
    db
      .select({ quando: userMilestones.earnedAt, nome: milestones.name })
      .from(userMilestones)
      .innerJoin(milestones, eq(milestones.id, userMilestones.milestoneId))
      .where(eq(userMilestones.userId, id)),
    situacaoAcesso(aluna),
  ]);

  const agora = new Date();
  const sessoesAtivas = listaSessoes.filter(
    (s) => !s.revokedAt && s.expiresAt > agora,
  );
  const produtosQueFaltam = listaProdutos.filter(
    (p) => !matriculas.some((m) => m.m.productId === p.id),
  );
  const aulasAbertas = jornada.modulos.flatMap((m) =>
    m.aulas
      .filter((a) => a.estado !== "concluida")
      .map((a) => ({ id: a.id, texto: `${a.number} · ${a.title}` })),
  );
  const equipe = ehEquipe(aluna.role);

  const linhaDoTempo = [
    ...matriculas.map((m) => ({
      quando: m.m.createdAt,
      texto: `Acesso liberado: ${m.produto}`,
      tipo: "Acesso",
    })),
    ...listaSessoes.map((s) => ({
      quando: s.createdAt,
      texto: `Entrou pelo ${s.device}${s.city ? ` · ${s.city}` : ""}`,
      tipo: "Entrada",
    })),
    ...concluidas
      .filter((c) => c.quando)
      .map((c) => ({
        quando: c.quando as Date,
        texto: `Concluiu a aula ${c.numero} · ${c.titulo}`,
        tipo: "Aula",
      })),
    ...envios.map((e) => ({
      quando: e.e.createdAt,
      texto: `Enviou a tarefa "${e.titulo}"`,
      tipo: "Tarefa",
    })),
    ...marcos.map((m) => ({
      quando: m.quando,
      texto: `Conquistou o selo ${m.nome}`,
      tipo: "Marco",
    })),
  ]
    .sort((a, b) => b.quando.getTime() - a.quando.getTime())
    .slice(0, 40);

  const itemTempo = (l: (typeof linhaDoTempo)[number], i: number) => (
    <li key={i} className="flex gap-3">
      <span className="mt-2 size-2 shrink-0 rounded-full bg-acao" aria-hidden />
      <div className="min-w-0">
        <p className="break-words text-apoio">{l.texto}</p>
        <p className="text-legenda text-suave">
          {l.tipo} · {dataHora(l.quando)}
        </p>
      </div>
    </li>
  );

  const acoes = (
    <div className="flex flex-col gap-2">
      <BotaoAcao
        acao={reenviarAcesso.bind(null, id)}
        variante="neutro"
        tamanho="medio"
        largura="total"
      >
        <Mail className="size-5" />
        Reenviar e-mail de acesso
      </BotaoAcao>
      {!equipe ? <LinkEntrada gerar={gerarLinkEntrada.bind(null, id)} /> : null}
      {!equipe ? (
        <form action={verComoAluna.bind(null, id)}>
          <Botao
            type="submit"
            variante="neutro"
            tamanho="medio"
            largura="total"
          >
            <Eye className="size-5" />
            Ver como a aluna
          </Botao>
        </form>
      ) : null}
      {!equipe ? (
        aluna.status === "pausada" ? (
          <BotaoAcao
            acao={mudarStatusConta.bind(null, id, false)}
            variante="secundario"
            tamanho="medio"
            largura="total"
          >
            Reativar a conta
          </BotaoAcao>
        ) : (
          <BotaoAcao
            acao={mudarStatusConta.bind(null, id, true)}
            confirmar="Pausar a conta inteira? Ela perde o acesso a tudo na hora."
            variante="perigo"
            tamanho="medio"
            largura="total"
          >
            Pausar a conta inteira
          </BotaoAcao>
        )
      ) : null}
    </div>
  );

  return (
    <>
      <CabecalhoAdmin
        titulo={aluna.name || aluna.email}
        descricao={aluna.email}
        voltar={{ href: "/admin/alunas", texto: "Alunas" }}
      >
        <Chip
          tom={
            acesso === "ativo"
              ? "andamento"
              : acesso === "pausado"
                ? "pendente"
                : "trancada"
          }
        >
          {acesso === "ativo"
            ? "Acesso ativo"
            : acesso === "pausado"
              ? "Acesso pausado"
              : "Sem acesso"}
        </Chip>
        {equipe ? <Chip>Equipe</Chip> : null}
      </CabecalhoAdmin>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <div className="min-w-0 space-y-4 lg:space-y-6">
          <Secao>
            <div className="flex items-center gap-4">
              <Avatar
                nome={aluna.name || aluna.email}
                foto={aluna.photoUrl}
                tamanho={56}
              />
              <div className="min-w-0 flex-1">
                <p className="text-apoio text-suave">
                  Jornada:{" "}
                  <strong className="text-texto num">{jornada.percent}%</strong>{" "}
                  · {jornada.aulasFeitas} de {jornada.totalAulas} aulas · última
                  atividade {haQuanto(aluna.lastSeenAt)}
                </p>
                <BarraProgresso
                  valor={jornada.percent}
                  className="mt-2"
                  rotulo="Progresso da jornada"
                />
                {jornada.continuar ? (
                  <p className="mt-2 truncate text-apoio text-suave">
                    Parou em:{" "}
                    <strong className="text-texto">
                      {jornada.continuar.aula.number} ·{" "}
                      {jornada.continuar.aula.title}
                    </strong>
                  </p>
                ) : null}
              </div>
            </div>
          </Secao>

          <Secao titulo="Ações" className="lg:hidden">
            {acoes}
          </Secao>

          <Secao
            titulo="Dados da compra"
            descricao="Cada produto que ela tem, de onde veio e até quando vale."
          >
            {matriculas.length === 0 ? (
              <EstadoVazio
                titulo="Sem nenhum acesso"
                texto="Libere um produto aqui embaixo pra ela conseguir entrar."
              />
            ) : (
              <ul className="divide-y divide-linha">
                {matriculas.map(({ m, produto }) => {
                  const vencido = !!m.endsAt && m.endsAt < agora;
                  return (
                    <li key={m.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 flex-1 font-bold">{produto}</p>
                        <Chip
                          tom={
                            m.status === "pausado"
                              ? "pendente"
                              : vencido
                                ? "trancada"
                                : "andamento"
                          }
                        >
                          {m.status === "pausado"
                            ? "Pausado"
                            : vencido
                              ? "Vencido"
                              : "Ativo"}
                        </Chip>
                      </div>
                      <p className="mt-1 text-apoio text-suave">
                        {ORIGEM[m.source]} · início {dataCompleta(m.startsAt)} ·{" "}
                        {m.endsAt
                          ? `vale até ${dataCompleta(m.endsAt)}`
                          : "vitalício"}
                        {m.transactionId
                          ? ` · transação ${m.transactionId}`
                          : ""}
                        {m.pausedReason ? ` · motivo: ${m.pausedReason}` : ""}
                      </p>
                      <details className="mt-1">
                        <summary className="inline-flex h-10 items-center text-apoio font-bold text-acao">
                          Estender, pausar ou reativar
                        </summary>
                        <div className="mt-2 grid gap-3 rounded-botao bg-fundo p-3 sm:grid-cols-2">
                          <FormAcao
                            acao={mudarMatricula.bind(null, m.id)}
                            className="space-y-3"
                          >
                            <input type="hidden" name="op" value="validade" />
                            <CamposAcesso
                              produtos={[]}
                              prefixo={`m-${m.id}`}
                              semProduto
                            />
                            <BotaoEnviar
                              variante="secundario"
                              tamanho="medio"
                              largura="total"
                            >
                              Salvar validade
                            </BotaoEnviar>
                          </FormAcao>
                          <FormAcao
                            acao={mudarMatricula.bind(null, m.id)}
                            className="self-end"
                          >
                            <input
                              type="hidden"
                              name="op"
                              value={
                                m.status === "pausado" ? "reativar" : "pausar"
                              }
                            />
                            <BotaoEnviar
                              variante={
                                m.status === "pausado" ? "secundario" : "perigo"
                              }
                              tamanho="medio"
                              largura="total"
                            >
                              {m.status === "pausado"
                                ? "Reativar este acesso"
                                : "Pausar este acesso"}
                            </BotaoEnviar>
                          </FormAcao>
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ul>
            )}
            {produtosQueFaltam.length > 0 ? (
              <details className="mt-3 border-t border-linha pt-2">
                <summary className="inline-flex h-10 items-center text-apoio font-bold text-acao">
                  Liberar outro produto
                </summary>
                <FormAcao
                  acao={adicionarProduto.bind(null, id)}
                  className="mt-2 grid gap-3 sm:grid-cols-2"
                >
                  <CamposAcesso produtos={produtosQueFaltam} prefixo="ap" />
                  <BotaoEnviar
                    variante="secundario"
                    tamanho="medio"
                    className="self-end"
                  >
                    Liberar produto
                  </BotaoEnviar>
                </FormAcao>
              </details>
            ) : null}
          </Secao>

          <Secao titulo="Progresso por módulo">
            {jornada.modulos.length === 0 ? (
              <EstadoVazio titulo="Sem módulos publicados" />
            ) : (
              <ul className="space-y-3">
                {jornada.modulos.map((m) => (
                  <li key={m.id} className="flex items-center gap-3">
                    <span
                      className="w-9 shrink-0 font-titulo text-corpo font-semibold num"
                      style={{ color: m.cor }}
                    >
                      {m.number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-apoio font-bold">
                          {m.title}
                          {m.extra ? (
                            <span className="ml-1 font-medium text-suave">
                              (trilha extra)
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-legenda text-suave num">
                          {m.aulasFeitas}/{m.totalAulas} · {m.percent}%
                        </span>
                      </div>
                      <BarraProgresso
                        valor={m.percent}
                        semCheck
                        className="mt-1"
                        rotulo={`Módulo ${m.number}`}
                      />
                      {m.trancado && m.motivoTrava ? (
                        <p className="mt-0.5 text-legenda text-suave">
                          Trancado: {m.motivoTrava}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {aulasAbertas.length > 0 ? (
              <FormAcao
                acao={marcarAulaFeita.bind(null, id)}
                className="mt-4 flex flex-col gap-2 border-t border-linha pt-4 sm:flex-row sm:items-end"
              >
                <Campo
                  rotulo="Marcar aula como feita"
                  htmlFor="aulaId"
                  className="min-w-0 flex-1"
                >
                  <Select id="aulaId" name="aulaId" className="h-12 text-apoio">
                    {aulasAbertas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.texto}
                      </option>
                    ))}
                  </Select>
                </Campo>
                <BotaoEnviar variante="secundario" tamanho="medio">
                  Marcar como feita
                </BotaoEnviar>
              </FormAcao>
            ) : null}
          </Secao>

          <Secao titulo="Tarefas enviadas">
            {envios.length === 0 ? (
              <EstadoVazio titulo="Nenhuma tarefa enviada ainda" />
            ) : (
              <ul className="divide-y divide-linha">
                {envios.map(({ e, titulo }) => (
                  <li key={e.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 flex-1 font-bold">{titulo}</p>
                      <Chip tom={ENVIO[e.status].tom}>
                        {ENVIO[e.status].texto}
                      </Chip>
                    </div>
                    {e.answer ? (
                      <p className="mt-1 whitespace-pre-wrap break-words text-apoio">
                        {e.answer}
                      </p>
                    ) : null}
                    {e.fileUrl ? (
                      <a
                        href={e.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex h-8 items-center text-apoio font-bold text-acao hover:underline"
                      >
                        Abrir arquivo enviado
                      </a>
                    ) : null}
                    {e.teamComment ? (
                      <p className="mt-1 text-apoio text-suave">
                        Comentário do time: {e.teamComment}
                      </p>
                    ) : null}
                    <p className="mt-1 text-legenda text-suave">
                      {dataHora(e.updatedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao
            titulo="Linha do tempo"
            descricao="Entradas, aulas, tarefas e marcos, do mais recente pro mais antigo."
          >
            {linhaDoTempo.length === 0 ? (
              <EstadoVazio
                titulo="Nada por aqui ainda"
                texto="Assim que ela entrar pela primeira vez, a história começa a aparecer."
              />
            ) : (
              <>
                <ol className="space-y-3">
                  {linhaDoTempo.slice(0, 12).map(itemTempo)}
                </ol>
                {linhaDoTempo.length > 12 ? (
                  <details className="mt-2">
                    <summary className="inline-flex h-10 items-center text-apoio font-bold text-acao">
                      Ver mais {linhaDoTempo.length - 12}
                    </summary>
                    <ol className="mt-1 space-y-3">
                      {linhaDoTempo.slice(12).map(itemTempo)}
                    </ol>
                  </details>
                ) : null}
              </>
            )}
          </Secao>
        </div>

        <aside className="min-w-0 space-y-4 lg:space-y-6">
          <Secao titulo="Ações" className="hidden lg:block">
            {acoes}
          </Secao>

          <Secao titulo="Dados e etiquetas">
            <FormAcao acao={salvarDados.bind(null, id)} className="space-y-3">
              <Campo rotulo="Nome" htmlFor="nome">
                <Input
                  id="nome"
                  name="nome"
                  defaultValue={aluna.name}
                  className="h-12"
                />
              </Campo>
              <Campo rotulo="Telefone" htmlFor="telefone">
                <Input
                  id="telefone"
                  name="telefone"
                  type="tel"
                  defaultValue={aluna.phone ?? ""}
                  className="h-12"
                />
              </Campo>
              <Campo rotulo="Trilha" htmlFor="trilha">
                <Select
                  id="trilha"
                  name="trilha"
                  defaultValue={aluna.track ?? ""}
                  className="h-12"
                >
                  <option value="">Ainda não escolheu</option>
                  <option value="pago">Pago</option>
                  <option value="organico">Orgânico</option>
                </Select>
              </Campo>
              <Campo
                rotulo="Etiquetas"
                htmlFor="etiquetas"
                ajuda="Separadas por vírgula."
              >
                <Input
                  id="etiquetas"
                  name="etiquetas"
                  defaultValue={aluna.tags.join(", ")}
                  className="h-12"
                  autoComplete="off"
                />
              </Campo>
              <BotaoEnviar
                variante="secundario"
                tamanho="medio"
                largura="total"
              >
                Salvar
              </BotaoEnviar>
            </FormAcao>
          </Secao>

          <Secao titulo="Anotações internas" descricao="Só o time vê.">
            <FormAcao
              acao={salvarAnotacoes.bind(null, id)}
              className="space-y-3"
            >
              <label htmlFor="anotacoes" className="sr-only">
                Anotações internas
              </label>
              <Textarea
                id="anotacoes"
                name="anotacoes"
                rows={5}
                defaultValue={aluna.teamNotes}
                placeholder="Ex.: pediu ajuda com a conta internacional em 12/11."
              />
              <BotaoEnviar
                variante="secundario"
                tamanho="medio"
                largura="total"
              >
                Salvar anotações
              </BotaoEnviar>
            </FormAcao>
          </Secao>

          <Secao
            titulo="Aparelhos e locais"
            descricao={`${sessoesAtivas.length} de 3 aparelhos conectados agora.`}
          >
            {listaSessoes.length === 0 ? (
              <EstadoVazio titulo="Ela ainda não entrou" />
            ) : (
              <ul className="divide-y divide-linha">
                {listaSessoes.slice(0, 12).map((s) => {
                  const ativa = !s.revokedAt && s.expiresAt > agora;
                  return (
                    <li
                      key={s.id}
                      className="flex items-start gap-3 py-2.5 first:pt-0"
                    >
                      <MonitorSmartphone
                        className={`mt-0.5 size-5 shrink-0 ${ativa ? "text-acao" : "text-suave/60"}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-apoio font-bold">
                          {s.device}
                        </p>
                        <p className="break-words text-legenda text-suave">
                          {[s.city, s.ip].filter(Boolean).join(" · ") ||
                            "Local não informado"}
                        </p>
                        <p className="text-legenda text-suave">
                          {ativa
                            ? `Conectado · usado ${haQuanto(s.lastUsedAt)}`
                            : `Desconectado · entrou em ${dataHora(s.createdAt)}`}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {sessoesAtivas.length > 0 ? (
              <BotaoAcao
                acao={derrubarTodas.bind(null, id)}
                confirmar="Derrubar todas as sessões? Ela vai precisar digitar o e-mail de novo em todos os aparelhos."
                variante="perigo"
                tamanho="medio"
                largura="total"
                className="mt-3"
              >
                Derrubar todas as sessões
              </BotaoAcao>
            ) : null}
          </Secao>
        </aside>
      </div>
    </>
  );
}
