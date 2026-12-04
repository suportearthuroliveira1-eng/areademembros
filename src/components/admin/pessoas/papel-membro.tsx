"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { FormAcao } from "@/components/admin/form-acao";
import { Select } from "@/components/ui/campo";
import type { Resultado } from "@/lib/resultado";

/** Select de papel que salva ao trocar. */
export function PapelMembro({ acao, papel, nome }: { acao: (a: Resultado, f: FormData) => Promise<Resultado>; papel: string; nome: string }) {
  const botao = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  return (
    <FormAcao acao={acao} aoConcluir={() => router.refresh()}>
      <Select name="papel" defaultValue={papel} aria-label={`Papel de ${nome}`} className="h-12 w-full text-apoio sm:w-36" onChange={() => botao.current?.click()}>
        <option value="dono">Dono</option>
        <option value="admin">Admin</option>
        <option value="editor">Editor</option>
        <option value="suporte">Suporte</option>
      </Select>
      <button ref={botao} type="submit" hidden aria-hidden tabIndex={-1} />
    </FormAcao>
  );
}
