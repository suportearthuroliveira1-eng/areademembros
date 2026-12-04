"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Trophy,
  UserCog,
  Users,
  Zap,
} from "lucide-react";
import { Folha } from "@/components/ui/folha";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

const ICONES = {
  visao: LayoutDashboard,
  alunas: Users,
  conteudo: BookOpen,
  tarefas: ClipboardCheck,
  marcos: Trophy,
  avisos: Bell,
  automacoes: Zap,
  produtos: Package,
  equipe: UserCog,
  configuracoes: Settings,
} as const;

export type ItemNav = { href: string; texto: string; icone: keyof typeof ICONES; contador?: number };

function Itens({ itens, aoClicar }: { itens: ItemNav[]; aoClicar?: () => void }) {
  const caminho = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5">
      {itens.map((item) => {
        const Icone = ICONES[item.icone];
        const ativo = item.href === "/admin" ? caminho === "/admin" : caminho.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={aoClicar}
            aria-current={ativo ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-botao px-3 text-apoio font-bold transition-colors duration-150",
              ativo ? "bg-acao-clara text-acao-escura" : "text-suave hover:bg-fundo hover:text-texto",
            )}
          >
            <Icone className="size-5 shrink-0" />
            <span className="flex-1">{item.texto}</span>
            {item.contador ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-alerta px-1.5 text-legenda font-bold text-white num">{item.contador}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

function Rodape({ nome, papel }: { nome: string; papel: string }) {
  return (
    <div className="mt-auto border-t border-linha pt-3">
      <p className="truncate px-3 text-apoio font-bold">{nome}</p>
      <p className="px-3 text-legenda text-suave">{papel}</p>
      <Link href="/inicio" className="mt-2 flex h-11 items-center gap-3 rounded-botao px-3 text-apoio font-bold text-suave hover:bg-fundo hover:text-texto">
        <ExternalLink className="size-5" />
        Ver a área da aluna
      </Link>
      {/* rota que apaga o cookie: precisa ser navegação completa */}
      <a href="/sair" className="flex h-11 items-center gap-3 rounded-botao px-3 text-apoio font-bold text-suave hover:bg-fundo hover:text-texto">
        <LogOut className="size-5" />
        Sair
      </a>
    </div>
  );
}

export function NavAdmin({ itens, nome, papel, area }: { itens: ItemNav[]; nome: string; papel: string; area: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      {/* desktop: barra lateral */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-linha bg-superficie p-3 lg:flex">
        <Link href="/admin" className="mb-4 flex h-12 items-center px-3">
          <Logo nome={area} />
          <span className="ml-2 rounded-full bg-linha px-2 py-0.5 text-legenda font-bold text-suave">admin</span>
        </Link>
        <Itens itens={itens} />
        <Rodape nome={nome} papel={papel} />
      </aside>

      {/* celular: topo com menu */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-linha bg-superficie px-4 lg:hidden">
        <Link href="/admin" className="flex items-center">
          <Logo nome={area} />
          <span className="ml-2 rounded-full bg-linha px-2 py-0.5 text-legenda font-bold text-suave">admin</span>
        </Link>
        <Folha
          aberta={aberto}
          aoMudar={setAberto}
          titulo="Menu"
          gatilho={
            <button type="button" className="-mr-2 grid size-12 place-items-center rounded-full" aria-label="Abrir menu">
              <Menu className="size-6" />
            </button>
          }
        >
          <div className="flex flex-col gap-3">
            <Itens itens={itens} aoClicar={() => setAberto(false)} />
            <Rodape nome={nome} papel={papel} />
          </div>
        </Folha>
      </header>
    </>
  );
}
