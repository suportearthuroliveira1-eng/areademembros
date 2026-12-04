"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, Pencil } from "lucide-react";
import { BotaoAcao, BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Botao } from "@/components/ui/botao";
import { Campo, Input } from "@/components/ui/campo";
import { Avatar } from "@/components/ui/card";
import { Folha } from "@/components/ui/folha";
import { atualizarPerfil, desconectarAparelho, entrarNoMural, sairDoMural } from "../acoes";

export function EditarPerfil({ nome, foto }: { nome: string; foto: string | null }) {
  const [aberta, setAberta] = React.useState(false);
  const [previa, setPrevia] = React.useState<string | null>(foto);
  const router = useRouter();
  return (
    <Folha
      aberta={aberta}
      aoMudar={setAberta}
      titulo="Editar perfil"
      gatilho={
        <Botao variante="secundario" largura="celular">
          <Pencil className="size-5" />
          Editar perfil
        </Botao>
      }
    >
      <FormAcao
        acao={atualizarPerfil}
        aoConcluir={() => {
          setAberta(false);
          router.refresh();
        }}
      >
        <label className="mt-2 flex cursor-pointer items-center gap-4">
          <Avatar nome={nome} foto={previa} tamanho={72} />
          <span className="inline-flex h-12 items-center gap-2 rounded-botao border border-linha-forte px-4 text-apoio font-bold">
            <Camera className="size-5" />
            Trocar foto
          </span>
          <input
            type="file"
            name="foto"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setPrevia(URL.createObjectURL(f));
            }}
          />
        </label>
        <Campo rotulo="Como você quer ser chamada" htmlFor="nome-perfil" className="mt-5">
          <Input id="nome-perfil" name="nome" defaultValue={nome} maxLength={60} required />
        </Campo>
        <BotaoEnviar largura="total" className="mt-5">
          Salvar
        </BotaoEnviar>
      </FormAcao>
    </Folha>
  );
}

export function BotaoDesconectar({ id }: { id: string }) {
  const router = useRouter();
  return (
    <BotaoAcao variante="texto" tamanho="medio" className="-mr-3 shrink-0" acao={() => desconectarAparelho(id)} aoConcluir={() => router.refresh()}>
      Desconectar
    </BotaoAcao>
  );
}

export function FormMural({ noMural, pais }: { noMural: boolean; pais: string }) {
  const router = useRouter();
  if (noMural) {
    return (
      <BotaoAcao variante="texto" tamanho="medio" className="-ml-2 mt-2" acao={sairDoMural} aoConcluir={() => router.refresh()} confirmar="Tirar seu nome do mural?">
        Sair do mural
      </BotaoAcao>
    );
  }
  return (
    <FormAcao acao={entrarNoMural} aoConcluir={() => router.refresh()} className="mt-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="pais" className="sr-only">
          País da venda
        </label>
        <Input id="pais" name="pais" defaultValue={pais} placeholder="País da venda (ex.: Estados Unidos)" maxLength={40} required className="sm:flex-1" />
        <BotaoEnviar variante="secundario">Quero aparecer</BotaoEnviar>
      </div>
    </FormAcao>
  );
}
