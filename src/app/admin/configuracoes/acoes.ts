"use server";

import { revalidatePath } from "next/cache";
import { registrarAcao } from "@/lib/auditoria";
import { salvarConfig, type Config } from "@/lib/config";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { exigirEquipe } from "@/lib/sessao";
import { arquivoDoForm, salvarArquivo } from "@/lib/storage";

export async function salvarConfiguracoes(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("configuracoes");
  const nome = String(form.get("nome") ?? "").trim().slice(0, 40);
  const whatsapp = String(form.get("whatsapp") ?? "").replace(/\D/g, "");
  const remetente = String(form.get("remetente") ?? "").trim().slice(0, 160);
  const appSdmUrl = String(form.get("appSdmUrl") ?? "").trim().slice(0, 300);
  if (!nome) return falha("Dá um nome pra área. É ele que aparece no topo e nos e-mails.");
  if (whatsapp.length < 10 || whatsapp.length > 15) return falha("O WhatsApp precisa ter o código do país e o DDD, só números. Ex.: 5511999999999");
  if (remetente && !/^[^<>]*<?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/.test(remetente)) return falha('O remetente precisa ser um e-mail, assim: SDM <acesso@seudominio.com>');
  if (appSdmUrl && !/^(https?:\/\/|[a-z][a-z0-9+.-]*:\/\/)/i.test(appSdmUrl)) return falha("O link do App precisa começar com https:// (ou o endereço do app, tipo sdm://).");

  const mudancas: Partial<Config> = {
    nome,
    whatsapp,
    mensagemSuporte: String(form.get("mensagemSuporte") ?? "").slice(0, 400),
    remetente,
    appSdmUrl,
    muralAtivo: form.get("muralAtivo") === "on",
  };
  if (form.get("tirarLogo") === "on") mudancas.logoUrl = null;
  const logo = arquivoDoForm(form, "logo");
  if (logo) {
    if (!/^image\/(png|jpeg|webp)$/.test(logo.type)) return falha("O logo precisa ser PNG, JPG ou WebP.");
    if (logo.size > 1024 * 1024) return falha("Esse logo passa de 1 MB. Usa uma versão menor.");
    try {
      mudancas.logoUrl = (await salvarArquivo(logo, "marca")).url;
    } catch (e) {
      return falha(e instanceof Error ? e.message : "Não consegui guardar o logo. Tenta de novo.");
    }
  }
  await salvarConfig(mudancas);
  await registrarAcao(eu.id, "Salvou configurações", { tipo: "configuracoes", detalhe: nome });
  revalidatePath("/", "layout");
  return ok("Configurações salvas.");
}
