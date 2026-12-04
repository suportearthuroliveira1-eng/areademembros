"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { announcements, type FiltroAviso, type Trilha } from "@/db/schema";
import { registrarAcao } from "@/lib/auditoria";
import { enviarEmailsDoAviso } from "@/lib/avisos";
import { falha, ok, type Resultado } from "@/lib/resultado";
import { exigirEquipe } from "@/lib/sessao";
import { arquivoDoForm, salvarArquivo } from "@/lib/storage";
import { deInputData } from "@/lib/utils";

const CANAIS = ["banner", "sino", "email"];

export async function salvarAviso(_a: Resultado, form: FormData): Promise<Resultado> {
  const eu = await exigirEquipe("avisos");
  const id = String(form.get("id") ?? "");
  const title = String(form.get("titulo") ?? "").trim();
  const channels = form.getAll("canais").map(String).filter((c) => CANAIS.includes(c));
  if (!title) return falha("Dê um título pro aviso.");
  if (channels.length === 0) return falha("Escolha pelo menos um lugar pro aviso aparecer: banner, sino ou e-mail.");

  const linkUrl = String(form.get("link") ?? "").trim();
  if (linkUrl && !/^(https?:\/\/|\/)/i.test(linkUrl)) return falha("O link precisa começar com https:// (ou com / se for uma tela da área).");

  const trilha = String(form.get("trilha") ?? "");
  const filter: FiltroAviso = {};
  if (String(form.get("publico")) === "filtro") {
    if (trilha === "pago" || trilha === "organico") filter.trilha = trilha as Trilha;
    const moduloId = String(form.get("modulo") ?? "");
    if (moduloId) filter.moduloId = moduloId;
    const etiqueta = String(form.get("etiqueta") ?? "").trim();
    if (etiqueta) filter.etiqueta = etiqueta;
    if (Object.keys(filter).length === 0) return falha("Escolha pelo menos um filtro (trilha, módulo ou etiqueta) ou marque Todas as alunas.");
  }

  let publishAt = new Date();
  if (String(form.get("quando")) === "agendado") {
    const d = deInputData(String(form.get("publicar_em") ?? ""));
    if (!d) return falha("Pra agendar, escolha o dia e a hora em que o aviso sai.");
    publishAt = d;
  }
  const endsAt = deInputData(String(form.get("ate") ?? ""));
  if (endsAt && endsAt <= publishAt) return falha("A data de fim precisa ser depois da data em que o aviso entra no ar.");

  let imageUrl: string | null | undefined;
  try {
    const img = arquivoDoForm(form, "imagem");
    if (img) {
      if (!img.type.startsWith("image/")) return falha("Esse arquivo não é uma imagem. Use JPG, PNG ou WebP.");
      imageUrl = (await salvarArquivo(img, "avisos")).url;
    } else if (form.get("remover_imagem")) imageUrl = null;
  } catch (e) {
    return falha(e instanceof Error ? e.message : "Não consegui guardar a imagem. Tenta de novo.");
  }

  const dados = {
    channels,
    title,
    body: String(form.get("texto") ?? "").trim(),
    linkUrl: linkUrl || null,
    filter,
    endsAt,
    ...(imageUrl !== undefined ? { imageUrl } : {}),
  };

  let avisoId = id;
  if (id) {
    const [antes] = await db.select().from(announcements).where(eq(announcements.id, id)).limit(1);
    if (!antes) return falha("Não achei esse aviso. Atualize a página.");
    // aviso que já está no ar mantém a data original, a não ser que seja reagendado
    const manterData = String(form.get("quando")) !== "agendado" && antes.publishAt <= new Date();
    await db.update(announcements).set({ ...dados, publishAt: manterData ? antes.publishAt : publishAt }).where(eq(announcements.id, id));
  } else {
    const [novo] = await db.insert(announcements).values({ ...dados, publishAt, createdBy: eu.id }).returning();
    avisoId = novo.id;
  }

  let enviados = 0;
  if (channels.includes("email") && publishAt <= new Date()) enviados = await enviarEmailsDoAviso(avisoId);

  await registrarAcao(eu.id, id ? "Editou aviso" : "Criou aviso", { tipo: "aviso", id: avisoId, detalhe: title });
  revalidatePath("/", "layout");
  if (enviados > 0) return ok(`Aviso salvo e e-mail enviado pra ${enviados === 1 ? "1 aluna" : enviados + " alunas"}.`);
  return ok(publishAt > new Date() ? "Aviso agendado." : "Aviso salvo.");
}

export async function apagarAviso(id: string): Promise<Resultado> {
  const eu = await exigirEquipe("avisos");
  const [a] = await db.select({ title: announcements.title }).from(announcements).where(eq(announcements.id, id)).limit(1);
  await db.delete(announcements).where(eq(announcements.id, id));
  await registrarAcao(eu.id, "Apagou aviso", { tipo: "aviso", id, detalhe: a?.title });
  revalidatePath("/", "layout");
  return ok("Aviso apagado.");
}
