import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, PauseCircle } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { getConfig } from "@/lib/config";
import { getSessao } from "@/lib/sessao";
import { linkWhatsapp } from "@/lib/utils";

export const metadata: Metadata = { title: "Acesso pausado" };

export default async function AcessoPausado() {
  const [cfg, sessao] = await Promise.all([getConfig(), getSessao()]);
  const email = sessao?.usuario.email ?? "";
  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <div className="grid size-16 place-items-center rounded-full bg-alerta-clara text-alerta">
        <PauseCircle className="size-8" />
      </div>
      <h1 className="mt-5 text-titulo">Seu acesso está pausado.</h1>
      <p className="mt-2 text-corpo text-suave">
        Isso acontece quando o prazo do acesso termina ou quando a compra foi cancelada. Fala com o suporte que a gente resolve
        rapidinho.
      </p>
      <Botao asChild largura="total" className="mt-8">
        <a href={linkWhatsapp(cfg.whatsapp, `Oi! Meu acesso à área de membros do ${cfg.nome} está pausado. Meu e-mail: ${email}`)} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="size-5" />
          Falar com o suporte
        </a>
      </Botao>
      <Botao asChild variante="texto" tamanho="medio" className="mt-2">
        <Link href="/sair" prefetch={false}>
          Entrar com outro e-mail
        </Link>
      </Botao>
    </div>
  );
}
