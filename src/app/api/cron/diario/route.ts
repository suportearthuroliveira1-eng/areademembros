import { NextResponse, type NextRequest } from "next/server";
import { enviarAvisosAgendados } from "@/lib/avisos";
import { enviarLembretesDeParada } from "@/lib/lembretes";

export const maxDuration = 300;

/**
 * Roda 1x por dia (vercel.json): lembretes de parada (3, 7 e 14 dias) e
 * avisos por e-mail agendados. A Vercel manda "Authorization: Bearer CRON_SECRET".
 */
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  }
  const [lembretes, avisos] = await Promise.all([enviarLembretesDeParada(), enviarAvisosAgendados()]);
  return NextResponse.json({ ok: true, lembretes, avisos });
}
