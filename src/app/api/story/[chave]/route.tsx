import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { marcosDaAluna } from "@/lib/marcos";
import { exigirAluna } from "@/lib/sessao";
import { dataExtenso, primeiroNome } from "@/lib/utils";

const fonte = (arquivo: string) => readFile(path.join(process.cwd(), "src/assets/fonts", arquivo));

/** Card de story 1080x1920 do marco, gerado na hora. */
export async function GET(_req: Request, { params }: { params: Promise<{ chave: string }> }) {
  const [{ chave }, v] = await Promise.all([params, exigirAluna()]);
  const marco = (await marcosDaAluna(v.usuario.id)).find((m) => m.key === chave && m.conquistadoEm);
  if (!marco) return NextResponse.json({ erro: "Esse selo ainda não é seu. Continue a jornada que ele chega." }, { status: 404 });

  const [cfg, fraunces, jakarta, jakartaB] = await Promise.all([
    getConfig(),
    fonte("fraunces-latin-600-normal.woff"),
    fonte("plus-jakarta-sans-latin-500-normal.woff"),
    fonte("plus-jakarta-sans-latin-700-normal.woff"),
  ]);
  const ouro = "#C8A15A";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "150px 90px 140px",
          background: "linear-gradient(to top, #0F5C4A 0%, #121110 78%)",
          color: "#FFFFFF",
          fontFamily: "Jakarta",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontFamily: "Fraunces", fontSize: 64, color: "#FFFFFF" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 88, height: 88, borderRadius: 26, background: "#FFFFFF", color: "#0F5C4A", marginRight: 24, fontSize: 48 }}>
            $
          </div>
          {cfg.nome}
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 380,
              height: 380,
              borderRadius: 190,
              background: ouro,
              boxShadow: "0 0 0 28px rgba(200,161,90,0.18), 0 0 0 64px rgba(200,161,90,0.08)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 316, height: 316, borderRadius: 158, border: "4px solid rgba(255,255,255,0.6)" }}>
              <svg width="170" height="170" viewBox="0 0 24 24" fill="none">
                <path d="M4.5 12.5l5 5 10-11" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
          <div style={{ display: "flex", marginTop: 110, fontSize: 34, fontWeight: 700, letterSpacing: 8, color: ouro }}>MARCO CONQUISTADO</div>
          <div style={{ display: "flex", marginTop: 26, fontFamily: "Fraunces", fontSize: marco.name.length > 22 ? 84 : 108, lineHeight: 1.08, textAlign: "center", justifyContent: "center" }}>
            {marco.name}
          </div>
          {marco.description ? (
            <div style={{ display: "flex", marginTop: 36, fontSize: 40, lineHeight: 1.35, textAlign: "center", justifyContent: "center", color: "rgba(255,255,255,0.85)", maxWidth: 820 }}>
              {marco.description}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: 36, color: "rgba(255,255,255,0.85)" }}>
          <div style={{ display: "flex", fontWeight: 700, color: "#FFFFFF", fontSize: 44 }}>{primeiroNome(v.usuario.name)}</div>
          <div style={{ display: "flex", marginTop: 10 }}>{dataExtenso(marco.conquistadoEm!)}</div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      fonts: [
        { name: "Fraunces", data: fraunces, weight: 600, style: "normal" },
        { name: "Jakarta", data: jakarta, weight: 500, style: "normal" },
        { name: "Jakarta", data: jakartaB, weight: 700, style: "normal" },
      ],
      headers: { "Cache-Control": "private, max-age=600" },
    },
  );
}
