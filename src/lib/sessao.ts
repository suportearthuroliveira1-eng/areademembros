import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, sessions, users, type Papel, type Session, type User } from "@/db/schema";
import { ehEquipe, pode, type AreaAdmin } from "./permissoes";

const scrypt = promisify(scryptCb) as (senha: string, sal: Buffer, tam: number) => Promise<Buffer>;

export const COOKIE_SESSAO = "sdm_sessao";
export const COOKIE_APARELHO = "sdm_aparelho";
export const COOKIE_VER_COMO = "sdm_ver_como";
export const DIAS_SESSAO = 90;
export const MAX_SESSOES = 3;
const SEGUNDOS_SESSAO = DIAS_SESSAO * 24 * 60 * 60;

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function novoToken() {
  return randomBytes(32).toString("base64url");
}

function assinar(valor: string) {
  const segredo = process.env.SESSION_SECRET || "sdm-dev";
  return createHmac("sha256", segredo).update(valor).digest("base64url");
}

/* ----------------------------- senha da equipe ---------------------------- */

export async function gerarHashSenha(senha: string) {
  const sal = randomBytes(16);
  const hash = await scrypt(senha, sal, 64);
  return `${sal.toString("hex")}:${hash.toString("hex")}`;
}

export async function conferirSenha(senha: string, guardado: string | null) {
  if (!guardado) return false;
  const [salHex, hashHex] = guardado.split(":");
  if (!salHex || !hashHex) return false;
  const hash = await scrypt(senha, Buffer.from(salHex, "hex"), 64);
  const esperado = Buffer.from(hashHex, "hex");
  return hash.length === esperado.length && timingSafeEqual(hash, esperado);
}

/* ------------------------------ dados do pedido --------------------------- */

export async function dadosDoPedido() {
  const h = await headers();
  const c = await cookies();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  let cidade: string | null = h.get("x-vercel-ip-city");
  if (cidade) {
    try {
      cidade = decodeURIComponent(cidade);
    } catch {}
    const pais = h.get("x-vercel-ip-country");
    if (pais) cidade = `${cidade}, ${pais}`;
  }
  const userAgent = h.get("user-agent") ?? "";
  return { ip, cidade, userAgent, deviceId: c.get(COOKIE_APARELHO)?.value ?? null, aparelho: nomeAparelho(userAgent) };
}

export function nomeAparelho(ua: string) {
  const sistema = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X/.test(ua)
            ? "Mac"
            : /Linux/.test(ua)
              ? "Linux"
              : "Aparelho";
  const navegador = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /CriOS|Chrome\//.test(ua)
          ? "Chrome"
          : /Firefox|FxiOS/.test(ua)
            ? "Firefox"
            : /Safari\//.test(ua)
              ? "Safari"
              : "";
  return navegador ? `${sistema} · ${navegador}` : sistema;
}

/* --------------------------------- acesso --------------------------------- */

export type SituacaoAcesso = "ativo" | "pausado" | "sem_acesso";

export async function situacaoAcesso(user: Pick<User, "id" | "role" | "status">): Promise<SituacaoAcesso> {
  if (user.status === "pausada") return "pausado";
  if (ehEquipe(user.role)) return "ativo";
  const linhas = await db
    .select({ status: enrollments.status, startsAt: enrollments.startsAt, endsAt: enrollments.endsAt })
    .from(enrollments)
    .where(eq(enrollments.userId, user.id));
  if (linhas.length === 0) return "sem_acesso";
  const agora = Date.now();
  const ativo = linhas.some(
    (e) => e.status === "ativo" && e.startsAt.getTime() <= agora && (!e.endsAt || e.endsAt.getTime() > agora),
  );
  return ativo ? "ativo" : "pausado";
}

/* -------------------------------- sessões --------------------------------- */

/** Cria a sessão, derruba a mais antiga se passar de 3 e grava o cookie. */
export async function criarSessao(userId: string) {
  const { ip, cidade, userAgent, deviceId, aparelho } = await dadosDoPedido();
  const token = novoToken();
  const expira = new Date(Date.now() + SEGUNDOS_SESSAO * 1000);

  // Mesmo aparelho entrando de novo substitui a sessão anterior dele.
  if (deviceId) {
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.userId, userId), eq(sessions.deviceId, deviceId), isNull(sessions.revokedAt)));
  }

  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    deviceId,
    device: aparelho,
    userAgent,
    ip,
    city: cidade,
    expiresAt: expira,
  });

  const ativas = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
    .orderBy(asc(sessions.lastUsedAt));
  const sobrando = ativas.length - MAX_SESSOES;
  for (let i = 0; i < sobrando; i++) {
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, ativas[i].id));
  }

  await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, userId));

  const c = await cookies();
  c.set(COOKIE_SESSAO, token, opcoesCookie());
  c.delete(COOKIE_VER_COMO);
}

export function opcoesCookie() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SEGUNDOS_SESSAO,
  };
}

export type SessaoAtual = { usuario: User; sessao: Session };

/** Lê a sessão do cookie. Não redireciona. */
export const getSessao = cache(async (): Promise<SessaoAtual | null> => {
  const c = await cookies();
  const token = c.get(COOKIE_SESSAO)?.value;
  if (!token) return null;
  const [linha] = await db
    .select({ sessao: sessions, usuario: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!linha) return null;

  // Renova a sessão a cada visita (no máximo uma escrita a cada 10 min).
  if (Date.now() - linha.sessao.lastUsedAt.getTime() > 10 * 60 * 1000) {
    const agora = new Date();
    void db
      .update(sessions)
      .set({ lastUsedAt: agora, expiresAt: new Date(agora.getTime() + SEGUNDOS_SESSAO * 1000) })
      .where(eq(sessions.id, linha.sessao.id))
      .catch(() => {});
    void db.update(users).set({ lastSeenAt: agora }).where(eq(users.id, linha.usuario.id)).catch(() => {});
  }
  return linha;
});

export type Visitante = {
  /** Quem a área mostra (a aluna, ou a aluna que o time está vendo). */
  usuario: User;
  /** Quem está de fato logada. */
  real: User;
  sessao: Session;
  equipe: boolean;
  /** true quando o time está em "ver como a aluna". */
  somenteLeitura: boolean;
};

/** Usada em toda tela da aluna. Sem sessão vai pro login; acesso pausado vai pra tela de suporte. */
export const exigirAluna = cache(async (): Promise<Visitante> => {
  const atual = await getSessao();
  if (!atual) redirect("/entrar");
  const { usuario, sessao } = atual;
  const equipe = ehEquipe(usuario.role);

  if (equipe) {
    const c = await cookies();
    const verComo = lerVerComo(c.get(COOKIE_VER_COMO)?.value);
    if (verComo) {
      const [alvo] = await db.select().from(users).where(eq(users.id, verComo)).limit(1);
      if (alvo) return { usuario: alvo, real: usuario, sessao, equipe: false, somenteLeitura: true };
    }
    if (usuario.status === "pausada") redirect("/acesso-pausado");
    return { usuario, real: usuario, sessao, equipe: true, somenteLeitura: false };
  }

  const situacao = await situacaoAcesso(usuario);
  if (situacao !== "ativo") redirect("/acesso-pausado");
  return { usuario, real: usuario, sessao, equipe: false, somenteLeitura: false };
});

/** Usada em toda tela e ação do admin. */
export async function exigirEquipe(area?: AreaAdmin): Promise<User> {
  const atual = await getSessao();
  if (!atual) redirect("/entrar");
  const { usuario } = atual;
  if (!ehEquipe(usuario.role) || usuario.status === "pausada") redirect("/inicio");
  if (area && !pode(usuario.role, area)) redirect("/admin?sem-permissao=1");
  return usuario;
}

export function papelPode(papel: Papel, area: AreaAdmin) {
  return pode(papel, area);
}

export async function sair() {
  const c = await cookies();
  const token = c.get(COOKIE_SESSAO)?.value;
  if (token) {
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.tokenHash, hashToken(token)));
  }
  c.delete(COOKIE_SESSAO);
  c.delete(COOKIE_VER_COMO);
}

export async function derrubarSessoes(userId: string, menosEsta?: string) {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        menosEsta ? sql`${sessions.id} <> ${menosEsta}` : undefined,
      ),
    );
}

/* --------------------------- ver como a aluna ----------------------------- */

export function valorVerComo(userId: string) {
  return `${userId}.${assinar(userId)}`;
}

function lerVerComo(valor: string | undefined) {
  if (!valor) return null;
  const [id, assinatura] = valor.split(".");
  if (!id || !assinatura || assinar(id) !== assinatura) return null;
  return id;
}
