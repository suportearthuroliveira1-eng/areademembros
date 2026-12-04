import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Signpost } from "lucide-react";
import { CartaoModulo } from "@/components/aluna/pecas";
import { EscolherTrilha } from "@/components/aluna/trilha";
import { Botao } from "@/components/ui/botao";
import { Card, EstadoVazio } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { BarraProgresso } from "@/components/ui/progresso";
import { jornadaDe } from "@/lib/jornada";
import { exigirAluna } from "@/lib/sessao";

export const metadata: Metadata = { title: "Aulas" };

export default async function Aulas() {
  const v = await exigirAluna();
  const jornada = await jornadaDe(v.usuario);
  const emAndamento = jornada.continuar?.modulo ?? null;
  const temTrilhas = jornada.fases.some((f) => f.trilha === "pago" || f.trilha === "organico");

  return (
    <div className="px-4 py-6 md:px-8">
      <h1 className="text-display">Aulas</h1>

      {emAndamento ? (
        <Card className="mt-4 p-4 md:flex md:items-center md:gap-6">
          <div className="min-w-0 flex-1">
            <p className="text-apoio font-bold text-suave">Módulo em andamento</p>
            <p className="mt-0.5 text-corpo font-bold">
              <span className="num">{emAndamento.number}</span> · {emAndamento.title}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <BarraProgresso valor={emAndamento.percent} rotulo="Progresso do módulo" className="flex-1" />
              <span className="text-apoio font-bold num">{emAndamento.percent}%</span>
            </div>
          </div>
          <Botao asChild largura="celular" className="mt-4 md:mt-0">
            <Link href={`/modulo/${emAndamento.id}`}>
              Abrir o módulo em andamento
              <ArrowRight className="size-5" />
            </Link>
          </Botao>
        </Card>
      ) : null}

      {jornada.fases.length === 0 ? (
        <EstadoVazio className="mt-6" titulo="As aulas estão chegando" texto="Assim que o primeiro módulo for publicado, ele aparece aqui." />
      ) : null}

      <div className="mt-8 space-y-10">
        {jornada.fases.map((fase) => {
          const escolhida = !!jornada.trilha && fase.trilha === jornada.trilha;
          const primeiraTrilha = temTrilhas && !jornada.trilha && fase.trilha === "pago";
          return (
            <section key={fase.id} aria-labelledby={`fase-${fase.id}`}>
              {primeiraTrilha ? (
                <Card className="mb-6 flex items-start gap-3 p-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-acao-clara text-acao">
                    <Signpost className="size-5" />
                  </span>
                  <div className="flex-1">
                    <p className="text-corpo font-bold">Pago ou Orgânico?</p>
                    <p className="text-apoio text-suave">A trilha que você escolher entra na sua jornada. A outra fica aberta como extra.</p>
                    <EscolherTrilha atual={null}>
                      <Botao variante="secundario" tamanho="medio" className="mt-3">
                        Escolher minha trilha
                      </Botao>
                    </EscolherTrilha>
                  </div>
                </Card>
              ) : null}
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="size-3 shrink-0 rounded-full" style={{ background: fase.color }} aria-hidden />
                <h2 id={`fase-${fase.id}`} className="text-subtitulo">
                  {fase.name}
                </h2>
                {escolhida ? <Chip tom="andamento">Sua trilha</Chip> : null}
                {fase.extra ? <Chip tom="nova">Trilha extra</Chip> : null}
              </div>
              {fase.extra ? <p className="-mt-1 mb-3 text-apoio text-suave">Não conta na sua jornada. Assista se quiser ir além.</p> : null}
              <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
                {fase.modulos.map((m) => (
                  <CartaoModulo key={m.id} modulo={m} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
