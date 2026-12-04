"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Tabela, Td, Th } from "@/components/admin/base";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Botao } from "@/components/ui/botao";
import { Campo, Input, Textarea } from "@/components/ui/campo";
import { Chip } from "@/components/ui/chip";
import { Folha } from "@/components/ui/folha";
import { BarraProgresso } from "@/components/ui/progresso";
import { haQuanto, plural } from "@/lib/utils";
import { acaoEmMassa } from "@/app/admin/alunas/acoes";

export type LinhaTabela = {
  id: string;
  name: string;
  email: string;
  track: "pago" | "organico" | null;
  tags: string[];
  lastSeenAt: string | null;
  acesso: "ativo" | "pausado" | "sem_acesso";
  produtos: string[];
  percent: number;
  emRisco: boolean;
};

const ACESSO = {
  ativo: { texto: "Ativo", tom: "andamento" },
  pausado: { texto: "Pausado", tom: "pendente" },
  sem_acesso: { texto: "Sem acesso", tom: "trancada" },
} as const;

const TITULO = { etiquetar: "Etiquetar", pausar: "Pausar acesso", avisar: "Mandar aviso por e-mail" } as const;

export function TabelaAlunas({ linhas }: { linhas: LinhaTabela[] }) {
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [acao, setAcao] = useState<keyof typeof TITULO | null>(null);
  const router = useRouter();
  const todas = linhas.length > 0 && marcadas.size === linhas.length;

  function alternar(id: string) {
    setMarcadas((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  return (
    <>
      <Tabela>
        <thead>
          <tr>
            <Th className="w-12">
              <label className="grid size-8 place-items-center">
                <span className="sr-only">Marcar todas desta página</span>
                <input type="checkbox" className="size-5 accent-acao" checked={todas} onChange={() => setMarcadas(todas ? new Set() : new Set(linhas.map((l) => l.id)))} />
              </label>
            </Th>
            <Th>Aluna</Th>
            <Th>Acesso</Th>
            <Th>Trilha</Th>
            <Th className="w-40">Progresso</Th>
            <Th>Última atividade</Th>
            <Th>Etiquetas</Th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.id} className={marcadas.has(l.id) ? "bg-acao-clara/40" : "hover:bg-fundo/60"}>
              <Td>
                <label className="grid size-8 place-items-center">
                  <span className="sr-only">Marcar {l.name || l.email}</span>
                  <input type="checkbox" className="size-5 accent-acao" checked={marcadas.has(l.id)} onChange={() => alternar(l.id)} />
                </label>
              </Td>
              <Td>
                <Link href={`/admin/alunas/${l.id}`} className="block max-w-[260px] py-1">
                  <span className="block truncate font-bold text-texto hover:text-acao">{l.name || "Sem nome"}</span>
                  <span className="block truncate text-legenda text-suave">{l.email}</span>
                </Link>
              </Td>
              <Td>
                <Chip tom={ACESSO[l.acesso].tom}>{ACESSO[l.acesso].texto}</Chip>
                {l.produtos.length > 0 ? <span className="mt-1 block max-w-[180px] truncate text-legenda text-suave">{l.produtos.join(" · ")}</span> : null}
              </Td>
              <Td>{l.track === "pago" ? "Pago" : l.track === "organico" ? "Orgânico" : <span className="text-suave">Não escolheu</span>}</Td>
              <Td>
                <div className="flex items-center gap-2">
                  <BarraProgresso valor={l.percent} semCheck className="flex-1" rotulo={`Progresso de ${l.name || l.email}`} />
                  <span className="w-9 text-right text-legenda font-bold num">{l.percent}%</span>
                </div>
              </Td>
              <Td>
                <span className="whitespace-nowrap">{haQuanto(l.lastSeenAt)}</span>
                {l.emRisco ? (
                  <Chip tom="pendente" className="ml-2">
                    Em risco
                  </Chip>
                ) : null}
              </Td>
              <Td>
                <div className="flex max-w-[180px] flex-wrap gap-1">
                  {l.tags.map((t) => (
                    <Chip key={t}>{t}</Chip>
                  ))}
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Tabela>

      {marcadas.size > 0 ? (
        <div className="sticky bottom-3 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-card border border-linha bg-superficie p-3 shadow-leve">
          <span className="mr-auto px-1 text-apoio font-bold num">{plural(marcadas.size, "marcada", "marcadas")}</span>
          <Botao variante="neutro" tamanho="pequeno" onClick={() => setAcao("etiquetar")}>
            Etiquetar
          </Botao>
          <Botao variante="neutro" tamanho="pequeno" onClick={() => setAcao("avisar")}>
            Mandar aviso
          </Botao>
          <Botao variante="perigo" tamanho="pequeno" onClick={() => setAcao("pausar")}>
            Pausar
          </Botao>
        </div>
      ) : null}

      <Folha
        aberta={acao !== null}
        aoMudar={(a) => !a && setAcao(null)}
        lado="direita"
        titulo={acao ? TITULO[acao] : ""}
        descricao={`Vale pra ${plural(marcadas.size, "aluna marcada", "alunas marcadas")}.`}
      >
        {acao ? (
          <FormAcao
            acao={acaoEmMassa}
            className="space-y-4"
            aoConcluir={() => {
              setAcao(null);
              setMarcadas(new Set());
              router.refresh();
            }}
          >
            <input type="hidden" name="tipo" value={acao} />
            {[...marcadas].map((id) => (
              <input key={id} type="hidden" name="ids" value={id} />
            ))}
            {acao === "etiquetar" ? (
              <Campo rotulo="Etiqueta" htmlFor="am-etiqueta" ajuda="Pode colocar mais de uma, separadas por vírgula.">
                <Input id="am-etiqueta" name="etiqueta" required autoComplete="off" placeholder="turma-2" />
              </Campo>
            ) : null}
            {acao === "avisar" ? (
              <>
                <Campo rotulo="Assunto" htmlFor="am-assunto">
                  <Input id="am-assunto" name="assunto" required maxLength={120} />
                </Campo>
                <Campo rotulo="Mensagem" htmlFor="am-mensagem" ajuda="O e-mail sai com um botão pra abrir a área.">
                  <Textarea id="am-mensagem" name="mensagem" rows={6} required />
                </Campo>
              </>
            ) : null}
            {acao === "pausar" ? (
              <p className="rounded-botao bg-alerta-clara px-4 py-3 text-apoio font-medium text-alerta">
                Elas perdem o acesso na hora e caem na tela de suporte. Dá pra reativar depois na ficha de cada uma.
              </p>
            ) : null}
            <BotaoEnviar largura="total" variante={acao === "pausar" ? "perigo" : "principal"}>
              {acao === "etiquetar" ? "Colocar etiqueta" : acao === "avisar" ? "Mandar aviso" : "Pausar acesso"}
            </BotaoEnviar>
          </FormAcao>
        ) : null}
      </Folha>
    </>
  );
}
