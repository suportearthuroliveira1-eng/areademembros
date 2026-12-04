"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, type Papel } from "@/db/schema";
import { criarLinkEntrada } from "@/lib/acessos";
import { ehUuid } from "@/lib/admin/pessoas";
import { registrarAcao } from "@/lib/auditoria";
import { getConfig } from "@/lib/config";
import { enviarEmail, layoutEmail, textoParaHtml } from "@/lib/email";
import { DESCRICAO_PAPEL, NOME_PAPEL } from "@/lib/permissoes";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { derrubarSessoes, exigirEquipe } from "@/lib/sessao";
import { emailValido, normalizarEmail, primeiroNome } from "@/lib/utils";

const PAPEIS_TIME: Papel[] = ["dono", "admin", "editor", "suporte"];

async function outrosDonos(menosId: string) {
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(users)
    .where(and(eq(users.role, "dono"), eq(users.status, "ativa"), ne(users.id, menosId)));
  return n;
}

async function mandarConvite(u: { id: string; name: string; email: string; role: Papel }, quemConvidou: string) {
  const cfg = await getConfig();
  const link = await criarLinkEntrada(u.id, { finalidade: "senha", dias: 7 });
  const papel = u.role as Exclude<Papel, "aluna">;
  const html = layoutEmail({
    area: cfg.nome,
    titulo: `Você entrou pro time do ${cfg.nome}`,
    corpoHtml: textoParaHtml(
      `Oi, ${primeiroNome(u.name) === "aluna" ? "tudo bem" : primeiroNome(u.name)}!\n\n${quemConvidou} te convidou pra equipe da área de membros como ${NOME_PAPEL[papel]}. ${DESCRICAO_PAPEL[papel]}\n\nToca no botão pra criar sua senha da equipe. Depois, é só entrar com este e-mail e a senha.\n\nO convite vale por 7 dias.`,
    ),
    botao: { texto: "Criar minha senha", link },
    rodape: `Você recebeu este e-mail porque foi convidada pra equipe do ${cfg.nome}.`,
  });
  return enviarEmail({ para: u.email, assunto: `Seu convite pra equipe do ${cfg.nome}`, html, tipo: "convite_equipe" });
}

export async function convidar(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("equipe");
  const email = normalizarEmail(String(form.get("email") ?? ""));
  const nome = String(form.get("nome") ?? "").trim().slice(0, 120);
  const papel = String(form.get("papel") ?? "") as Papel;
  if (!emailValido(email)) return falha("Confere o e-mail: parece que faltou alguma coisa.");
  if (!PAPEIS_TIME.includes(papel)) return falha("Escolhe o papel dessa pessoa.");

  let [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (u && u.role !== "aluna") return falha("Essa pessoa já é do time. Pra mudar o papel, usa a lista aqui em cima.");
  if (u) {
    [u] = await db.update(users).set({ role: papel, name: u.name || nome, onboardedAt: u.onboardedAt ?? new Date() }).where(eq(users.id, u.id)).returning();
    // quem era aluna e virou time passa a precisar da senha: derruba as sessões antigas
    await derrubarSessoes(u.id);
  } else {
    [u] = await db.insert(users).values({ email, name: nome, role: papel, onboardedAt: new Date() }).returning();
  }
  const envio = await mandarConvite(u, eu.name || eu.email);
  await registrarAcao(eu.id, "Convidou pra equipe", { tipo: "equipe", id: u.id, detalhe: `${email} · ${NOME_PAPEL[papel]}` });
  revalidatePath("/admin/equipe");
  if (envio === "erro") return falha("A pessoa entrou pro time, mas o e-mail do convite não saiu. Confere o remetente em Configurações e reenvia o convite.");
  return ok(envio === "simulado" ? "Pessoa adicionada. O convite ficou gravado (sem Resend configurado ele não sai de verdade)." : "Convite enviado.");
}

export async function reenviarConvite(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("equipe");
  if (!ehUuid(id)) return falha("Não achei essa pessoa.");
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u || u.role === "aluna") return falha("Não achei essa pessoa no time.");
  const envio = await mandarConvite(u, eu.name || eu.email);
  await registrarAcao(eu.id, "Reenviou convite da equipe", { tipo: "equipe", id, detalhe: u.email });
  if (envio === "erro") return falha("O e-mail não saiu. Confere o remetente em Configurações.");
  return ok("Convite reenviado. O link serve pra criar ou trocar a senha.");
}

export async function mudarPapel(id: string, _a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("equipe");
  if (!ehUuid(id)) return falha("Não achei essa pessoa.");
  const papel = String(form.get("papel") ?? "") as Papel;
  if (!PAPEIS_TIME.includes(papel)) return falha("Escolhe um papel válido.");
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u || u.role === "aluna") return falha("Não achei essa pessoa no time.");
  if (u.role === papel) return ok();
  if (u.role === "dono" && (await outrosDonos(u.id)) === 0) {
    return falha("Essa é a única pessoa com papel de Dono. Coloque outra pessoa como Dono antes de mudar.");
  }
  await db.update(users).set({ role: papel }).where(eq(users.id, id));
  await registrarAcao(eu.id, "Mudou papel", { tipo: "equipe", id, detalhe: `${u.email}: ${NOME_PAPEL[u.role]} para ${NOME_PAPEL[papel]}` });
  revalidatePath("/admin/equipe");
  return ok(`Agora ${u.name || u.email} é ${NOME_PAPEL[papel]}.`);
}

export async function removerDoTime(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("equipe");
  if (!ehUuid(id)) return falha("Não achei essa pessoa.");
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u || u.role === "aluna") return falha("Não achei essa pessoa no time.");
  if (u.role === "dono" && (await outrosDonos(u.id)) === 0) {
    return falha("Essa é a única pessoa com papel de Dono. Coloque outra pessoa como Dono antes de remover.");
  }
  await db.update(users).set({ role: "aluna", passwordHash: null }).where(eq(users.id, id));
  await derrubarSessoes(id);
  await registrarAcao(eu.id, "Removeu do time", { tipo: "equipe", id, detalhe: u.email });
  revalidatePath("/admin/equipe");
  return ok(`${u.name || u.email} saiu do time.`);
}
