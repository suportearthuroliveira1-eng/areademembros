import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getConfig } from "@/lib/config";
import { getSessao } from "@/lib/sessao";
import { FormEntrar } from "./form-entrar";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaEntrar({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const [sessao, cfg, sp] = await Promise.all([getSessao(), getConfig(), searchParams]);
  if (sessao) redirect("/continuar");
  return (
    <FormEntrar
      whatsapp={cfg.whatsapp}
      mensagemSuporte={cfg.mensagemSuporte}
      aviso={sp.link === "vencido" ? "Esse link já foi usado ou venceu. Sem problema: é só digitar seu e-mail aqui embaixo." : null}
    />
  );
}
