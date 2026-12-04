import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { PASTA_LOCAL } from "@/lib/storage";

const TIPOS: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".vtt": "text/vtt; charset=utf-8",
  ".mp4": "video/mp4",
  ".csv": "text/csv; charset=utf-8",
};

/** Serve os uploads locais (só quando não há Supabase Storage configurado). */
export async function GET(_req: Request, { params }: { params: Promise<{ caminho: string[] }> }) {
  const { caminho } = await params;
  const alvo = path.join(PASTA_LOCAL, ...caminho);
  if (!alvo.startsWith(PASTA_LOCAL + path.sep)) return new NextResponse("Não encontrado", { status: 404 });
  try {
    const info = await stat(alvo);
    if (!info.isFile()) throw new Error();
    const bytes = await readFile(alvo);
    const ext = path.extname(alvo).toLowerCase();
    const tipo = TIPOS[ext];
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": tipo ?? "application/octet-stream",
        "Content-Length": String(info.size),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        // tipos desconhecidos (html, svg…) nunca abrem no navegador
        ...(tipo ? {} : { "Content-Disposition": "attachment" }),
      },
    });
  } catch {
    return new NextResponse("Não encontrado", { status: 404 });
  }
}
