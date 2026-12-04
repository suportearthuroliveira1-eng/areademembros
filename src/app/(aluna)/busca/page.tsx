import type { Metadata } from "next";
import { Search } from "lucide-react";
import { LinhaAula } from "@/components/aluna/pecas";
import { EstadoVazio } from "@/components/ui/card";
import { jornadaDe } from "@/lib/jornada";
import { exigirAluna } from "@/lib/sessao";
import { plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Buscar" };

const limpar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/<[^>]+>/g, " ")
    .toLowerCase();

export default async function Busca({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [sp, v] = await Promise.all([searchParams, exigirAluna()]);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const termos = limpar(q).split(/\s+/).filter(Boolean);
  const jornada = await jornadaDe(v.usuario);
  const achadas = termos.length
    ? jornada.modulos.flatMap((m) =>
        m.aulas
          .filter((a) => {
            const alvo = limpar(`${a.number} ${a.title} ${a.description} ${m.title}`);
            return termos.every((t) => alvo.includes(t));
          })
          .map((a) => ({ aula: a, modulo: m })),
      )
    : [];

  return (
    <div className="px-4 py-6 md:px-8">
      <h1 className="text-display">Buscar</h1>
      <form action="/busca" role="search" className="mt-4 max-w-xl">
        <label className="relative block">
          <span className="sr-only">Buscar aulas por título ou descrição</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-suave" />
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="O que você quer achar?"
            autoFocus={!q}
            enterKeyHint="search"
            className="h-[52px] w-full rounded-botao border border-linha-forte bg-superficie pl-12 pr-4 text-corpo placeholder:text-suave/70 focus:border-acao focus:outline-none"
          />
        </label>
      </form>

      {q ? (
        achadas.length ? (
          <>
            <p className="mt-5 text-apoio text-suave num">
              {plural(achadas.length, "aula encontrada", "aulas encontradas")} pra “{q}”
            </p>
            <ol className="mt-3 space-y-2">
              {achadas.slice(0, 50).map(({ aula }) => (
                <li key={aula.id}>
                  <LinhaAula aula={aula} />
                </li>
              ))}
            </ol>
          </>
        ) : (
          <EstadoVazio
            className="mt-6"
            icone={<Search className="size-6" />}
            titulo={`Não achei nada pra “${q}”`}
            texto="Tenta uma palavra só, tipo “página” ou “anúncio”."
          />
        )
      ) : (
        <p className="mt-5 text-apoio text-suave">Busca pelo título ou pela descrição da aula.</p>
      )}
    </div>
  );
}
