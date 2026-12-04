import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const BUCKET = process.env.SUPABASE_BUCKET || "sdm";
export const PASTA_LOCAL = path.join(process.cwd(), ".uploads");

function nomeSeguro(nome: string) {
  const ext = (nome.match(/\.[a-zA-Z0-9]{1,8}$/)?.[0] ?? "").toLowerCase();
  const base = nome
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/[^\w-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40)
    .toLowerCase();
  return `${base || "arquivo"}-${randomBytes(6).toString("hex")}${ext}`;
}

export const TAMANHO_MAX = 10 * 1024 * 1024;

/**
 * Guarda um arquivo e devolve a URL pública.
 * Com SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY usa o Supabase Storage;
 * sem isso grava em .uploads (só desenvolvimento).
 */
export async function salvarArquivo(arquivo: File, pasta: string): Promise<{ url: string; nome: string; tamanho: number }> {
  if (arquivo.size > TAMANHO_MAX) throw new Error("Esse arquivo passa de 10 MB. Tenta um menor.");
  const caminho = `${pasta}/${nomeSeguro(arquivo.name)}`;
  const bytes = Buffer.from(await arquivo.arrayBuffer());

  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && chave) {
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(url, chave, { auth: { persistSession: false } });
    let envio = await supabase.storage.from(BUCKET).upload(caminho, bytes, { contentType: arquivo.type || undefined });
    if (envio.error && /not found/i.test(envio.error.message)) {
      await supabase.storage.createBucket(BUCKET, { public: true });
      envio = await supabase.storage.from(BUCKET).upload(caminho, bytes, { contentType: arquivo.type || undefined });
    }
    if (envio.error) throw new Error(`Não consegui guardar o arquivo: ${envio.error.message}`);
    return { url: supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl, nome: arquivo.name, tamanho: arquivo.size };
  }

  const destino = path.join(PASTA_LOCAL, caminho);
  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(destino, bytes);
  return { url: `/api/arquivos/${caminho}`, nome: arquivo.name, tamanho: arquivo.size };
}

/** Lê um arquivo de um FormData; devolve null se o campo veio vazio. */
export function arquivoDoForm(form: FormData, campo: string): File | null {
  const v = form.get(campo);
  if (v && typeof v === "object" && "size" in v && (v as File).size > 0) return v as File;
  return null;
}
