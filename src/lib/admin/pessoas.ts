import "server-only";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { enrollments, products, users, type Trilha } from "@/db/schema";
import { progressoEmLote } from "@/lib/jornada";
import { deInputData } from "@/lib/utils";

export const POR_PAGINA = 50;

export type FiltrosAlunas = {
  q?: string;
  produto?: string;
  status?: "ativo" | "pausado" | "sem_acesso";
  trilha?: "pago" | "organico" | "nenhuma";
  progresso?: "0" | "1-49" | "50-99" | "100";
  atividade?: "7" | "30" | "parada7" | "parada14" | "nunca";
  etiqueta?: string;
  risco?: boolean;
  novas?: boolean;
  modulo?: string;
  venda?: boolean;
  pagina: number;
};

type SP = Record<string, string | string[] | undefined>;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ehUuid = (v: string | undefined | null): v is string => !!v && UUID.test(v);

export function lerFiltros(sp: SP): FiltrosAlunas {
  const dentro = <T extends string>(v: string | undefined, lista: readonly T[]) => (v && (lista as readonly string[]).includes(v) ? (v as T) : undefined);
  const produto = um(sp.produto);
  const modulo = um(sp.modulo);
  return {
    q: um(sp.q),
    produto: ehUuid(produto) ? produto : undefined,
    status: dentro(um(sp.status), ["ativo", "pausado", "sem_acesso"] as const),
    trilha: dentro(um(sp.trilha), ["pago", "organico", "nenhuma"] as const),
    progresso: dentro(um(sp.progresso), ["0", "1-49", "50-99", "100"] as const),
    atividade: dentro(um(sp.atividade), ["7", "30", "parada7", "parada14", "nunca"] as const),
    etiqueta: um(sp.etiqueta),
    risco: um(sp.risco) === "1",
    novas: um(sp.novas) === "1",
    modulo: ehUuid(modulo) ? modulo : undefined,
    venda: um(sp.venda) === "1",
    pagina: Math.max(1, Number(um(sp.pagina)) || 1),
  };
}

/** Query string com os filtros atuais (pra paginação e exportar). */
export function filtrosParaQuery(f: FiltrosAlunas, extra: Record<string, string | number | undefined> = {}) {
  const p = new URLSearchParams();
  for (const k of ["q", "produto", "status", "trilha", "progresso", "atividade", "etiqueta", "modulo"] as const) if (f[k]) p.set(k, f[k] as string);
  if (f.risco) p.set("risco", "1");
  if (f.novas) p.set("novas", "1");
  if (f.venda) p.set("venda", "1");
  for (const [k, v] of Object.entries(extra)) if (v !== undefined) p.set(k, String(v));
  return p.toString();
}

/** Situação do acesso calculada no banco: ativo | pausado | sem_acesso. */
export const sqlAcesso = sql<"ativo" | "pausado" | "sem_acesso">`case
  when "users"."status" = 'pausada' then 'pausado'
  when exists (select 1 from enrollments e where e.user_id = "users"."id" and e.status = 'ativo' and e.starts_at <= now() and (e.ends_at is null or e.ends_at > now())) then 'ativo'
  when exists (select 1 from enrollments e where e.user_id = "users"."id") then 'pausado'
  else 'sem_acesso' end`;

/** Parada há 7+ dias (ou nunca entrou e comprou há 7+ dias), com acesso ativo. */
export const sqlEmRisco = sql`(${sqlAcesso} = 'ativo' and coalesce("users"."last_seen_at", "users"."created_at") < now() - interval '7 days')`;

export type LinhaAluna = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  track: Trilha | null;
  tags: string[];
  lastSeenAt: Date | null;
  createdAt: Date;
  acesso: "ativo" | "pausado" | "sem_acesso";
  produtos: string[];
  percent: number;
};

export async function buscarAlunas(f: FiltrosAlunas, opts: { todas?: boolean } = {}): Promise<{ linhas: LinhaAluna[]; total: number }> {
  const conds: (SQL | undefined)[] = [eq(users.role, "aluna")];
  if (f.q) {
    const termo = `%${f.q.replace(/[%_]/g, "\\$&")}%`;
    conds.push(sql`(${users.name} ilike ${termo} or ${users.email} ilike ${termo})`);
  }
  if (f.produto) conds.push(sql`exists (select 1 from enrollments e where e.user_id = "users"."id" and e.product_id = ${f.produto})`);
  if (f.status) conds.push(sql`${sqlAcesso} = ${f.status}`);
  if (f.trilha) conds.push(f.trilha === "nenhuma" ? sql`${users.track} is null` : eq(users.track, f.trilha));
  if (f.etiqueta) conds.push(sql`${f.etiqueta} = any(${users.tags})`);
  if (f.risco) conds.push(sqlEmRisco);
  if (f.novas) conds.push(sql`${users.createdAt} > now() - interval '7 days'`);
  if (f.atividade === "7") conds.push(sql`${users.lastSeenAt} > now() - interval '7 days'`);
  if (f.atividade === "30") conds.push(sql`${users.lastSeenAt} > now() - interval '30 days'`);
  if (f.atividade === "parada7") conds.push(sql`${users.lastSeenAt} < now() - interval '7 days'`);
  if (f.atividade === "parada14") conds.push(sql`${users.lastSeenAt} < now() - interval '14 days'`);
  if (f.atividade === "nunca") conds.push(sql`${users.lastSeenAt} is null`);
  if (f.modulo)
    conds.push(
      sql`exists (select 1 from lesson_progress lp join lessons l on l.id = lp.lesson_id where lp.user_id = "users"."id" and l.module_id = ${f.modulo})`,
    );
  if (f.venda)
    conds.push(
      sql`exists (select 1 from task_submissions ts join tasks t on t.id = ts.task_id join milestones m on m.id = t.milestone_id where ts.user_id = "users"."id" and ts.status = 'aprovada' and m.key = 'primeira_venda')`,
    );

  let base = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      track: users.track,
      tags: users.tags,
      lastSeenAt: users.lastSeenAt,
      createdAt: users.createdAt,
      acesso: sqlAcesso,
    })
    .from(users)
    .where(and(...conds))
    .orderBy(desc(users.createdAt), asc(users.email));

  // A faixa de progresso depende da jornada, então é filtrada depois.
  let progresso: Awaited<ReturnType<typeof progressoEmLote>> | null = null;
  if (f.progresso) {
    progresso = await progressoEmLote(base.map((b) => b.id));
    const cabe = (p: number) =>
      f.progresso === "0" ? p === 0 : f.progresso === "1-49" ? p >= 1 && p <= 49 : f.progresso === "50-99" ? p >= 50 && p <= 99 : p >= 100;
    base = base.filter((b) => cabe(progresso!.get(b.id)?.percent ?? 0));
  }
  const total = base.length;
  const pagina = opts.todas ? base : base.slice((f.pagina - 1) * POR_PAGINA, f.pagina * POR_PAGINA);
  const ids = pagina.map((p) => p.id);
  if (!progresso) progresso = await progressoEmLote(ids);
  const mats = ids.length
    ? await db
        .select({ userId: enrollments.userId, nome: products.name })
        .from(enrollments)
        .innerJoin(products, eq(products.id, enrollments.productId))
        .where(inArray(enrollments.userId, ids))
    : [];
  const prodPorAluna = new Map<string, string[]>();
  for (const m of mats) prodPorAluna.set(m.userId, [...(prodPorAluna.get(m.userId) ?? []), m.nome]);

  return {
    total,
    linhas: pagina.map((p) => ({ ...p, produtos: prodPorAluna.get(p.id) ?? [], percent: progresso!.get(p.id)?.percent ?? 0 })),
  };
}

/** Validade escolhida no formulário: vitalício (null), 12 meses ou data. */
export function lerValidade(form: FormData): { fim: Date | null; erro?: string } {
  const tipo = String(form.get("validade") ?? "vitalicio");
  if (tipo === "12m") {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return { fim: d };
  }
  if (tipo === "data") {
    const d = deInputData(String(form.get("validadeData") ?? ""));
    if (!d) return { fim: null, erro: "Escolhe a data em que o acesso termina." };
    if (d.getTime() < Date.now()) return { fim: null, erro: "A data do fim do acesso precisa ser no futuro." };
    return { fim: d };
  }
  return { fim: null };
}

/* ---------------------------------- CSV ---------------------------------- */

export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^﻿/, "");
  const primeira = limpo.split(/\r?\n/)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) > (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (aspas) {
      if (c === '"' && limpo[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && limpo[i + 1] === "\n") i++;
      linha.push(campo);
      campo = "";
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim())) linhas.push(linha);
  return linhas.map((l) => l.map((x) => x.trim()));
}

export function paraCsv(linhas: (string | number | null | undefined)[][]) {
  const cel = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    // evita fórmula ao abrir no Excel
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + linhas.map((l) => l.map(cel).join(";")).join("\r\n") + "\r\n";
}
