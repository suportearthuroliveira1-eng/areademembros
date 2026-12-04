import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { automationSends, automations, emailLog, type User } from "@/db/schema";
import { AUTOMACOES_PADRAO, type ChaveAutomacao } from "./automacoes-padrao";
import { getConfig, urlBase } from "./config";
import { primeiroNome } from "./utils";

function escapar(t: string) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Texto simples (com quebras de linha) vira parágrafos. */
export function textoParaHtml(texto: string) {
  return texto
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:#1C1A17;">${escapar(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function layoutEmail(opts: { area: string; titulo?: string; corpoHtml: string; botao?: { texto: string; link: string }; rodape?: string }) {
  const botao = opts.botao
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:12px;background:#0F5C4A;">
<a href="${escapar(opts.botao.link)}" style="display:inline-block;padding:15px 32px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">${escapar(opts.botao.texto)}</a>
</td></tr></table>
<p style="margin:0 0 16px;font-size:12px;line-height:16px;color:#6B645B;">Se o botão não abrir, copie e cole este endereço no navegador:<br>${escapar(opts.botao.link)}</p>`
    : "";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#FAF7F2;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7F2;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:8px 8px 16px;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;color:#0F5C4A;">${escapar(opts.area)}</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #EDE7DD;border-radius:16px;padding:28px 24px 12px;">
${opts.titulo ? `<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;color:#1C1A17;">${escapar(opts.titulo)}</h1>` : ""}
${opts.corpoHtml}
${botao}
</td></tr>
<tr><td style="padding:16px 8px;font-size:12px;line-height:16px;color:#6B645B;">${escapar(opts.rodape ?? `Você recebeu este e-mail porque tem acesso à área de membros do ${opts.area}.`)}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Manda pelo Resend. Sem RESEND_API_KEY só grava o e-mail (Admin > Automações). */
export async function enviarEmail(opts: { para: string; assunto: string; html: string; tipo?: string }) {
  const chave = process.env.RESEND_API_KEY;
  const cfg = await getConfig();
  const de = cfg.remetente || process.env.EMAIL_FROM || "";
  let status: "enviado" | "simulado" | "erro" = "simulado";
  let erro: string | null = null;
  if (chave && de) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: de, to: [opts.para], subject: opts.assunto, html: opts.html }),
        signal: AbortSignal.timeout(10_000),
      });
      if (r.ok) status = "enviado";
      else {
        status = "erro";
        erro = `${r.status} ${(await r.text()).slice(0, 300)}`;
      }
    } catch (e) {
      status = "erro";
      erro = e instanceof Error ? e.message : String(e);
    }
  } else if (chave && !de) {
    status = "erro";
    erro = "Falta o remetente (Admin > Configurações).";
  }
  await db.insert(emailLog).values({ to: opts.para, subject: opts.assunto, html: opts.html, kind: opts.tipo ?? "geral", status, error: erro });
  return status;
}

function preencher(modelo: string, vars: Record<string, string>) {
  return modelo.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => vars[k] ?? "");
}

const BOTAO_PADRAO: Record<ChaveAutomacao, string> = {
  boas_vindas: "Entrar",
  parada_3: "Continuar de onde parei",
  parada_7: "Continuar de onde parei",
  parada_14: "Continuar de onde parei",
  tarefa_aprovada: "Ir pra próxima",
  tarefa_ajuste: "Abrir a tarefa",
  marco: "Ver meu selo",
};

/**
 * Dispara uma automação pra uma aluna, se estiver ligada.
 * `ref` evita repetir: a mesma chave + ref só sai uma vez por aluna.
 */
export async function dispararAutomacao(
  key: ChaveAutomacao,
  user: Pick<User, "id" | "name" | "email">,
  opts: { vars?: Record<string, string>; link?: string; ref?: string } = {},
) {
  let [auto] = await db.select().from(automations).where(eq(automations.key, key)).limit(1);
  if (!auto) {
    const padrao = AUTOMACOES_PADRAO.find((a) => a.key === key);
    if (!padrao) return "sem_modelo" as const;
    [auto] = await db.insert(automations).values(padrao).onConflictDoNothing().returning();
    if (!auto) [auto] = await db.select().from(automations).where(eq(automations.key, key)).limit(1);
  }
  if (!auto.enabled) return "desligada" as const;

  if (opts.ref !== undefined) {
    const novo = await db.insert(automationSends).values({ userId: user.id, key, ref: opts.ref }).onConflictDoNothing().returning();
    if (novo.length === 0) return "ja_enviada" as const;
  }

  const cfg = await getConfig();
  const vars = { nome: primeiroNome(user.name), email: user.email, area: cfg.nome, ...opts.vars };
  const html = layoutEmail({
    area: cfg.nome,
    corpoHtml: textoParaHtml(preencher(auto.body, vars)),
    botao: { texto: BOTAO_PADRAO[key], link: opts.link ?? `${urlBase()}/continuar` },
  });
  return enviarEmail({ para: user.email, assunto: preencher(auto.subject, vars), html, tipo: key });
}
