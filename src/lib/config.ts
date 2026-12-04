import "server-only";
import { cache } from "react";
import { randomBytes } from "node:crypto";
import { db } from "@/db";
import { settings } from "@/db/schema";

export type Config = {
  nome: string;
  logoUrl: string | null;
  whatsapp: string;
  mensagemSuporte: string;
  remetente: string;
  /** Link base do App do SDM, usado pelos botões "abrir no App". */
  appSdmUrl: string;
  muralAtivo: boolean;
  segredos: { hubla: string; lastlink: string; hotmart: string };
};

const PADRAO: Config = {
  nome: "SDM",
  logoUrl: null,
  whatsapp: "5511999999999",
  mensagemSuporte: "Oi! Preciso de ajuda pra entrar na área de membros do SDM. Meu e-mail da compra é: ",
  remetente: "",
  appSdmUrl: "",
  muralAtivo: true,
  segredos: { hubla: "", lastlink: "", hotmart: "" },
};

export const getConfig = cache(async (): Promise<Config> => {
  const linhas = await db.select().from(settings);
  const mapa = Object.fromEntries(linhas.map((l) => [l.key, l.value])) as Partial<Config>;
  const cfg = { ...PADRAO, ...mapa, segredos: { ...PADRAO.segredos, ...(mapa.segredos ?? {}) } };
  // o banco pode devolver número pra um texto só com dígitos (ex.: o WhatsApp)
  cfg.whatsapp = String(cfg.whatsapp ?? "");
  cfg.nome = String(cfg.nome ?? "SDM");
  return cfg;
});

export async function salvarConfig(parcial: Partial<Config>) {
  for (const [key, value] of Object.entries(parcial)) {
    if (value === undefined) continue;
    await db
      .insert(settings)
      .values({ key, value: value as unknown })
      .onConflictDoUpdate({ target: settings.key, set: { value: value as unknown } });
  }
}

export function novoSegredo() {
  return randomBytes(24).toString("hex");
}

export function urlBase() {
  const u = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") || "http://localhost:3000";
  return u.replace(/\/$/, "");
}
