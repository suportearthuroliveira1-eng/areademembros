import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Ensina o tailwind-merge que text-corpo, text-apoio etc. são TAMANHOS de fonte
// (senão ele acha que são cores e apaga o text-white dos botões).
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["display", "titulo", "subtitulo", "corpo", "apoio", "legenda"] }],
      shadow: [{ shadow: ["leve"] }],
      rounded: [{ rounded: ["card", "botao"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const FUSO = "America/Sao_Paulo";

export function normalizarEmail(email: string) {
  return email.trim().toLowerCase();
}

export function emailValido(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

const DOMINIOS_ERRADOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.om": "gmail.com",
  "gmail.comm": "gmail.com",
  "gmail.com.br": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmeil.com": "gmail.com",
  "hotmal.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "hotmil.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmail.cm": "hotmail.com",
  "hormail.com": "hotmail.com",
  "hotnail.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "outloo.com": "outlook.com",
  "outlook.con": "outlook.com",
  "outlook.co": "outlook.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yahoo.com.b": "yahoo.com.br",
  "iclod.com": "icloud.com",
  "icloud.con": "icloud.com",
  "icloud.co": "icloud.com",
  "icould.com": "icloud.com",
  "live.con": "live.com",
  "uol.com.b": "uol.com.br",
  "uol.con.br": "uol.com.br",
  "bol.com.b": "bol.com.br",
};

/** Sugere o e-mail certo quando o domínio parece digitado errado. */
export function sugerirEmail(email: string): string | null {
  const limpo = normalizarEmail(email);
  const arroba = limpo.lastIndexOf("@");
  if (arroba < 1) return null;
  const usuario = limpo.slice(0, arroba);
  let dominio = limpo.slice(arroba + 1);
  if (DOMINIOS_ERRADOS[dominio]) return `${usuario}@${DOMINIOS_ERRADOS[dominio]}`;
  // terminações erradas genéricas: .con, .cmo, .ocm
  const trocado = dominio.replace(/\.(con|cmo|ocm|vom|xom)(\.br)?$/, ".com$2");
  if (trocado !== dominio) {
    dominio = trocado;
    return `${usuario}@${DOMINIOS_ERRADOS[dominio] ?? dominio}`;
  }
  return null;
}

export function primeiroNome(nome: string | null | undefined) {
  const n = (nome ?? "").trim().split(/\s+/)[0];
  return n || "aluna";
}

export function iniciais(nome: string | null | undefined) {
  const partes = (nome ?? "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "•";
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

/** 8 min · 1 h 05 min */
export function duracao(seg: number | null | undefined) {
  const s = Math.max(0, Math.round(seg ?? 0));
  if (s === 0) return "";
  if (s < 60) return `${s} s`;
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")} min` : `${h} h`;
}

export function relogio(seg: number) {
  const s = Math.max(0, Math.floor(seg));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}

export function dataCurta(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: FUSO }).format(new Date(d));
}

export function dataCompleta(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: FUSO }).format(new Date(d));
}

export function dataHora(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: FUSO,
  }).format(new Date(d));
}

export function dataExtenso(d: Date | string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: FUSO }).format(new Date(d));
}

/** "hoje", "ontem", "há 5 dias" */
export function haQuanto(d: Date | string | null | undefined) {
  if (!d) return "nunca";
  const dias = diasDesde(d);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.floor(dias / 30);
  return meses === 1 ? "há 1 mês" : `há ${meses} meses`;
}

export function diasDesde(d: Date | string) {
  return Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000);
}

/** Dia no fuso do Brasil, no formato AAAA-MM-DD. */
export function diaLocal(d: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

export function porcento(feito: number, total: number) {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((feito / total) * 100)));
}

export function linkWhatsapp(numero: string, mensagem: string) {
  const n = numero.replace(/\D/g, "");
  return `https://wa.me/${n}?text=${encodeURIComponent(mensagem)}`;
}

/** Para <input type="datetime-local"> no fuso do Brasil. */
export function paraInputData(d: Date | string | null | undefined) {
  if (!d) return "";
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
  return p.replace(" ", "T");
}

/** Lê o valor de um <input type="datetime-local"> como horário de Brasília (UTC-3). */
export function deInputData(v: string | null | undefined): Date | null {
  if (!v) return null;
  const d = new Date(v.length === 10 ? `${v}T00:00:00-03:00` : `${v}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
