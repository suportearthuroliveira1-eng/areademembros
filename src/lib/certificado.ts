import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/db";
import { certificates, type User } from "@/db/schema";
import { urlBase } from "./config";
import { dataExtenso } from "./utils";

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function novoCodigo() {
  const b = randomBytes(10);
  let s = "";
  for (let i = 0; i < 10; i++) s += ALFABETO[b[i] % ALFABETO.length];
  return `SDM-${s.slice(0, 5)}-${s.slice(5)}`;
}

/** Cria (uma vez só) o registro do certificado da aluna. */
export async function emitirCertificado(user: Pick<User, "id" | "name">) {
  const [existente] = await db.select().from(certificates).where(eq(certificates.userId, user.id)).limit(1);
  if (existente) return existente;
  const [novo] = await db.insert(certificates).values({ userId: user.id, code: novoCodigo(), name: user.name }).onConflictDoNothing().returning();
  if (novo) return novo;
  const [depois] = await db.select().from(certificates).where(eq(certificates.userId, user.id)).limit(1);
  return depois;
}

const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** PDF A4 deitado com nome, data e código de validação. */
export async function gerarPdfCertificado(cert: { name: string; code: string; issuedAt: Date }, area: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificado ${area} - ${cert.name}`);
  const pagina = pdf.addPage([841.89, 595.28]);
  const { width: L, height: A } = pagina.getSize();
  const serifa = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifaIt = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansB = await pdf.embedFont(StandardFonts.HelveticaBold);

  const creme = hex("#FAF7F2");
  const verde = hex("#0F5C4A");
  const ouro = hex("#C8A15A");
  const texto = hex("#1C1A17");
  const suave = hex("#6B645B");

  pagina.drawRectangle({ x: 0, y: 0, width: L, height: A, color: creme });
  pagina.drawRectangle({ x: 24, y: 24, width: L - 48, height: A - 48, borderColor: ouro, borderWidth: 2 });
  pagina.drawRectangle({ x: 32, y: 32, width: L - 64, height: A - 64, borderColor: ouro, borderWidth: 0.6 });

  const centro = (t: string, fonte: typeof sans, tamanho: number, y: number, cor = texto) =>
    pagina.drawText(t, { x: (L - fonte.widthOfTextAtSize(t, tamanho)) / 2, y, size: tamanho, font: fonte, color: cor });

  centro(area.toUpperCase(), sansB, 13, A - 92, verde);
  centro("Certificado de conclusão", serifa, 38, A - 150, texto);
  pagina.drawRectangle({ x: L / 2 - 36, y: A - 172, width: 72, height: 2.5, color: ouro });
  centro("Certificamos que", sans, 14, A - 218, suave);

  let tamNome = 44;
  while (serifa.widthOfTextAtSize(cert.name, tamNome) > L - 160 && tamNome > 20) tamNome -= 2;
  centro(cert.name, serifa, tamNome, A - 276, verde);

  centro("concluiu a jornada completa do Sistema Dólar Mundial,", sans, 14, A - 322, texto);
  centro("do primeiro passo até estar pronta pra escalar.", sans, 14, A - 342, texto);
  centro(`Emitido em ${dataExtenso(cert.issuedAt)}`, serifaIt, 14, A - 392, suave);

  // selo
  pagina.drawCircle({ x: L / 2, y: 128, size: 30, color: ouro });
  pagina.drawCircle({ x: L / 2, y: 128, size: 24, borderColor: rgb(1, 1, 1), borderWidth: 1 });
  pagina.drawText("$", { x: L / 2 - serifa.widthOfTextAtSize("$", 28) / 2, y: 118, size: 28, font: serifa, color: rgb(1, 1, 1) });

  centro(`Código de validação: ${cert.code}`, sansB, 10.5, 72, texto);
  centro(`Confira em ${urlBase().replace(/^https?:\/\//, "")}/validar/${cert.code}`, sans, 9.5, 57, suave);

  return pdf.save();
}
