"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Cloud, CloudOff, Download, ExternalLink, FileText, LoaderCircle, Smartphone } from "lucide-react";
import { Abas, Aba, ListaAbas, PainelAba } from "@/components/ui/abas";
import { Botao } from "@/components/ui/botao";
import { Textarea } from "@/components/ui/campo";
import { useToast } from "@/components/ui/toast";
import { FormAcao, BotaoEnviar } from "@/components/admin/form-acao";
import { useMarcos } from "@/components/aluna/marcos";
import { comentar, concluirAulaAcao, registrarClique, salvarAnotacao } from "@/app/(aluna)/acoes";
import { cn } from "@/lib/utils";

/* ------------------------------ botão principal --------------------------- */

export function BotaoConcluir({
  aulaId,
  concluida,
  proximaId,
  travaProxima,
  voltar,
  somenteLeitura,
}: {
  aulaId: string;
  concluida: boolean;
  proximaId: string | null;
  travaProxima: string | null;
  voltar: string;
  somenteLeitura: boolean;
}) {
  const router = useRouter();
  const avisar = useToast();
  const celebrar = useMarcos();
  const [indo, iniciar] = React.useTransition();

  const temProxima = !!proximaId || !!travaProxima;
  const rotulo = concluida ? (proximaId ? "Ir pra próxima" : "Voltar pro módulo") : temProxima ? "Concluir e ir pra próxima" : "Concluir aula";

  function clicar() {
    iniciar(async () => {
      if (concluida) {
        router.push(proximaId ? `/aula/${proximaId}?tocar=1` : voltar);
        return;
      }
      if (somenteLeitura) {
        avisar("Somente leitura: nada foi alterado.", "erro");
        return;
      }
      const r = await concluirAulaAcao(aulaId);
      if (r.erro) {
        avisar(r.erro, "erro");
        return;
      }
      celebrar(r.marcos ?? []);
      if (r.proximaId) {
        avisar("Aula concluída. Bora pra próxima?");
        router.push(`/aula/${r.proximaId}?tocar=1`);
      } else if (r.travaProxima) {
        avisar(`Aula concluída. ${r.travaProxima}`);
        window.dispatchEvent(new CustomEvent("sdm:aba", { detail: "tarefa" }));
        router.refresh();
      } else {
        avisar("Aula concluída. Boa!");
        router.push(voltar);
      }
    });
  }

  return (
    <Botao largura="celular" onClick={clicar} disabled={indo} aria-busy={indo}>
      {indo ? <LoaderCircle className="size-5 animate-spin" /> : !concluida ? <Check className="size-5" /> : null}
      {rotulo}
      {concluida && proximaId ? <ArrowRight className="size-5" /> : null}
    </Botao>
  );
}

/* ---------------------------------- abas ---------------------------------- */

export function AbasAula({
  abas,
  inicial,
}: {
  abas: { id: string; rotulo: string; aviso?: boolean; conteudo: React.ReactNode }[];
  inicial: string;
}) {
  const [aba, setAba] = React.useState(inicial);
  React.useEffect(() => {
    const ouvir = (e: Event) => {
      const alvo = (e as CustomEvent<string>).detail;
      if (abas.some((a) => a.id === alvo)) {
        setAba(alvo);
        document.getElementById("abas-aula")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    window.addEventListener("sdm:aba", ouvir);
    return () => window.removeEventListener("sdm:aba", ouvir);
  }, [abas]);
  return (
    <Abas value={aba} onValueChange={setAba} id="abas-aula" className="scroll-mt-[calc(56.25vw+60px)] md:scroll-mt-24">
      <ListaAbas aria-label="Conteúdo da aula">
        {abas.map((a) => (
          <Aba key={a.id} value={a.id}>
            {a.rotulo}
            {a.aviso ? <span className="ml-1.5 inline-block size-2 rounded-full bg-alerta align-middle" aria-label="pendente" /> : null}
          </Aba>
        ))}
      </ListaAbas>
      {abas.map((a) => (
        <PainelAba key={a.id} value={a.id}>
          {a.conteudo}
        </PainelAba>
      ))}
    </Abas>
  );
}

/* ----------------------------- botões do admin ---------------------------- */

export type BotaoDaAula = { id: string; label: string; url: string; style: "principal" | "secundario" | "texto"; target: "mesma" | "nova" | "app" };

export function BotoesAula({ botoes, appUrl }: { botoes: BotaoDaAula[]; appUrl: string }) {
  if (botoes.length === 0) return null;
  const destino = (b: BotaoDaAula) => (b.target === "app" && appUrl && b.url.startsWith("/") ? appUrl.replace(/\/$/, "") + b.url : b.url);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {botoes.map((b) => {
        const Icone = b.target === "app" ? Smartphone : /\.(pdf|csv|xlsx?|docx?|zip)(\?|$)/i.test(b.url) ? Download : ExternalLink;
        return (
          <Botao
            key={b.id}
            asChild
            tamanho="medio"
            // "principal" do admin é um destaque suave: o botão verde cheio da tela é sempre o de concluir.
            variante={b.style === "texto" ? "texto" : "secundario"}
            className={cn(b.style === "principal" && "border-transparent bg-acao-clara text-acao-escura hover:bg-acao-clara/70")}
          >
            <a
              href={destino(b)}
              target={b.target === "nova" ? "_blank" : undefined}
              rel={b.target === "nova" ? "noopener noreferrer" : undefined}
              onClick={() => void registrarClique(b.id)}
            >
              <Icone className="size-5" />
              {b.label}
            </a>
          </Botao>
        );
      })}
    </div>
  );
}

/* --------------------------------- materiais ------------------------------ */

export function Materiais({ arquivos }: { arquivos: { id: string; name: string; url: string; size: number }[] }) {
  if (arquivos.length === 0) return <p className="text-apoio text-suave">Esta aula não tem material pra baixar.</p>;
  return (
    <ul className="space-y-2">
      {arquivos.map((a) => (
        <li key={a.id}>
          <a href={a.url} target="_blank" rel="noopener noreferrer" download className="flex min-h-14 items-center gap-3 rounded-card border border-linha bg-superficie px-4 py-2 hover:border-acao">
            <FileText className="size-5 shrink-0 text-acao" />
            <span className="min-w-0 flex-1 truncate text-corpo font-medium">{a.name}</span>
            {a.size > 0 ? <span className="shrink-0 text-legenda text-suave num">{a.size > 1_048_576 ? `${(a.size / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(a.size / 1024))} KB`}</span> : null}
            <Download className="size-5 shrink-0 text-suave" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/* --------------------------------- anotações ------------------------------ */

/** Campo de texto que salva sozinho. As anotações aparecem no perfil, por aula. */
export function Anotacoes({ aulaId, inicial, somenteLeitura }: { aulaId: string; inicial: string; somenteLeitura: boolean }) {
  const [texto, setTexto] = React.useState(inicial);
  const [estado, setEstado] = React.useState<"parado" | "salvando" | "salvo" | "erro">("parado");
  const salvo = React.useRef(inicial);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const salvar = React.useCallback(
    async (valor: string) => {
      if (valor === salvo.current || somenteLeitura) return;
      setEstado("salvando");
      const r = await salvarAnotacao(aulaId, valor).catch(() => ({ erro: "x" }) as { erro: string });
      if ("erro" in r && r.erro) setEstado("erro");
      else {
        salvo.current = valor;
        setEstado("salvo");
      }
    },
    [aulaId, somenteLeitura],
  );

  function mudar(valor: string) {
    setTexto(valor);
    setEstado("parado");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void salvar(valor), 900);
  }

  return (
    <div>
      <label htmlFor="anotacao" className="sr-only">
        Minhas anotações desta aula
      </label>
      <Textarea
        id="anotacao"
        value={texto}
        onChange={(e) => mudar(e.target.value)}
        onBlur={() => void salvar(texto)}
        placeholder="Escreve aqui o que você não quer esquecer desta aula."
        className="min-h-40"
        readOnly={somenteLeitura}
      />
      <p className="mt-1.5 flex h-5 items-center gap-1.5 text-legenda text-suave" aria-live="polite">
        {estado === "salvando" ? (
          <>
            <LoaderCircle className="size-3.5 animate-spin" /> Salvando
          </>
        ) : estado === "salvo" ? (
          <>
            <Cloud className="size-3.5 text-acao" /> Salvo. Você também acha no seu perfil.
          </>
        ) : estado === "erro" ? (
          <>
            <CloudOff className="size-3.5 text-alerta" /> <span className="text-alerta">Não salvou. Confere a internet: eu tento de novo quando você digitar.</span>
          </>
        ) : (
          "Salva sozinho enquanto você escreve."
        )}
      </p>
    </div>
  );
}

/* -------------------------------- comentários ----------------------------- */

export function Comentarios({
  aulaId,
  lista,
  somenteLeitura,
}: {
  aulaId: string;
  lista: { id: string; nome: string; texto: string; quando: string; pendente: boolean }[];
  somenteLeitura: boolean;
}) {
  return (
    <div>
      {!somenteLeitura ? (
        <FormAcao acao={comentar.bind(null, aulaId)} limparAoConcluir>
          <label htmlFor="comentario" className="sr-only">
            Seu comentário
          </label>
          <Textarea id="comentario" name="comentario" placeholder="Ficou com dúvida ou quer contar como foi?" maxLength={1000} required />
          <BotaoEnviar variante="secundario" tamanho="medio" className="mt-2">
            Enviar comentário
          </BotaoEnviar>
        </FormAcao>
      ) : null}
      {lista.length === 0 ? (
        <p className="mt-4 text-apoio text-suave">Ninguém comentou ainda. Que tal ser a primeira?</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {lista.map((c) => (
            <li key={c.id} className="rounded-card border border-linha bg-superficie p-4">
              <p className="text-apoio font-bold">
                {c.nome} <span className="font-normal text-suave">· {c.quando}</span>
                {c.pendente ? <span className="ml-2 rounded-full bg-linha px-2 py-0.5 text-legenda font-bold text-suave">aguardando o time</span> : null}
              </p>
              <p className="mt-1 whitespace-pre-line text-corpo">{c.texto}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
