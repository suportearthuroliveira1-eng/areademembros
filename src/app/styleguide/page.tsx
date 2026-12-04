import type { Metadata } from "next";
import { ArrowRight, BookOpen, Check } from "lucide-react";
import { CapaModulo } from "@/components/capas";
import { Logo } from "@/components/logo";
import { Selo } from "@/components/selo";
import { Botao } from "@/components/ui/botao";
import { Campo, Input, Select, Textarea } from "@/components/ui/campo";
import { Avatar, Card, EstadoVazio, Skeleton } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Anel, BarraProgresso } from "@/components/ui/progresso";

export const metadata: Metadata = { title: "Guia de estilo", robots: { index: false } };

const CORES = [
  ["fundo", "#FAF7F2", "bg-fundo"],
  ["superfície", "#FFFFFF", "bg-superficie"],
  ["linha", "#EDE7DD", "bg-linha"],
  ["texto", "#1C1A17", "bg-texto"],
  ["suave", "#6B645B", "bg-suave"],
  ["ação", "#0F5C4A", "bg-acao"],
  ["ação escura", "#0A4537", "bg-acao-escura"],
  ["ação clara", "#E3EFEA", "bg-acao-clara"],
  ["conquista", "#C8A15A", "bg-conquista"],
  ["alerta", "#B4532A", "bg-alerta"],
  ["player", "#121110", "bg-player"],
] as const;

const FASES = [
  ["Começo e fundamentos", "#0F5C4A"],
  ["Sua decisão", "#5B3A5E"],
  ["Trilha Pago", "#1D4E5F"],
  ["Trilha Orgânico", "#9C4A2B"],
  ["Primeira venda", "#8A6A2E"],
  ["Escala", "#2B2A28"],
  ["Bônus", "#6B2234"],
] as const;

const TIPOS = [
  ["Display", "32/38 · Fraunces 600", "font-titulo text-display"],
  ["Título", "24/30 · Fraunces 600", "font-titulo text-titulo"],
  ["Subtítulo", "20/28 · Fraunces 600", "font-titulo text-subtitulo"],
  ["Corpo", "16/24 · Plus Jakarta Sans 400", "text-corpo"],
  ["Apoio", "14/20 · Plus Jakarta Sans 500", "text-apoio font-medium"],
  ["Legenda", "12/16 · Plus Jakarta Sans 700", "text-legenda font-bold"],
] as const;

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-titulo text-titulo">{titulo}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Vitrine do design system: tudo que aparece nas telas nasce destas peças. */
export default function Styleguide() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <Logo />
      <h1 className="mt-6 font-titulo text-display">Guia de estilo</h1>
      <p className="mt-2 max-w-xl text-corpo text-suave">As peças que montam a área de membros. Um botão verde por tela, toque mínimo de 48 px e texto que conversa.</p>

      <Bloco titulo="Cores">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CORES.map(([nome, hex, classe]) => (
            <li key={nome} className="overflow-hidden rounded-card border border-linha bg-superficie">
              <div className={`h-16 border-b border-linha ${classe}`} />
              <p className="px-3 pt-2 text-apoio font-bold">{nome}</p>
              <p className="px-3 pb-2 text-legenda text-suave">{hex}</p>
            </li>
          ))}
        </ul>
        <h3 className="mt-6 text-apoio font-bold text-suave">Cor de cada fase</h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {FASES.map(([nome, cor]) => (
            <li key={nome} className="inline-flex h-8 items-center gap-2 rounded-full border border-linha bg-superficie px-3 text-apoio font-medium">
              <span className="size-3 rounded-full" style={{ background: cor }} />
              {nome}
            </li>
          ))}
        </ul>
      </Bloco>

      <Bloco titulo="Tipografia">
        <Card className="divide-y divide-linha p-0">
          {TIPOS.map(([nome, medida, classe]) => (
            <div key={nome} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
              <p className={classe}>{nome}: seu primeiro dólar</p>
              <p className="text-legenda text-suave">{medida}</p>
            </div>
          ))}
        </Card>
      </Bloco>

      <Bloco titulo="Botões">
        <div className="flex flex-wrap items-center gap-3">
          <Botao>
            Continuar de onde parei <ArrowRight className="size-5" />
          </Botao>
          <Botao variante="secundario">Secundário</Botao>
          <Botao variante="neutro">Neutro</Botao>
          <Botao variante="texto">Só texto</Botao>
          <Botao variante="perigo">Pausar acesso</Botao>
          <Botao disabled>Desligado</Botao>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Botao tamanho="medio">Médio</Botao>
          <Botao tamanho="pequeno" variante="secundario">
            Pequeno
          </Botao>
          <Botao tamanho="icone" variante="neutro" aria-label="Concluir">
            <Check className="size-5" />
          </Botao>
        </div>
      </Bloco>

      <Bloco titulo="Estados e chips">
        <div className="flex flex-wrap gap-2">
          <Chip tom="nova">Nova</Chip>
          <Chip tom="andamento">Em andamento</Chip>
          <Chip tom="concluida">Concluída</Chip>
          <Chip tom="trancada">Trancada</Chip>
          <Chip tom="pendente">Pendente</Chip>
          <Chip tom="neutro">Neutro</Chip>
          <Chip tom="acao">Ação</Chip>
        </div>
      </Bloco>

      <Bloco titulo="Progresso">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="space-y-4">
            <BarraProgresso valor={28} rotulo="Progresso da jornada" />
            <BarraProgresso valor={65} rotulo="Progresso do módulo" fina />
            <BarraProgresso valor={100} rotulo="Módulo concluído" />
          </Card>
          <Card className="flex items-center gap-6">
            <Anel valor={66} rotulo="2 de 3 dias">
              <span className="text-apoio font-bold">2/3</span>
            </Anel>
            <Anel valor={100} tamanho={72} rotulo="Meta batida">
              <span className="text-apoio font-bold">3/3</span>
            </Anel>
          </Card>
        </div>
      </Bloco>

      <Bloco titulo="Capas e selos">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <CapaModulo numero="0" titulo="Comece por aqui" cor="#0F5C4A" />
          <CapaModulo numero="5" titulo="Pago ou orgânico?" cor="#5B3A5E" />
          <CapaModulo numero="P1" titulo="Preparando sua conta" cor="#1D4E5F" />
          <CapaModulo numero="O1" titulo="Seu perfil que vende" cor="#9C4A2B" />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-6">
          <Selo icone="passo" />
          <Selo icone="base" />
          <Selo icone="escala" conquistado={false} />
          <Avatar nome="Bia Martins" />
        </div>
      </Bloco>

      <Bloco titulo="Campos">
        <Card className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Seu e-mail" htmlFor="sg-email" ajuda="O mesmo que você usou na compra.">
            <Input id="sg-email" type="email" placeholder="voce@gmail.com" />
          </Campo>
          <Campo rotulo="Com erro" htmlFor="sg-erro" erro="Não achei esse e-mail. Confere se digitou certinho.">
            <Input id="sg-erro" defaultValue="bia@gmial.com" aria-invalid />
          </Campo>
          <Campo rotulo="Trilha" htmlFor="sg-trilha">
            <Select id="sg-trilha" defaultValue="pago">
              <option value="pago">Pago</option>
              <option value="organico">Orgânico</option>
            </Select>
          </Campo>
          <Campo rotulo="Sua resposta" htmlFor="sg-texto">
            <Textarea id="sg-texto" rows={3} placeholder="Conta em uma frase." />
          </Campo>
        </Card>
      </Bloco>

      <Bloco titulo="Vazio e carregando">
        <div className="grid gap-4 sm:grid-cols-2">
          <EstadoVazio icone={<BookOpen className="size-6" />} titulo="Nada por aqui ainda" texto="Quando você salvar uma anotação, ela aparece aqui." />
          <Card className="space-y-3">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-12 w-full" />
          </Card>
        </div>
      </Bloco>
    </main>
  );
}
