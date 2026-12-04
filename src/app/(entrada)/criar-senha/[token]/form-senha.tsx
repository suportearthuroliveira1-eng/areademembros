"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { Campo, Input } from "@/components/ui/campo";
import { criarSenha, type EstadoSenha } from "../../acoes";

export function FormSenha({ token }: { token: string }) {
  const [estado, acao, enviando] = useActionState(criarSenha.bind(null, token), {} as EstadoSenha);
  return (
    <form action={acao} className="flex flex-1 flex-col">
      <h1 className="text-center text-titulo">Crie sua senha da equipe</h1>
      <p className="mt-2 text-center text-corpo text-suave">Ela é pedida só pra quem é do time, depois do e-mail.</p>
      <Campo rotulo="Senha" htmlFor="senha" erro={estado.erro} ajuda="Pelo menos 8 caracteres." className="mt-8">
        <Input id="senha" name="senha" type="password" autoComplete="new-password" minLength={8} required autoFocus />
      </Campo>
      <Botao type="submit" largura="total" className="mt-5" disabled={enviando}>
        {enviando ? <LoaderCircle className="size-5 animate-spin" /> : null}
        Salvar e entrar
      </Botao>
    </form>
  );
}
