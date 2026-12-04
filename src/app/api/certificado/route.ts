import { NextResponse } from "next/server";
import { emitirCertificado, gerarPdfCertificado } from "@/lib/certificado";
import { getConfig } from "@/lib/config";
import { jornadaDe } from "@/lib/jornada";
import { exigirAluna } from "@/lib/sessao";

/** Certificado em PDF: liberado ao concluir o núcleo + a trilha escolhida. */
export async function GET() {
  const v = await exigirAluna();
  const jornada = await jornadaDe(v.usuario);
  if (!jornada.concluida) {
    return NextResponse.json({ erro: "O certificado libera quando você concluir o núcleo e a sua trilha." }, { status: 403 });
  }
  const [cert, cfg] = await Promise.all([emitirCertificado(v.usuario), getConfig()]);
  const pdf = await gerarPdfCertificado(cert, cfg.nome);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="certificado-${cert.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
