import type { Metadata } from "next";
import { CabecalhoAdmin, Secao } from "@/components/admin/base";
import { BotaoEnviar, FormAcao } from "@/components/admin/form-acao";
import { Campo, Chave, Input, Textarea } from "@/components/ui/campo";
import { Logo } from "@/components/logo";
import { getConfig } from "@/lib/config";
import { exigirEquipe } from "@/lib/sessao";
import { salvarConfiguracoes } from "./acoes";

export const metadata: Metadata = { title: "Configurações" };

export default async function PaginaConfiguracoes() {
  await exigirEquipe("configuracoes");
  const cfg = await getConfig();
  const semResend = !process.env.RESEND_API_KEY;
  return (
    <>
      <CabecalhoAdmin titulo="Configurações" descricao="Nome, logo, suporte e remetente dos e-mails. Os textos dos e-mails ficam em Automações." />
      <FormAcao acao={salvarConfiguracoes} className="max-w-[720px] space-y-4 lg:space-y-6">
        <Secao titulo="Marca">
          <div className="space-y-4">
            <Campo rotulo="Nome da área" htmlFor="nome" ajuda="Aparece no topo, no login e nos e-mails.">
              <Input id="nome" name="nome" defaultValue={cfg.nome} required maxLength={40} />
            </Campo>
            <Campo rotulo="Logo" htmlFor="logo" ajuda="PNG, JPG ou WebP até 1 MB, de preferência com fundo transparente. Sem logo, a área usa o nome.">
              <div className="mb-2 flex h-14 items-center rounded-botao border border-linha bg-fundo px-4">
                <Logo nome={cfg.nome} url={cfg.logoUrl} />
              </div>
              <input
                id="logo"
                name="logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="block w-full rounded-botao border border-linha-forte bg-superficie text-apoio file:mr-3 file:h-12 file:border-0 file:bg-acao-clara file:px-4 file:font-bold file:text-acao-escura"
              />
            </Campo>
            {cfg.logoUrl ? (
              <label className="flex min-h-12 items-center gap-2.5 text-apoio font-medium">
                <input type="checkbox" name="tirarLogo" className="size-5 accent-acao" />
                Tirar o logo e voltar a usar o nome
              </label>
            ) : null}
          </div>
        </Secao>

        <Secao titulo="Suporte" descricao="O botão Falar com o suporte abre esse WhatsApp com a mensagem pronta.">
          <div className="space-y-4">
            <Campo rotulo="WhatsApp do suporte" htmlFor="whatsapp" ajuda="Com código do país e DDD, só números. Ex.: 5511999999999">
              <Input id="whatsapp" name="whatsapp" type="tel" inputMode="numeric" defaultValue={cfg.whatsapp} required />
            </Campo>
            <Campo rotulo="Mensagem pronta" htmlFor="mensagemSuporte" ajuda="O e-mail que a aluna digitou entra no fim da mensagem.">
              <Textarea id="mensagemSuporte" name="mensagemSuporte" defaultValue={cfg.mensagemSuporte} rows={3} maxLength={400} />
            </Campo>
          </div>
        </Secao>

        <Secao titulo="E-mails e App">
          <div className="space-y-4">
            <Campo
              rotulo="Remetente dos e-mails"
              htmlFor="remetente"
              ajuda={
                semResend
                  ? "Falta a chave do Resend (RESEND_API_KEY) no servidor. Enquanto isso os e-mails só ficam gravados em Automações."
                  : "Precisa ser de um domínio verificado no Resend. Ex.: SDM <acesso@seudominio.com>"
              }
            >
              <Input id="remetente" name="remetente" defaultValue={cfg.remetente} placeholder="SDM <acesso@seudominio.com>" autoComplete="off" />
            </Campo>
            <Campo rotulo="Link base do App do SDM" htmlFor="appSdmUrl" ajuda='Usado pelos botões de aula que abrem "tela do App". Ex.: https://app.seudominio.com'>
              <Input id="appSdmUrl" name="appSdmUrl" defaultValue={cfg.appSdmUrl} placeholder="https://app.seudominio.com" autoComplete="off" autoCapitalize="none" />
            </Campo>
          </div>
        </Secao>

        <Secao titulo="Mural de primeiras vendas">
          <Chave name="muralAtivo" defaultChecked={cfg.muralAtivo} rotulo="Mostrar o mural pra alunas" ajuda="Só aparece quem aceitou. Desligado, o mural some da área." />
        </Secao>

        <BotaoEnviar largura="celular">Salvar configurações</BotaoEnviar>
      </FormAcao>
    </>
  );
}
