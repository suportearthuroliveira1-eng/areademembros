import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { BannerModulo } from "@/components/capas";
import { LinhaAula, LinhaTarefa, TituloSecao } from "@/components/aluna/pecas";
import { Botao } from "@/components/ui/botao";
import { EstadoVazio } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { BarraProgresso } from "@/components/ui/progresso";
import { jornadaDe } from "@/lib/jornada";
import { exigirAluna } from "@/lib/sessao";
import { duracao, plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Módulo" };

export default async function PaginaModulo({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, v] = await Promise.all([params, exigirAluna()]);
  const jornada = await jornadaDe(v.usuario);
  const modulo = jornada.modulos.find((m) => m.id === id);
  if (!modulo) notFound();

  const proxima = modulo.aulas.find((a) => a.estado === "andamento") ?? modulo.aulas.find((a) => a.estado === "nova") ?? null;
  const comecou = modulo.aulasFeitas > 0 || modulo.aulas.some((a) => a.estado === "andamento");
  const tarefasSoltas = modulo.tarefas.filter((t) => !t.lessonId);

  return (
    <div className="md:px-8 md:py-6">
      <BannerModulo numero={modulo.number} titulo={modulo.title} cor={modulo.cor} imagem={modulo.bannerUrl} fase={modulo.fase.name}>
        <Link
          href="/aulas"
          className="absolute left-3 top-3 grid size-11 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/60"
          aria-label="Voltar pras aulas"
        >
          <ArrowLeft className="size-5" />
        </Link>
        {modulo.rascunho ? <Chip tom="escuro" className="absolute right-3 top-3">Rascunho</Chip> : null}
      </BannerModulo>

      <div className="px-4 pt-4 md:px-0">
        {modulo.bannerUrl ? <h1 className="text-titulo">{modulo.title}</h1> : null}
        <div className="flex items-center gap-3">
          <BarraProgresso valor={modulo.percent} rotulo="Progresso do módulo" className="flex-1" />
          <span className="text-apoio font-bold num">{modulo.percent}%</span>
        </div>
        <p className="mt-1.5 text-apoio text-suave num">
          {modulo.aulasFeitas} de {plural(modulo.totalAulas, "aula", "aulas")}
          {modulo.duracaoTotal ? ` · ${duracao(modulo.duracaoTotal)} no total` : ""}
          {modulo.extra ? " · trilha extra" : ""}
        </p>

        {modulo.trancado ? (
          <div className="mt-4 flex items-start gap-3 rounded-card bg-linha/60 p-4">
            <Lock className="mt-0.5 size-5 shrink-0 text-suave" />
            <div>
              <p className="text-corpo font-bold">Esse módulo ainda está trancado</p>
              <p className="text-apoio text-suave">{modulo.motivoTrava}</p>
            </div>
          </div>
        ) : proxima ? (
          <Botao asChild largura="celular" className="mt-4">
            <Link href={`/aula/${proxima.id}?tocar=1`}>
              {comecou ? "Continuar o módulo" : "Começar o módulo"}
              <ArrowRight className="size-5" />
            </Link>
          </Botao>
        ) : modulo.totalAulas > 0 && modulo.percent === 100 ? (
          <p className="mt-4 rounded-card bg-conquista-clara px-4 py-3 text-apoio font-bold text-conquista-escura">Módulo concluído. Pode rever as aulas quando quiser.</p>
        ) : null}

        {modulo.description ? <p className="mt-5 max-w-[680px] text-corpo text-suave">{modulo.description}</p> : null}

        <section className="mt-6" aria-labelledby="lista-aulas">
          <TituloSecao>
            <span id="lista-aulas">Aulas</span>
          </TituloSecao>
          {modulo.aulas.length ? (
            <ol className="space-y-2">
              {modulo.aulas.map((a) => (
                <li key={a.id}>
                  <LinhaAula aula={a} atual={proxima?.id === a.id && !modulo.trancado} />
                </li>
              ))}
            </ol>
          ) : (
            <EstadoVazio titulo="As aulas deste módulo estão chegando" texto="Assim que forem publicadas, elas aparecem aqui." />
          )}
        </section>

        {tarefasSoltas.length && !modulo.trancado ? (
          <section className="mt-8" aria-labelledby="tarefas-modulo">
            <TituloSecao>
              <span id="tarefas-modulo">Tarefas do módulo</span>
            </TituloSecao>
            <div className="space-y-2">
              {tarefasSoltas.map((t) => (
                <LinhaTarefa key={t.id} tarefa={t} modulo={modulo} href={`/tarefas?abrir=${t.id}`} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
