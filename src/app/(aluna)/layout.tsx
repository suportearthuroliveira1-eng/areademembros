import { redirect } from "next/navigation";
import { Eye } from "lucide-react";
import { Navegacao, Topo } from "@/components/aluna/navegacao";
import { ProvedorMarcos } from "@/components/aluna/marcos";
import { ProvedorToast } from "@/components/ui/toast";
import { avisosPara } from "@/lib/avisos";
import { getConfig } from "@/lib/config";
import { jornadaDe, tarefasDaJornada } from "@/lib/jornada";
import { marcosNaoVistos } from "@/lib/marcos";
import { exigirAluna } from "@/lib/sessao";
import { primeiroNome } from "@/lib/utils";
import { sairVerComo } from "./acoes";

export default async function LayoutAluna({ children }: { children: React.ReactNode }) {
  const v = await exigirAluna();
  if (!v.equipe && !v.somenteLeitura && !v.usuario.onboardedAt) redirect("/boas-vindas");

  const [cfg, jornada, sino, naoVistos] = await Promise.all([
    getConfig(),
    jornadaDe(v.usuario),
    avisosPara(v.usuario, "sino"),
    v.somenteLeitura || v.equipe ? Promise.resolve([]) : marcosNaoVistos(v.usuario.id),
  ]);
  const pendentes = tarefasDaJornada(jornada).filter((x) => x.tarefa.estado === "pendente" || x.tarefa.estado === "ajuste").length;
  const visto = v.usuario.bellSeenAt?.getTime() ?? 0;
  const temAvisoNovo = sino.some((a) => a.publishAt.getTime() > visto);

  return (
    <ProvedorToast>
      <ProvedorMarcos iniciais={naoVistos}>
        <Navegacao area={cfg.nome} logo={cfg.logoUrl} tarefasPendentes={pendentes} equipe={v.equipe} />
        <div className="md:pl-56">
          {v.somenteLeitura ? (
            <form action={sairVerComo} className="flex min-h-12 items-center justify-between gap-3 bg-texto px-4 py-2 text-apoio font-bold text-white md:px-8">
              <span className="flex items-center gap-2">
                <Eye className="size-5 shrink-0" />
                Vendo como {primeiroNome(v.usuario.name)} (somente leitura)
              </span>
              <button type="submit" className="h-10 shrink-0 rounded-botao bg-white/15 px-3 hover:bg-white/25">
                Voltar pro admin
              </button>
            </form>
          ) : null}
          <Topo area={cfg.nome} logo={cfg.logoUrl} temAvisoNovo={temAvisoNovo} />
          <main className="mx-auto w-full max-w-[1200px] pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-12">{children}</main>
        </div>
      </ProvedorMarcos>
    </ProvedorToast>
  );
}
