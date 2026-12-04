import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { CabecalhoAdmin, Secao } from "@/components/admin/base";
import { ListaAutomacoes, UltimosEmails } from "@/components/admin/conteudo/automacoes";
import { db } from "@/db";
import { automations, emailLog } from "@/db/schema";
import { AUTOMACOES_PADRAO } from "@/lib/automacoes-padrao";
import { exigirEquipe } from "@/lib/sessao";

export const metadata: Metadata = { title: "Automações" };

export default async function PaginaAutomacoes() {
  await exigirEquipe("automacoes");
  let lista = await db.select().from(automations);
  const faltam = AUTOMACOES_PADRAO.filter((p) => !lista.some((a) => a.key === p.key));
  if (faltam.length) {
    await db.insert(automations).values(faltam).onConflictDoNothing();
    lista = await db.select().from(automations);
  }
  const ordem = new Map(AUTOMACOES_PADRAO.map((p, i) => [p.key as string, i]));
  lista.sort((a, b) => (ordem.get(a.key) ?? 99) - (ordem.get(b.key) ?? 99));
  const emails = await db.select().from(emailLog).orderBy(desc(emailLog.createdAt)).limit(50);
  const comChave = !!process.env.RESEND_API_KEY;

  return (
    <>
      <CabecalhoAdmin titulo="Automações" descricao="E-mails que saem sozinhos. Ligue, desligue e edite o texto de cada um." />
      {!comChave ? (
        <p className="mb-5 rounded-botao bg-conquista-clara px-4 py-3 text-apoio text-conquista-escura">
          O envio de e-mail ainda não está configurado (falta a chave do Resend). Por enquanto os e-mails ficam só gravados aqui embaixo como &quot;Simulado&quot;.
        </p>
      ) : null}
      <ListaAutomacoes
        automacoes={lista.map((a) => {
          const p = AUTOMACOES_PADRAO.find((x) => x.key === a.key);
          return { id: a.id, key: a.key, name: a.name, description: a.description, enabled: a.enabled, subject: a.subject, body: a.body, padrao: p ? { subject: p.subject, body: p.body } : null };
        })}
      />
      <Secao titulo="Últimos e-mails" descricao="Os 50 mais recentes, de automações e avisos. Toque pra ver como chegou." className="mt-6">
        <UltimosEmails emails={emails.map((e) => ({ id: e.id, to: e.to, subject: e.subject, kind: e.kind, status: e.status, error: e.error, quando: e.createdAt.toISOString(), html: e.html }))} />
      </Secao>
    </>
  );
}
