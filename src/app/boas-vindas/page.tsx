import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { ProvedorToast } from "@/components/ui/toast";
import { getConfig } from "@/lib/config";
import { ETAPAS } from "@/lib/jornada";
import { exigirAluna } from "@/lib/sessao";
import { Onboarding } from "./onboarding";

export const metadata: Metadata = { title: "Boas-vindas" };

/** Primeiro acesso: 3 telas, 60 segundos. Só a primeira é obrigatória. */
export default async function BoasVindas() {
  const v = await exigirAluna();
  if (v.equipe) redirect("/admin");
  if (v.usuario.onboardedAt || v.somenteLeitura) redirect("/inicio");
  const cfg = await getConfig();
  return (
    <ProvedorToast>
      <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(24px,env(safe-area-inset-top))]">
        <div className="flex justify-center">
          <Logo nome={cfg.nome} url={cfg.logoUrl} />
        </div>
        <Onboarding nomeInicial={v.usuario.name} etapas={[...ETAPAS]} area={cfg.nome} />
      </main>
    </ProvedorToast>
  );
}
