import "server-only";
import { createHash } from "node:crypto";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { products, webhookLogs, type Plataforma } from "@/db/schema";
import { liberarAcesso, pausarAcesso } from "./acessos";
import { emailValido, normalizarEmail } from "./utils";

export const PLATAFORMAS = ["hubla", "lastlink", "hotmart"] as const;
export type PlataformaWebhook = (typeof PLATAFORMAS)[number];

export type EventoCheckout = {
  evento: string;
  acao: "aprovada" | "cancelada" | "outro";
  transacao: string | null;
  email: string | null;
  nome: string | null;
  telefone: string | null;
  produtos: { id: string; nome: string | null }[];
};

type Json = Record<string, unknown>;

function pegar(obj: unknown, ...caminhos: string[]): unknown {
  for (const caminho of caminhos) {
    let atual: unknown = obj;
    for (const parte of caminho.split(".")) {
      if (atual && typeof atual === "object" && parte in (atual as Json)) atual = (atual as Json)[parte];
      else {
        atual = undefined;
        break;
      }
    }
    if (atual !== undefined && atual !== null && atual !== "") return atual;
  }
  return null;
}

const texto = (v: unknown) => (v === null || v === undefined ? null : String(v));

function classificar(evento: string, aprovadas: RegExp, canceladas: RegExp): EventoCheckout["acao"] {
  if (canceladas.test(evento)) return "cancelada";
  if (aprovadas.test(evento)) return "aprovada";
  return "outro";
}

/** Hotmart (webhook 2.0): { event, data: { buyer, product, purchase } } */
function lerHotmart(b: Json): EventoCheckout {
  const evento = texto(pegar(b, "event")) ?? "";
  const produtoId = texto(pegar(b, "data.product.id", "data.product.ucode", "prod"));
  return {
    evento,
    acao: classificar(evento, /^PURCHASE_(APPROVED|COMPLETE)$/i, /REFUND|CHARGEBACK|CANCEL|PROTEST|EXPIRED/i),
    transacao: texto(pegar(b, "data.purchase.transaction", "transaction")),
    email: texto(pegar(b, "data.buyer.email", "data.subscriber.email", "data.user.email", "email")),
    nome: texto(pegar(b, "data.buyer.name", "data.subscriber.name", "data.user.name", "name")),
    telefone: texto(pegar(b, "data.buyer.checkout_phone", "data.buyer.phone", "data.subscriber.phone.phone")),
    produtos: produtoId ? [{ id: produtoId, nome: texto(pegar(b, "data.product.name")) }] : [],
  };
}

/** Hubla (v2): { type, event: { product, invoice, user } } · (v1): { type, event: { userEmail, groupId, transactionId } } */
function lerHubla(b: Json): EventoCheckout {
  const evento = texto(pegar(b, "type")) ?? "";
  const primeiro = texto(pegar(b, "event.invoice.payer.firstName", "event.user.firstName", "event.payer.firstName"));
  const ultimo = texto(pegar(b, "event.invoice.payer.lastName", "event.user.lastName", "event.payer.lastName"));
  const ids = new Map<string, string | null>();
  const principal = texto(pegar(b, "event.product.id", "event.groupId", "event.productId"));
  if (principal) ids.set(principal, texto(pegar(b, "event.product.name", "event.groupName", "event.productName")));
  const varios = pegar(b, "event.products");
  if (Array.isArray(varios)) for (const p of varios) if (p?.id) ids.set(String(p.id), texto(p.name));
  return {
    evento,
    acao: classificar(
      evento,
      /payment_succeeded|subscription\.activated|member_added|^NewSale$|^NewUser$|access_granted/i,
      /refund|chargeback|deactivated|member_removed|cancel|expired|access_removed/i,
    ),
    transacao: texto(pegar(b, "event.invoice.id", "event.transactionId", "event.subscription.id", "event.invoiceId")),
    email: texto(pegar(b, "event.invoice.payer.email", "event.user.email", "event.payer.email", "event.userEmail")),
    nome: [primeiro, ultimo].filter(Boolean).join(" ") || texto(pegar(b, "event.userName", "event.user.name")),
    telefone: texto(pegar(b, "event.invoice.payer.phone", "event.user.phone", "event.userPhone")),
    produtos: [...ids].map(([id, nome]) => ({ id, nome })),
  };
}

/** Lastlink: { Id, Event, Data: { Buyer, Products[], Purchase } } */
function lerLastlink(b: Json): EventoCheckout {
  const evento = texto(pegar(b, "Event", "event")) ?? "";
  const lista = pegar(b, "Data.Products", "data.products");
  const produtos = Array.isArray(lista)
    ? lista.filter((p) => p && (p.Id ?? p.id)).map((p) => ({ id: String(p.Id ?? p.id), nome: texto(p.Name ?? p.name) }))
    : [];
  return {
    evento,
    acao: classificar(evento, /Purchase_Order_Confirmed|Product_Access_Started|Subscription_Renewal_Confirmed/i, /Refund|Chargeback|Cancel|Expired|Access_Ended/i),
    transacao: texto(pegar(b, "Data.Purchase.PaymentId", "Data.Purchase.OrderId", "Data.Subscriptions.0.Id", "Id")),
    email: texto(pegar(b, "Data.Buyer.Email", "data.buyer.email")),
    nome: texto(pegar(b, "Data.Buyer.Name", "data.buyer.name")),
    telefone: texto(pegar(b, "Data.Buyer.PhoneNumber", "data.buyer.phoneNumber")),
    produtos,
  };
}

export function lerEvento(plataforma: PlataformaWebhook, corpo: Json): EventoCheckout {
  const e = plataforma === "hotmart" ? lerHotmart(corpo) : plataforma === "hubla" ? lerHubla(corpo) : lerLastlink(corpo);
  if (!e.transacao) e.transacao = `sem-id-${createHash("sha256").update(JSON.stringify(corpo)).digest("hex").slice(0, 24)}`;
  if (e.email) e.email = normalizarEmail(e.email);
  return e;
}

export type ResultadoWebhook = { status: "processado" | "ignorado" | "erro"; mensagem: string; logId: string };

/** Recebe um webhook: grava, processa uma vez só por transação e devolve o resultado. */
export async function receberWebhook(plataforma: PlataformaWebhook, corpo: Json): Promise<ResultadoWebhook> {
  const e = lerEvento(plataforma, corpo);
  const [log] = await db
    .insert(webhookLogs)
    .values({ platform: plataforma, event: e.evento, action: e.acao, transactionId: e.transacao, email: e.email, payload: corpo })
    .returning();
  return processar(log.id, plataforma, e);
}

/** Botão "Reprocessar" do admin. */
export async function reprocessarWebhook(logId: string): Promise<ResultadoWebhook> {
  const [log] = await db.select().from(webhookLogs).where(eq(webhookLogs.id, logId)).limit(1);
  if (!log) return { status: "erro", mensagem: "Registro não encontrado.", logId };
  if (log.platform === "manual") return { status: "erro", mensagem: "Esse registro não veio de um checkout.", logId };
  const e = lerEvento(log.platform, log.payload as Json);
  // sai do caminho do índice de "uma vez só" enquanto reprocessa
  await db.update(webhookLogs).set({ status: "recebido", action: e.acao, event: e.evento, email: e.email }).where(eq(webhookLogs.id, logId));
  return processar(logId, log.platform, e);
}

async function processar(logId: string, plataforma: Plataforma, e: EventoCheckout): Promise<ResultadoWebhook> {
  const fechar = async (status: ResultadoWebhook["status"], mensagem: string): Promise<ResultadoWebhook> => {
    try {
      await db.update(webhookLogs).set({ status, message: mensagem, processedAt: new Date() }).where(eq(webhookLogs.id, logId));
    } catch {
      // bateu no índice único: outro pedido igual terminou primeiro
      await db.update(webhookLogs).set({ status: "ignorado", message: "Já processado (duplicado).", processedAt: new Date() }).where(eq(webhookLogs.id, logId));
      return { status: "ignorado", mensagem: "Já processado (duplicado).", logId };
    }
    return { status, mensagem, logId };
  };

  try {
    if (e.acao === "outro") return fechar("ignorado", `Evento "${e.evento || "sem nome"}" não muda acesso.`);

    const [repetido] = await db
      .select({ id: webhookLogs.id })
      .from(webhookLogs)
      .where(
        and(
          eq(webhookLogs.platform, plataforma),
          eq(webhookLogs.transactionId, e.transacao ?? ""),
          eq(webhookLogs.action, e.acao),
          eq(webhookLogs.status, "processado"),
          ne(webhookLogs.id, logId),
        ),
      )
      .limit(1);
    if (repetido) return fechar("ignorado", "Já processado (duplicado).");

    if (!e.email || !emailValido(e.email)) return fechar("erro", "O webhook veio sem o e-mail da compradora.");

    const idsExternos = e.produtos.map((p) => p.id);
    const cadastrados = idsExternos.length
      ? await db.select().from(products).where(and(eq(products.platform, plataforma), inArray(products.externalId, idsExternos)))
      : [];

    if (e.acao === "aprovada") {
      if (cadastrados.length === 0) {
        const quais = e.produtos.map((p) => `${p.nome ?? "produto"} (id ${p.id})`).join(", ") || "sem id de produto";
        return fechar("erro", `Produto ainda não cadastrado em Produtos e acessos: ${quais}. Cadastre o id e reprocesse.`);
      }
      for (const produto of cadastrados) {
        await liberarAcesso({
          email: e.email,
          nome: e.nome,
          telefone: e.telefone,
          productId: produto.id,
          origem: "webhook",
          transactionId: e.transacao,
          fim: null,
        });
      }
      return fechar("processado", `Acesso liberado: ${cadastrados.map((p) => p.name).join(", ")}.`);
    }

    const pausados = await pausarAcesso({
      email: e.email,
      productIds: cadastrados.map((p) => p.id),
      transactionId: e.transacao,
      motivo: `Checkout: ${e.evento}`,
    });
    if (pausados === 0) return fechar("ignorado", "Não havia acesso ativo pra pausar.");
    return fechar("processado", `Acesso pausado (${e.evento}).`);
  } catch (erro) {
    return fechar("erro", erro instanceof Error ? erro.message : String(erro));
  }
}
