import type { Metadata } from "next";
import { PassosInstalar } from "@/components/aluna/instalar";
import { getConfig } from "@/lib/config";

export const metadata: Metadata = { title: "Instalar no celular" };

export default async function Instalar() {
  const cfg = await getConfig();
  return (
    <div className="mx-auto max-w-[520px] px-4 py-6 md:px-8">
      <h1 className="text-display">Coloca o {cfg.nome} na tela do celular</h1>
      <p className="mt-2 text-corpo text-suave">Ele vira um app: você abre com um toque e continua de onde parou.</p>
      <div className="mt-6">
        <PassosInstalar />
      </div>
    </div>
  );
}
