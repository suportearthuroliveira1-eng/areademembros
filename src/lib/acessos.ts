import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, loginTokens, users, type User } from "@/db/schema";
import { urlBase } from "./config";
import { dispararAutomacao } from "./email";
import { hashToken, novoToken } from "./sessao";
import { normalizarEmail } from "./utils";

/** Link que já abre a área logada (uso único). */
export async function criarLinkEntrada(userId: string, opts: { dias?: number; finalidade?: "entrar" | "senha" } = {}) {
  const token = novoToken();
  const dias = opts.dias ?? 7;
  await db.insert(loginTokens).values({
    userId,
    tokenHash: hashToken(token),
    purpose: opts.finalidade ?? "entrar",
    expiresAt: new Date(Date.now() + dias * 86_400_000),
  });
  return `${urlBase()}/${opts.finalidade === "senha" ? "criar-senha" : "entrar"}/${token}`;
}

export async function enviarBoasVindas(user: Pick<User, "id" | "name" | "email">) {
  const link = await criarLinkEntrada(user.id, { dias: 7 });
  return dispararAutomacao("boas_vindas", user, { link });
}

export type PedidoAcesso = {
  email: string;
  nome?: string | null;
  telefone?: string | null;
  productId: string;
  origem: "webhook" | "manual" | "csv";
  transactionId?: string | null;
  /** null = vitalício */
  fim?: Date | null;
  mandarEmail?: boolean;
  etiquetas?: string[];
};

/** Cria ou atualiza a aluna + o acesso ao produto e manda o e-mail de boas-vindas. */
export async function liberarAcesso(p: PedidoAcesso) {
  const email = normalizarEmail(p.email);
  let [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let novaAluna = false;
  if (!user) {
    [user] = await db
      .insert(users)
      .values({ email, name: (p.nome ?? "").trim(), phone: p.telefone ?? null, tags: p.etiquetas ?? [] })
      .returning();
    novaAluna = true;
  } else {
    const muda: Partial<typeof users.$inferInsert> = {};
    if (!user.name && p.nome) muda.name = p.nome.trim();
    if (!user.phone && p.telefone) muda.phone = p.telefone;
    if (p.etiquetas?.length) muda.tags = [...new Set([...user.tags, ...p.etiquetas])];
    if (Object.keys(muda).length) [user] = await db.update(users).set(muda).where(eq(users.id, user.id)).returning();
  }

  const [existente] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.userId, user.id), eq(enrollments.productId, p.productId)))
    .limit(1);

  let acessoNovo = false;
  if (!existente) {
    await db.insert(enrollments).values({
      userId: user.id,
      productId: p.productId,
      source: p.origem,
      transactionId: p.transactionId ?? null,
      endsAt: p.fim ?? null,
    });
    acessoNovo = true;
  } else {
    acessoNovo = existente.status !== "ativo" || (!!existente.endsAt && existente.endsAt < new Date());
    await db
      .update(enrollments)
      .set({
        status: "ativo",
        pausedReason: null,
        endsAt: p.fim === undefined ? existente.endsAt : p.fim,
        transactionId: p.transactionId ?? existente.transactionId,
      })
      .where(eq(enrollments.id, existente.id));
  }

  if ((novaAluna || acessoNovo) && p.mandarEmail !== false) {
    await enviarBoasVindas(user);
  }
  return { user, novaAluna, acessoNovo };
}

/** Pausa o acesso (reembolso, chargeback, cancelamento ou na mão). */
export async function pausarAcesso(p: { email?: string; userId?: string; productIds?: string[]; transactionId?: string | null; motivo: string }) {
  let userId = p.userId ?? null;
  if (!userId && p.email) {
    const [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, normalizarEmail(p.email))).limit(1);
    userId = u?.id ?? null;
  }
  // 1º tenta pela transação; se não achar, pelo e-mail + produto.
  if (p.transactionId) {
    const porTransacao = await db
      .update(enrollments)
      .set({ status: "pausado", pausedReason: p.motivo })
      .where(eq(enrollments.transactionId, p.transactionId))
      .returning({ id: enrollments.id });
    if (porTransacao.length > 0) return porTransacao.length;
  }
  if (!userId) return 0;
  const filtro = p.productIds?.length
    ? and(eq(enrollments.userId, userId), inArray(enrollments.productId, p.productIds))
    : eq(enrollments.userId, userId);
  const linhas = await db.update(enrollments).set({ status: "pausado", pausedReason: p.motivo }).where(filtro).returning({ id: enrollments.id });
  return linhas.length;
}
