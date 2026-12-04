"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, BookOpen, ClipboardCheck, House, Search, Settings2, UserRound } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

const ABAS = [
  { href: "/inicio", texto: "Início", icone: House, casa: ["/inicio", "/avisos", "/busca", "/mural"] },
  { href: "/aulas", texto: "Aulas", icone: BookOpen, casa: ["/aulas", "/modulo", "/aula"] },
  { href: "/tarefas", texto: "Tarefas", icone: ClipboardCheck, casa: ["/tarefas"] },
  { href: "/perfil", texto: "Perfil", icone: UserRound, casa: ["/perfil", "/instalar"] },
] as const;

function ativa(caminho: string, casa: readonly string[]) {
  return casa.some((c) => caminho === c || caminho.startsWith(c + "/"));
}

/** Barra de baixo (celular) e barra lateral (desktop) com as mesmas quatro abas. */
export function Navegacao({ area, logo, tarefasPendentes, equipe }: { area: string; logo: string | null; tarefasPendentes: number; equipe: boolean }) {
  const caminho = usePathname();
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col border-r border-linha bg-superficie p-3 md:flex">
        <Link href="/inicio" className="mb-4 flex h-12 items-center px-3">
          <Logo nome={area} url={logo} />
        </Link>
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {ABAS.map((aba) => {
            const on = ativa(caminho, aba.casa);
            return (
              <Link
                key={aba.href}
                href={aba.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center gap-3 rounded-botao px-3 text-corpo font-bold transition-colors duration-150",
                  on ? "bg-acao-clara text-acao-escura" : "text-suave hover:bg-fundo hover:text-texto",
                )}
              >
                <aba.icone className="size-5" />
                <span className="flex-1">{aba.texto}</span>
                {aba.href === "/tarefas" && tarefasPendentes > 0 ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-alerta px-1.5 text-legenda font-bold text-white num">{tarefasPendentes}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        {equipe ? (
          <Link href="/admin" className="mt-auto flex h-12 items-center gap-3 rounded-botao px-3 text-apoio font-bold text-suave hover:bg-fundo hover:text-texto">
            <Settings2 className="size-5" />
            Painel admin
          </Link>
        ) : null}
      </aside>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-linha bg-superficie pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {ABAS.map((aba) => {
          const on = ativa(caminho, aba.casa);
          return (
            <Link
              key={aba.href}
              href={aba.href}
              aria-current={on ? "page" : undefined}
              className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-legenda font-bold transition-colors duration-150", on ? "text-acao" : "text-suave")}
            >
              <span className={cn("grid h-7 w-14 place-items-center rounded-full transition-colors duration-150", on && "bg-acao-clara")}>
                <aba.icone className="size-5" />
              </span>
              {aba.texto}
              {aba.href === "/tarefas" && tarefasPendentes > 0 ? (
                <span className="absolute left-1/2 top-2 ml-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-alerta px-1 text-[10px] leading-none text-white num">
                  {tarefasPendentes}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

/** Topo com busca e sino. Na tela da aula some no celular: o vídeo fica colado no topo. */
export function Topo({ area, logo, temAvisoNovo }: { area: string; logo: string | null; temAvisoNovo: boolean }) {
  const caminho = usePathname();
  const naAula = caminho.startsWith("/aula/");
  return (
    <header
      className={cn(
        "sticky top-0 z-20 h-14 items-center gap-3 border-b border-linha bg-fundo/95 px-4 backdrop-blur md:flex md:h-16 md:px-8",
        naAula ? "hidden" : "flex",
      )}
    >
      <Link href="/inicio" className="md:hidden">
        <Logo nome={area} url={logo} />
      </Link>
      <form action="/busca" role="search" className="ml-auto hidden w-full max-w-sm md:block md:ml-0">
        <label className="relative block">
          <span className="sr-only">Buscar aulas</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-suave" />
          <input
            name="q"
            type="search"
            placeholder="Buscar aulas"
            className="h-11 w-full rounded-full border border-linha-forte bg-superficie pl-11 pr-4 text-apoio placeholder:text-suave/70 focus:border-acao focus:outline-none"
          />
        </label>
      </form>
      <div className="ml-auto flex items-center">
        <Link href="/busca" className="grid size-12 place-items-center rounded-full text-texto hover:bg-linha md:hidden" aria-label="Buscar aulas">
          <Search className="size-6" />
        </Link>
        <Link href="/avisos" className="relative -mr-2 grid size-12 place-items-center rounded-full text-texto hover:bg-linha md:mr-0" aria-label={temAvisoNovo ? "Avisos (tem aviso novo)" : "Avisos"}>
          <Bell className="size-6" />
          {temAvisoNovo ? <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-alerta ring-2 ring-fundo" aria-hidden /> : null}
        </Link>
      </div>
    </header>
  );
}
