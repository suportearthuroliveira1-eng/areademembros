"use client";

import { useRouter } from "next/navigation";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Campo, Input, Select } from "@/components/ui/campo";
import type { Resultado } from "@/lib/resultado";

export type ModuloOpcao = { id: string; number: string; title: string; fase: string };

export function FormProduto({
  acao,
  modulos,
  produto,
  marcados,
  textoBotao,
  children,
}: {
  acao: (a: Resultado, f: FormData) => Promise<Resultado>;
  modulos: ModuloOpcao[];
  produto?: { name: string; platform: string; externalId: string | null };
  marcados?: string[];
  textoBotao: string;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const set = new Set(marcados ?? []);
  const fases = [...new Set(modulos.map((m) => m.fase))];
  return (
    <FormAcao acao={acao} aoConcluir={() => router.refresh()} limparAoConcluir={!produto} className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Campo rotulo="Nome do produto">
          <Input name="nome" defaultValue={produto?.name ?? ""} required className="h-12" aria-label="Nome do produto" />
        </Campo>
        <Campo rotulo="Plataforma">
          <Select name="plataforma" defaultValue={produto?.platform ?? "hubla"} className="h-12" aria-label="Plataforma">
            <option value="hubla">Hubla</option>
            <option value="lastlink">Lastlink</option>
            <option value="hotmart">Hotmart</option>
            <option value="manual">Manual (sem checkout)</option>
          </Select>
        </Campo>
        <Campo rotulo="Id no checkout" ajuda="O id que a plataforma manda no webhook.">
          <Input name="externo" defaultValue={produto?.externalId ?? ""} className="h-12" autoComplete="off" aria-label="Id no checkout" />
        </Campo>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-apoio font-bold">Módulos que este produto libera</legend>
        {modulos.length === 0 ? (
          <p className="text-apoio text-suave">Ainda não tem módulo. Crie em Conteúdo e volte aqui pra ligar.</p>
        ) : (
          <div className="space-y-2">
            {fases.map((fase) => (
              <div key={fase}>
                <p className="text-legenda font-bold uppercase tracking-wide text-suave">{fase}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                  {modulos
                    .filter((m) => m.fase === fase)
                    .map((m) => (
                      <label key={m.id} className="flex min-h-11 items-center gap-2.5 py-1 text-apoio">
                        <input type="checkbox" name="modulos" value={m.id} defaultChecked={set.has(m.id)} className="size-5 shrink-0 accent-acao" />
                        <span className="min-w-0 truncate">
                          <strong className="num">{m.number}</strong> · {m.title}
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <BotaoEnviar variante={produto ? "secundario" : "principal"} tamanho="medio">
          {textoBotao}
        </BotaoEnviar>
        {children}
      </div>
    </FormAcao>
  );
}
