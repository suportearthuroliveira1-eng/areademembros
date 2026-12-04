import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { BadgeCheck, CircleX } from "lucide-react";
import { db } from "@/db";
import { certificates } from "@/db/schema";
import { Logo } from "@/components/logo";
import { getConfig } from "@/lib/config";
import { dataExtenso } from "@/lib/utils";

export const metadata: Metadata = { title: "Validar certificado" };

/** Página pública: confere se um certificado é verdadeiro pelo código. */
export default async function Validar({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const limpo = decodeURIComponent(codigo).trim().toUpperCase().slice(0, 40);
  const [[cert], cfg] = await Promise.all([db.select().from(certificates).where(eq(certificates.code, limpo)).limit(1), getConfig()]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col items-center px-6 py-10 text-center">
      <Logo nome={cfg.nome} url={cfg.logoUrl} />
      {cert ? (
        <>
          <span className="mt-10 grid size-16 place-items-center rounded-full bg-conquista-clara text-conquista-escura">
            <BadgeCheck className="size-8" />
          </span>
          <h1 className="mt-5 text-titulo">Certificado verdadeiro</h1>
          <p className="mt-3 text-corpo text-suave">Este certificado foi emitido pelo {cfg.nome} para</p>
          <p className="mt-1 font-titulo text-display font-semibold text-acao">{cert.name}</p>
          <p className="mt-3 text-corpo text-suave">em {dataExtenso(cert.issuedAt)}, pela conclusão da jornada completa do Sistema Dólar Mundial.</p>
          <p className="mt-6 rounded-botao bg-linha px-4 py-2 text-apoio font-bold num">{cert.code}</p>
        </>
      ) : (
        <>
          <span className="mt-10 grid size-16 place-items-center rounded-full bg-alerta-clara text-alerta">
            <CircleX className="size-8" />
          </span>
          <h1 className="mt-5 text-titulo">Não achei esse certificado</h1>
          <p className="mt-3 text-corpo text-suave">Confere se o código foi digitado igual ao que está no PDF. Ele começa com SDM e tem dois blocos de 5 caracteres.</p>
          <p className="mt-6 break-all rounded-botao bg-linha px-4 py-2 text-apoio font-bold">{limpo}</p>
        </>
      )}
    </main>
  );
}
