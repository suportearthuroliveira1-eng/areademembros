import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Award, ClipboardCheck, PartyPopper, Signpost } from "lucide-react";
import { MiniaturaAula } from "@/components/capas";
import { MapaJornada } from "@/components/aluna/mapa";
import { CartaoModulo, LinhaTarefa, TituloSecao } from "@/components/aluna/pecas";
import { EscolherTrilha } from "@/components/aluna/trilha";
import { Botao } from "@/components/ui/botao";
import { Card } from "@/components/ui/card";
import { Anel, BarraProgresso } from "@/components/ui/progresso";
import { ultimaAtividade } from "@/lib/atividade";
import { avisosPara } from "@/lib/avisos";
import { ETAPAS, jornadaDe, tarefasDaJornada } from "@/lib/jornada";
import { getSequencia } from "@/lib/sequencia";
import { exigirAluna } from "@/lib/sessao";
import { cn, diasDesde, duracao, plural, primeiroNome } from "@/lib/utils";

export const metadata: Metadata = { title: "Início" };

const DIAS = ["S", "T", "Q", "Q", "S", "S", "D"];

export default async function Inicio() {
  const v = await exigirAluna();
  const [jornada, sequencia, banners, ultima] = await Promise.all([
    jornadaDe(v.usuario),
    getSequencia(v.usuario.id),
    avisosPara(v.usuario, "banner"),
    ultimaAtividade(v.usuario.id),
  ]);
  const cont = jornada.continuar;
  const comecou = jornada.aulasFeitas > 0 || (cont?.aula.percent ?? 0) > 0;
  const voltou = !!ultima && diasDesde(ultima) >= 14;
  const falta = cont ? Math.max(0, cont.aula.durationSec - cont.aula.positionSec) : 0;
  const proximasTarefas = tarefasDaJornada(jornada)
    .filter((x) => x.tarefa.estado === "pendente" || x.tarefa.estado === "ajuste")
    .sort((a, b) => Number(b.tarefa.estado === "ajuste") - Number(a.tarefa.estado === "ajuste"))
    .slice(0, 2);
  const banner = banners[0];
  const modulo5Feito = jornada.modulos.some((m) => m.stage === 5 && m.track === "nucleo" && m.percent === 100);
  const pedirTrilha = !jornada.trilha && modulo5Feito;

  return (
    <div className="space-y-8 px-4 py-6 md:px-8">
      {/* saudação + progresso da jornada */}
      <section aria-labelledby="saudacao">
        <h1 id="saudacao" className="text-display">
          {voltou ? `Bem-vinda de volta, ${primeiroNome(v.usuario.name)}` : `Oi, ${primeiroNome(v.usuario.name)}`}
        </h1>
        <p className="mt-1 text-corpo text-suave">
          {jornada.concluida ? (
            "Você concluiu a jornada inteira."
          ) : jornada.percent > 0 ? (
            <>
              Você já fez <strong className="font-bold text-texto num">{jornada.percent}%</strong> do caminho.
            </>
          ) : (
            "Seu caminho até a primeira venda começa agora."
          )}
        </p>
        <BarraProgresso valor={jornada.percent} rotulo="Progresso da jornada" className="mt-3" />
      </section>

      {/* card grande: o próximo passo */}
      {cont ? (
        <Card className="overflow-hidden md:flex md:items-stretch">
          <Link href={`/aula/${cont.aula.id}?tocar=1`} className="block md:w-[46%] md:shrink-0" aria-hidden tabIndex={-1}>
            <MiniaturaAula
              numero={cont.aula.number}
              titulo={cont.aula.title}
              cor={cont.aula.cor}
              imagem={cont.aula.thumbUrl}
              className="rounded-none md:h-full"
            >
              {cont.aula.percent > 0 ? (
                <div className="absolute inset-x-3 bottom-3">
                  <BarraProgresso valor={cont.aula.percent} fina escura rotulo="Quanto você já assistiu" />
                </div>
              ) : null}
            </MiniaturaAula>
          </Link>
          <div className="flex flex-1 flex-col p-4 md:justify-center md:p-6">
            {voltou ? <p className="mb-2 rounded-botao bg-acao-clara px-3 py-2 text-apoio font-medium text-acao-escura">Que bom te ver. Você estava aqui:</p> : null}
            <p className="text-apoio font-bold text-suave">
              Módulo <span className="num">{cont.modulo.number}</span> · {cont.modulo.title}
            </p>
            <h2 className="mt-1 text-subtitulo md:text-titulo">
              <span className="num">{cont.aula.number}</span> · {cont.aula.title}
            </h2>
            <p className="mt-1 text-apoio text-suave num">
              {cont.aula.percent > 0 ? `${cont.aula.percent}% assistido` : "Ainda não começou"}
              {falta > 0 ? ` · ${cont.aula.percent > 0 ? "faltam" : "dura"} ${duracao(falta)}` : ""}
            </p>
            <Botao asChild largura="total" className="mt-4">
              <Link href={`/aula/${cont.aula.id}?tocar=1`}>
                {comecou ? "Continuar de onde parei" : "Começar pela aula 1"}
                <ArrowRight className="size-5" />
              </Link>
            </Botao>
          </div>
        </Card>
      ) : (
        <Card className="flex flex-col items-center p-6 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-conquista-clara text-conquista-escura">
            <PartyPopper className="size-7" />
          </span>
          <h2 className="mt-3 text-titulo">Você está em dia com as aulas</h2>
          <p className="mt-1 text-corpo text-suave">
            {jornada.concluida ? "Seu certificado está te esperando no perfil." : "Quando uma aula nova abrir, ela aparece aqui."}
          </p>
          <Botao asChild largura="celular" className="mt-4">
            <Link href={jornada.concluida ? "/perfil#certificado" : "/aulas"}>
              {jornada.concluida ? (
                <>
                  <Award className="size-5" />
                  Ver meu certificado
                </>
              ) : (
                "Ver todas as aulas"
              )}
            </Link>
          </Botao>
        </Card>
      )}

      {pedirTrilha ? (
        <Card className="flex items-start gap-3 border-acao p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-acao-clara text-acao">
            <Signpost className="size-5" />
          </span>
          <div className="flex-1">
            <h2 className="font-sans text-corpo font-bold">Hora de escolher sua trilha</h2>
            <p className="text-apoio text-suave">Pago ou Orgânico: a que você escolher entra na sua jornada.</p>
            <EscolherTrilha atual={null}>
              <Botao variante="secundario" tamanho="medio" className="mt-3">
                Escolher minha trilha
              </Botao>
            </EscolherTrilha>
          </div>
        </Card>
      ) : null}

      {/* mapa da jornada */}
      <section aria-labelledby="mapa">
        <TituloSecao>
          <span id="mapa">Seu caminho</span>
        </TituloSecao>
        <Card className="px-4 py-5">
          <MapaJornada etapas={ETAPAS} atual={jornada.etapaAtual} concluida={jornada.concluida} />
        </Card>
      </section>

      {/* sequência semanal */}
      <section aria-labelledby="sequencia">
        <Card className="flex items-center gap-4 p-4">
          <Anel valor={(sequencia.diasNaSemana / sequencia.meta) * 100} tamanho={64} rotulo={`${sequencia.diasNaSemana} de ${sequencia.meta} dias nesta semana`}>
            <span className="text-apoio font-bold num">
              {Math.min(sequencia.diasNaSemana, sequencia.meta)}/{sequencia.meta}
            </span>
          </Anel>
          <div className="min-w-0 flex-1">
            <h2 id="sequencia" className="font-sans text-corpo font-bold">
              {sequencia.semanas > 0 ? plural(sequencia.semanas, "semana seguida", "semanas seguidas") : "Sua semana de estudo"}
            </h2>
            <p className="text-apoio text-suave">
              {sequencia.diasNaSemana >= sequencia.meta
                ? "Meta da semana batida. Boa!"
                : `Estude em ${sequencia.meta} dias da semana. ${sequencia.diasNaSemana === 0 ? "Hoje já conta." : `Falta${sequencia.meta - sequencia.diasNaSemana === 1 ? "" : "m"} ${sequencia.meta - sequencia.diasNaSemana}.`}`}
            </p>
            <ol className="mt-2 flex gap-1.5" aria-label="Dias desta semana">
              {sequencia.dias.map((feito, i) => (
                <li
                  key={i}
                  aria-label={`${["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"][i]}: ${feito ? "estudou" : "não estudou"}`}
                  className={cn(
                    "grid size-7 place-items-center rounded-full text-legenda font-bold",
                    feito ? "bg-acao text-white" : i === sequencia.hoje ? "border-2 border-acao text-acao" : "bg-linha text-suave",
                  )}
                >
                  {DIAS[i]}
                </li>
              ))}
            </ol>
          </div>
        </Card>
      </section>

      {/* 2 próximas tarefas */}
      <section aria-labelledby="tarefas">
        <TituloSecao
          acao={
            <Link href="/tarefas" className="flex h-8 items-center text-apoio font-bold text-acao hover:underline">
              Ver todas
            </Link>
          }
        >
          <span id="tarefas">Próximas tarefas</span>
        </TituloSecao>
        {proximasTarefas.length ? (
          <div className="space-y-2">
            {proximasTarefas.map(({ tarefa, modulo }) => (
              <LinhaTarefa key={tarefa.id} tarefa={tarefa} modulo={modulo} href={`/tarefas?abrir=${tarefa.id}`} />
            ))}
          </div>
        ) : (
          <p className="flex items-center gap-2 rounded-card border border-dashed border-linha-forte px-4 py-4 text-apoio text-suave">
            <ClipboardCheck className="size-5 shrink-0 text-acao" />
            Você está em dia com as tarefas.
          </p>
        )}
      </section>

      {/* banner de aviso do admin */}
      {banner ? (
        <section aria-label="Aviso">
          {banner.imageUrl ? (
            <a href={banner.linkUrl ?? "/avisos"} className="block overflow-hidden rounded-card border border-linha">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={banner.imageUrl} alt={banner.title} className="aspect-[5/2] w-full object-cover" />
            </a>
          ) : (
            <Card className="relative overflow-hidden border-0 bg-acao p-5 text-white">
              <span className="absolute -right-6 -top-10 size-36 rounded-full bg-white/10" aria-hidden />
              <p className="text-legenda font-bold uppercase tracking-[0.14em] text-white/80">Aviso</p>
              <h2 className="mt-1 text-subtitulo">{banner.title}</h2>
              {banner.body ? <p className="mt-1 max-w-xl text-apoio text-white/90">{banner.body}</p> : null}
              {banner.linkUrl ? (
                <Botao asChild variante="claro" tamanho="pequeno" className="mt-3">
                  <a href={banner.linkUrl}>Abrir</a>
                </Botao>
              ) : null}
            </Card>
          )}
        </section>
      ) : null}

      {/* carrossel de módulos */}
      <section aria-labelledby="modulos">
        <TituloSecao
          acao={
            <Link href="/aulas" className="flex h-8 items-center text-apoio font-bold text-acao hover:underline">
              Ver todos
            </Link>
          }
        >
          <span id="modulos">Módulos</span>
        </TituloSecao>
        <div className="sem-barra -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:-mx-8 md:px-8">
          {jornada.modulos.map((m) => (
            <CartaoModulo key={m.id} modulo={m} className="w-[38vw] max-w-[168px] shrink-0 snap-start" />
          ))}
        </div>
      </section>
    </div>
  );
}
