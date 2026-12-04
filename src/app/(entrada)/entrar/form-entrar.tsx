"use client";

import { useActionState, useRef, useState } from "react";
import { LoaderCircle, MessageCircle } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { Input } from "@/components/ui/campo";
import { linkWhatsapp, sugerirEmail } from "@/lib/utils";
import { entrar, type EstadoLogin } from "../acoes";

const inicial: EstadoLogin = { etapa: "email", email: "" };

export function FormEntrar({ whatsapp, mensagemSuporte, aviso }: { whatsapp: string; mensagemSuporte: string; aviso: string | null }) {
  const [estado, acao, enviando] = useActionState(entrar, inicial);
  const [email, setEmail] = useState("");
  const [ignorada, setIgnorada] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);

  // Corretor de domínio: enquanto ela digita (gmial, hotmal, .con) e também quando o servidor não acha.
  const sugestaoLocal = sugerirEmail(email);
  const sugestao = sugestaoLocal ?? (estado.erro === "nao_achei" && estado.email === email.trim().toLowerCase() ? estado.sugestao : null);
  const mostrarSugestao = sugestao && sugestao !== ignorada;

  const naSenha = estado.etapa === "senha";
  const erroAtual = estado.email === email.trim().toLowerCase() || naSenha ? estado.erro : null;

  function aceitar() {
    if (!sugestao) return;
    setEmail(sugestao);
    // envia já com o e-mail certo: 1 toque pra aceitar
    requestAnimationFrame(() => form.current?.requestSubmit());
  }

  return (
    <form ref={form} action={acao} className="flex flex-1 flex-col" noValidate>
      <h1 className="text-center text-titulo">{naSenha ? "Senha da equipe" : "Entre com o e-mail que você usou na compra"}</h1>
      {naSenha ? <p className="mt-2 text-center text-apoio text-suave">{estado.email}</p> : null}

      {aviso && !estado.erro ? <p className="mt-4 rounded-botao bg-acao-clara px-4 py-3 text-apoio font-medium text-acao-escura">{aviso}</p> : null}

      <div className="mt-8">
        <label htmlFor="email" className="sr-only">
          Seu e-mail
        </label>
        <Input
          id="email"
          name="email"
          type={naSenha ? "hidden" : "email"}
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="seuemail@gmail.com"
          value={naSenha ? estado.email : email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!erroAtual}
          aria-describedby="ajuda-email"
          autoFocus
          required
        />
        {naSenha ? (
          <>
            <label htmlFor="senha" className="sr-only">
              Senha da equipe
            </label>
            <Input id="senha" name="senha" type="password" autoComplete="current-password" placeholder="Sua senha" autoFocus required />
          </>
        ) : null}
      </div>

      <div id="ajuda-email" aria-live="polite" className="mt-3 space-y-3">
        {!naSenha && mostrarSugestao ? (
          <div className="rounded-botao border border-linha-forte bg-superficie p-4">
            <p className="text-corpo">
              Você quis dizer <strong className="break-all">{sugestao}</strong>?
            </p>
            <div className="mt-3 flex gap-2">
              <Botao variante="secundario" tamanho="medio" className="flex-1" onClick={aceitar}>
                Sim, é esse
              </Botao>
              <Botao variante="texto" tamanho="medio" onClick={() => setIgnorada(sugestao)}>
                Não
              </Botao>
            </div>
          </div>
        ) : null}

        {erroAtual === "invalido" ? <Erro>Confere o e-mail: parece que faltou alguma coisa.</Erro> : null}
        {erroAtual === "limite" ? <Erro>Espera 15 minutinhos e tenta de novo.</Erro> : null}
        {erroAtual === "senha_errada" ? <Erro>Essa senha não bateu. Tenta de novo com calma.</Erro> : null}
        {erroAtual === "sem_senha" ? <Erro>Você ainda não criou sua senha. Abre o convite que chegou no seu e-mail e cria por lá.</Erro> : null}
        {erroAtual === "nao_achei" ? (
          <div className="rounded-botao bg-alerta-clara p-4">
            <p className="text-corpo font-medium text-alerta">Não achei esse e-mail. Confere se é o mesmo da compra?</p>
            <Botao asChild variante="secundario" tamanho="medio" largura="total" className="mt-3">
              <a href={linkWhatsapp(whatsapp, mensagemSuporte + estado.email)} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="size-5" />
                Falar com o suporte
              </a>
            </Botao>
          </div>
        ) : null}
      </div>

      <Botao type="submit" largura="total" className="mt-5" disabled={enviando} aria-busy={enviando}>
        {enviando ? <LoaderCircle className="size-5 animate-spin" /> : null}
        Entrar
      </Botao>

      {!naSenha ? <p className="mt-4 text-center text-apoio text-suave">Sem senha e sem código. É só o e-mail.</p> : null}
    </form>
  );
}

function Erro({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-botao bg-alerta-clara px-4 py-3 text-corpo font-medium text-alerta">
      {children}
    </p>
  );
}
