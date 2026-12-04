import type { Metadata } from "next";
import { EntrarAutomatico } from "./entrar-automatico";

export const metadata: Metadata = { title: "Entrando" };

/**
 * Link do e-mail "Seu acesso chegou". A página envia o token sozinha;
 * assim o antivírus do e-mail (que só abre o link) não gasta o uso único.
 */
export default async function PaginaLink({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <EntrarAutomatico token={token} />;
}
