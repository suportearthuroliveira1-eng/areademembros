"use server";

import { redirect } from "next/navigation";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { loginAttempts, loginTokens, users } from "@/db/schema";
import { ehEquipe } from "@/lib/permissoes";
import { conferirSenha, criarSessao, dadosDoPedido, gerarHashSenha, hashToken, situacaoAcesso } from "@/lib/sessao";
import { emailValido, normalizarEmail, sugerirEmail } from "@/lib/utils";

export type EstadoLogin = {
  etapa: "email" | "senha";
  email: string;
  erro?: "invalido" | "nao_achei" | "limite" | "senha_errada" | "sem_senha" | null;
  sugestao?: string | null;
};

const LIMITE_POR_HORA = 10;

async function passouDoLimite(deviceId: string | null, ip: string | null) {
  const chave = deviceId ? eq(loginAttempts.deviceId, deviceId) : ip ? eq(loginAttempts.ip, ip) : null;
  if (!chave) return false;
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(and(chave, eq(loginAttempts.ok, false), gt(loginAttempts.createdAt, new Date(Date.now() - 60 * 60 * 1000))));
  return n >= LIMITE_POR_HORA;
}

/** Login só com e-mail. Equipe passa por uma senha extra. */
export async function entrar(_anterior: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = normalizarEmail(String(form.get("email") ?? ""));
  const senha = String(form.get("senha") ?? "");
  const { deviceId, ip } = await dadosDoPedido();

  if (!emailValido(email)) return { etapa: "email", email, erro: "invalido" };
  if (await passouDoLimite(deviceId, ip)) return { etapa: "email", email, erro: "limite" };

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) {
    await db.insert(loginAttempts).values({ deviceId, ip, email, ok: false });
    return { etapa: "email", email, erro: "nao_achei", sugestao: sugerirEmail(email) };
  }

  if (ehEquipe(user.role)) {
    if (!form.has("senha")) return { etapa: "senha", email };
    if (!user.passwordHash) return { etapa: "senha", email, erro: "sem_senha" };
    if (!(await conferirSenha(senha, user.passwordHash))) {
      await db.insert(loginAttempts).values({ deviceId, ip, email, ok: false });
      return { etapa: "senha", email, erro: "senha_errada" };
    }
  }

  const situacao = await situacaoAcesso(user);
  if (situacao !== "ativo") redirect("/acesso-pausado");

  await criarSessao(user.id);
  await db.insert(loginAttempts).values({ deviceId, ip, email, ok: true });
  redirect("/continuar");
}

/** Botão "Entrar" do e-mail de boas-vindas: token de uso único. */
export async function entrarComLink(token: string) {
  const [linha] = await db
    .select({ token: loginTokens, user: users })
    .from(loginTokens)
    .innerJoin(users, eq(users.id, loginTokens.userId))
    .where(and(eq(loginTokens.tokenHash, hashToken(token)), isNull(loginTokens.usedAt), gt(loginTokens.expiresAt, new Date())))
    .limit(1);
  if (!linha || linha.token.purpose !== "entrar") redirect("/entrar?link=vencido");
  // Equipe não entra por link: sempre passa pela senha.
  if (ehEquipe(linha.user.role)) redirect("/entrar");
  const situacao = await situacaoAcesso(linha.user);
  if (situacao !== "ativo") redirect("/acesso-pausado");
  await db.update(loginTokens).set({ usedAt: new Date() }).where(eq(loginTokens.id, linha.token.id));
  await criarSessao(linha.user.id);
  redirect("/continuar");
}

export type EstadoSenha = { erro?: string | null };

/** Convite da equipe: cria a senha extra e já entra. */
export async function criarSenha(token: string, _anterior: EstadoSenha, form: FormData): Promise<EstadoSenha> {
  const senha = String(form.get("senha") ?? "");
  if (senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  const [linha] = await db
    .select({ token: loginTokens, user: users })
    .from(loginTokens)
    .innerJoin(users, eq(users.id, loginTokens.userId))
    .where(and(eq(loginTokens.tokenHash, hashToken(token)), isNull(loginTokens.usedAt), gt(loginTokens.expiresAt, new Date())))
    .limit(1);
  if (!linha || linha.token.purpose !== "senha" || !ehEquipe(linha.user.role)) {
    return { erro: "Esse convite já foi usado ou venceu. Peça um novo pra quem te convidou." };
  }
  await db.update(users).set({ passwordHash: await gerarHashSenha(senha) }).where(eq(users.id, linha.user.id));
  await db.update(loginTokens).set({ usedAt: new Date() }).where(eq(loginTokens.id, linha.token.id));
  await criarSessao(linha.user.id);
  redirect("/admin");
}
