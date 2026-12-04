import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { Award, ChevronRight, Download, LogOut, MessageCircle, NotebookPen, ShoppingBag, Smartphone } from "lucide-react";
import { db } from "@/db";
import { lessons, notes, sessions, wallPosts } from "@/db/schema";
import { EscolherTrilha } from "@/components/aluna/trilha";
import { TituloSecao } from "@/components/aluna/pecas";
import { Selo } from "@/components/selo";
import { Botao } from "@/components/ui/botao";
import { Avatar, Card } from "@/components/ui/card";
import { BarraProgresso } from "@/components/ui/progresso";
import { getConfig } from "@/lib/config";
import { jornadaDe } from "@/lib/jornada";
import { marcosDaAluna } from "@/lib/marcos";
import { exigirAluna } from "@/lib/sessao";
import { cn, dataCompleta, haQuanto, linkWhatsapp, plural } from "@/lib/utils";
import { sairDaConta } from "../acoes";
import { BotaoDesconectar, EditarPerfil, FormMural } from "./pecas-perfil";

export const metadata: Metadata = { title: "Perfil" };

export default async function Perfil() {
  const v = await exigirAluna();
  const u = v.usuario;
  const [cfg, jornada, marcos, minhasNotas, aparelhos, [noMural]] = await Promise.all([
    getConfig(),
    jornadaDe(u),
    marcosDaAluna(u.id),
    db
      .select({ aulaId: notes.lessonId, texto: notes.body, quando: notes.updatedAt, numero: lessons.number, titulo: lessons.title })
      .from(notes)
      .innerJoin(lessons, eq(lessons.id, notes.lessonId))
      .where(eq(notes.userId, u.id))
      .orderBy(desc(notes.updatedAt)),
    db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, u.id), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
      .orderBy(desc(sessions.lastUsedAt)),
    db.select().from(wallPosts).where(eq(wallPosts.userId, u.id)).limit(1),
  ]);
  const conquistados = marcos.filter((m) => m.conquistadoEm).length;
  const vendeu = marcos.some((m) => m.key === "primeira_venda" && m.conquistadoEm);

  return (
    <div className="mx-auto max-w-[760px] space-y-8 px-4 py-6 md:px-8">
      {/* foto, nome, progresso total */}
      <section className="flex items-center gap-4">
        <Avatar nome={u.name} foto={u.photoUrl} tamanho={72} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-titulo">{u.name || "Seu perfil"}</h1>
          <p className="truncate text-apoio text-suave">{u.email}</p>
          <div className="mt-2 flex items-center gap-3">
            <BarraProgresso valor={jornada.percent} rotulo="Progresso da jornada" className="flex-1" />
            <span className="text-apoio font-bold num">{jornada.percent}%</span>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Botao asChild largura="celular">
          <a href={linkWhatsapp(cfg.whatsapp, `Oi! Sou aluna do ${cfg.nome} (${u.email}) e preciso de uma ajuda: `)} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="size-5" />
            Falar com o suporte
          </a>
        </Botao>
        {!v.somenteLeitura ? <EditarPerfil nome={u.name} foto={u.photoUrl} /> : null}
      </div>

      {/* selos */}
      <section aria-labelledby="selos">
        <TituloSecao>
          <span id="selos">
            Selos <span className="font-sans text-apoio font-bold text-suave num">{conquistados} de {marcos.length}</span>
          </span>
        </TituloSecao>
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4 md:grid-cols-7">
          {marcos.map((m) => {
            const conteudo = (
              <>
                <Selo icone={m.badge} conquistado={!!m.conquistadoEm} tamanho={60} />
                <span className={cn("mt-2 text-legenda font-bold leading-tight", !m.conquistadoEm && "text-suave")}>{m.name}</span>
                <span className="mt-0.5 text-[11px] leading-4 text-suave">{m.conquistadoEm ? dataCompleta(m.conquistadoEm) : "Ainda não"}</span>
              </>
            );
            return (
              <li key={m.id}>
                {m.conquistadoEm ? (
                  <a href={`/api/story/${m.key}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center rounded-botao px-1 py-1 text-center hover:bg-linha/60" title="Abrir o card pra compartilhar no story">
                    {conteudo}
                  </a>
                ) : (
                  <div className="flex flex-col items-center px-1 py-1 text-center" title={m.description}>
                    {conteudo}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {conquistados > 0 ? <p className="mt-3 text-legenda text-suave">Toque num selo conquistado pra abrir o card de story.</p> : null}
      </section>

      {/* certificado */}
      <section id="certificado" className="scroll-mt-20">
        <Card className={cn("flex items-center gap-4 p-4 shadow-none", jornada.concluida && "border-conquista bg-conquista-clara")}>
          <span className={cn("grid size-12 shrink-0 place-items-center rounded-full", jornada.concluida ? "bg-conquista text-white" : "bg-linha text-suave")}>
            <Award className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-sans text-corpo font-bold">Certificado</h2>
            <p className="text-apoio text-suave">
              {jornada.concluida
                ? "Você concluiu a jornada. Ele é seu."
                : jornada.trilha
                  ? `Libera quando você concluir o núcleo e a sua trilha. Você está em ${jornada.percent}%.`
                  : "Libera quando você concluir o núcleo e a trilha que escolher."}
            </p>
          </div>
          {jornada.concluida ? (
            <Botao asChild variante="secundario" tamanho="medio">
              <a href="/api/certificado" target="_blank" rel="noopener noreferrer">
                <Download className="size-5" />
                <span className="hidden sm:inline">Baixar PDF</span>
                <span className="sm:hidden">PDF</span>
              </a>
            </Botao>
          ) : null}
        </Card>
      </section>

      {/* trilha */}
      <section>
        <Card className="flex items-center gap-4 p-4 shadow-none">
          <div className="min-w-0 flex-1">
            <h2 className="font-sans text-corpo font-bold">Sua trilha</h2>
            <p className="text-apoio text-suave">
              {jornada.trilha === "pago" ? "Trilha Pago (anúncios)." : jornada.trilha === "organico" ? "Trilha Orgânico (conteúdo)." : "Você ainda não escolheu."} A outra fica como extra.
            </p>
          </div>
          {!v.somenteLeitura ? (
            <EscolherTrilha atual={jornada.trilha}>
              <Botao variante="secundario" tamanho="medio">
                {jornada.trilha ? "Trocar" : "Escolher"}
              </Botao>
            </EscolherTrilha>
          ) : null}
        </Card>
      </section>

      {/* mural */}
      {cfg.muralAtivo && vendeu ? (
        <section id="mural" className="scroll-mt-20">
          <Card className="p-4 shadow-none">
            <div className="flex items-start gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-conquista-clara text-conquista-escura">
                <ShoppingBag className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-sans text-corpo font-bold">Mural de primeiras vendas</h2>
                <p className="text-apoio text-suave">
                  {noMural ? `Você aparece no mural com venda pra ${noMural.country}.` : "Quer aparecer no mural com seu nome, sua foto e o país da venda? Só entra se você quiser."}
                </p>
              </div>
            </div>
            {!v.somenteLeitura ? <FormMural noMural={!!noMural} pais={noMural?.country ?? ""} /> : null}
          </Card>
        </section>
      ) : null}

      {/* anotações por aula */}
      <section aria-labelledby="anotacoes">
        <TituloSecao>
          <span id="anotacoes">Minhas anotações</span>
        </TituloSecao>
        {minhasNotas.length === 0 ? (
          <p className="flex items-center gap-2 rounded-card border border-dashed border-linha-forte px-4 py-4 text-apoio text-suave">
            <NotebookPen className="size-5 shrink-0 text-acao" />
            O que você anotar nas aulas aparece aqui, organizado por aula.
          </p>
        ) : (
          <ul className="space-y-2">
            {minhasNotas.map((n) => (
              <li key={n.aulaId}>
                <Link href={`/aula/${n.aulaId}?aba=anotacoes`} className="flex items-center gap-3 rounded-card border border-linha bg-superficie px-4 py-3 hover:border-acao">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-apoio font-bold">
                      <span className="num">{n.numero}</span> · {n.titulo}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block whitespace-pre-line text-apoio text-suave">{n.texto}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-suave" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* aparelhos conectados */}
      <section aria-labelledby="aparelhos">
        <TituloSecao>
          <span id="aparelhos">Aparelhos conectados</span>
        </TituloSecao>
        <ul className="space-y-2">
          {aparelhos.map((s) => {
            const este = s.id === v.sessao.id && !v.somenteLeitura;
            return (
              <li key={s.id} className="flex min-h-16 items-center gap-3 rounded-card border border-linha bg-superficie px-4 py-2">
                <Smartphone className="size-5 shrink-0 text-suave" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-corpo font-bold">{s.device}</span>
                  <span className="block truncate text-apoio text-suave">
                    {este ? "Este aparelho" : `Usado ${haQuanto(s.lastUsedAt)}`}
                    {s.city ? ` · ${s.city}` : ""}
                  </span>
                </span>
                {!este && !v.somenteLeitura ? <BotaoDesconectar id={s.id} /> : null}
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-legenda text-suave">Dá pra ficar conectada em até {plural(3, "aparelho", "aparelhos")} ao mesmo tempo. Entrando no quarto, o mais antigo sai sozinho.</p>
      </section>

      <section className="flex flex-col gap-1 border-t border-linha pt-4">
        <Link href="/instalar" className="flex h-12 items-center gap-3 text-corpo font-bold text-acao hover:underline">
          <Smartphone className="size-5" />
          Colocar o {cfg.nome} na tela do celular
        </Link>
        {cfg.muralAtivo ? (
          <Link href="/mural" className="flex h-12 items-center gap-3 text-corpo font-bold text-acao hover:underline">
            <ShoppingBag className="size-5" />
            Ver o mural de primeiras vendas
          </Link>
        ) : null}
        <form action={sairDaConta}>
          <button type="submit" className="flex h-12 items-center gap-3 text-corpo font-bold text-suave hover:text-texto">
            <LogOut className="size-5" />
            Sair
          </button>
        </form>
      </section>
    </div>
  );
}
