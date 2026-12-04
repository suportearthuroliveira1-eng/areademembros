import { NextResponse } from "next/server";
import { acharAula, jornadaDe } from "@/lib/jornada";
import { salvarProgresso } from "@/lib/progresso";
import { getSessao, situacaoAcesso } from "@/lib/sessao";
import { ehEquipe } from "@/lib/permissoes";
import { cookies } from "next/headers";
import { COOKIE_VER_COMO } from "@/lib/sessao";

/** O player chama a cada 10 s (e ao pausar/sair) com o segundo atual e o % assistido. */
export async function POST(request: Request) {
  const atual = await getSessao();
  if (!atual) return NextResponse.json({ erro: "Sua sessão acabou. Entre de novo." }, { status: 401 });
  const user = atual.usuario;
  // "ver como a aluna" é somente leitura: não grava nada.
  if (ehEquipe(user.role) && (await cookies()).get(COOKIE_VER_COMO)) return NextResponse.json({ concluiu: false, marcos: [] });
  if ((await situacaoAcesso(user)) !== "ativo") return NextResponse.json({ erro: "Seu acesso está pausado." }, { status: 403 });

  let dados: { aulaId?: string; posicao?: number; percent?: number; duracao?: number };
  try {
    dados = await request.json();
  } catch {
    return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  const { aulaId, posicao, percent, duracao } = dados;
  if (!aulaId || typeof posicao !== "number" || typeof percent !== "number" || !Number.isFinite(posicao) || !Number.isFinite(percent)) {
    return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  }

  const achada = acharAula(await jornadaDe(user), aulaId);
  if (!achada || achada.aula.estado === "trancada") return NextResponse.json({ erro: "Aula não liberada." }, { status: 403 });

  const r = await salvarProgresso(user, aulaId, { posicao, percent, duracao: typeof duracao === "number" ? duracao : undefined });
  return NextResponse.json({
    concluiu: r.concluiu,
    marcos: r.marcos.map((m) => ({ key: m.key, name: m.name, description: m.description, badge: m.badge })),
  });
}
