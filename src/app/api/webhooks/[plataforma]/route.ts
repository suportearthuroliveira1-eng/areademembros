import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getConfig } from "@/lib/config";
import { PLATAFORMAS, receberWebhook, type PlataformaWebhook } from "@/lib/webhooks";

function igual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * POST /api/webhooks/hubla | lastlink | hotmart
 * A chave secreta vem no cabeçalho da plataforma (x-hubla-token, x-hotmart-hottok,
 * x-lastlink-token) ou em ?token= na URL.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ plataforma: string }> }) {
  const { plataforma } = await params;
  if (!(PLATAFORMAS as readonly string[]).includes(plataforma)) {
    return NextResponse.json({ erro: "Plataforma desconhecida." }, { status: 404 });
  }
  const cfg = await getConfig();
  const segredo = cfg.segredos[plataforma as PlataformaWebhook];
  const h = request.headers;
  const recebido =
    h.get("x-hubla-token") ??
    h.get("x-hotmart-hottok") ??
    h.get("x-lastlink-token") ??
    h.get("x-webhook-token") ??
    h.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    request.nextUrl.searchParams.get("token") ??
    "";
  if (!segredo || !igual(recebido, segredo)) {
    return NextResponse.json({ erro: "Chave secreta inválida." }, { status: 401 });
  }

  let corpo: Record<string, unknown>;
  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json({ erro: "O corpo precisa ser JSON." }, { status: 400 });
  }
  const resultado = await receberWebhook(plataforma as PlataformaWebhook, corpo);
  return NextResponse.json(resultado);
}
