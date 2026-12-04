import { NextResponse, type NextRequest } from "next/server";

const COOKIE_SESSAO = "sdm_sessao";
const COOKIE_APARELHO = "sdm_aparelho";
const NOVENTA_DIAS = 90 * 24 * 60 * 60;

/**
 * Roda antes de cada página:
 * - dá um id pro aparelho (limite de tentativas e lista de aparelhos conectados);
 * - renova o cookie da sessão por mais 90 dias a cada visita.
 * A checagem de verdade (sessão válida, acesso ativo) é feita no servidor em cada tela.
 */
export function proxy(request: NextRequest) {
  const resposta = NextResponse.next();
  const seguro = process.env.NODE_ENV === "production";

  if (!request.cookies.get(COOKIE_APARELHO)) {
    resposta.cookies.set(COOKIE_APARELHO, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      secure: seguro,
      path: "/",
      maxAge: 400 * 24 * 60 * 60,
    });
  }

  const sessao = request.cookies.get(COOKIE_SESSAO)?.value;
  const caminho = request.nextUrl.pathname;
  const trocaSessao = caminho.startsWith("/entrar") || caminho.startsWith("/criar-senha");
  if (sessao && request.method === "GET" && !trocaSessao) {
    resposta.cookies.set(COOKIE_SESSAO, sessao, {
      httpOnly: true,
      sameSite: "lax",
      secure: seguro,
      path: "/",
      maxAge: NOVENTA_DIAS,
    });
  }
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/webhooks|api/cron|api/arquivos|icones|videos|sw.js|offline.html|manifest.webmanifest|favicon.ico).*)"],
};
