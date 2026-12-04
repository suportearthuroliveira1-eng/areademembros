import type { Metadata } from "next";
import { Bell } from "lucide-react";
import { Card, EstadoVazio } from "@/components/ui/card";
import { Botao } from "@/components/ui/botao";
import { avisosPara } from "@/lib/avisos";
import { exigirAluna } from "@/lib/sessao";
import { haQuanto } from "@/lib/utils";
import { MarcarVisto } from "./marcar-visto";

export const metadata: Metadata = { title: "Avisos" };

export default async function Avisos() {
  const v = await exigirAluna();
  const avisos = await avisosPara(v.usuario, "sino");
  const visto = v.usuario.bellSeenAt?.getTime() ?? 0;
  return (
    <div className="mx-auto max-w-[680px] px-4 py-6 md:px-8">
      <h1 className="text-display">Avisos</h1>
      <MarcarVisto />
      {avisos.length === 0 ? (
        <EstadoVazio className="mt-6" icone={<Bell className="size-6" />} titulo="Nenhum aviso por aqui" texto="Quando tiver novidade, live ou bônus, aparece aqui e no sininho." />
      ) : (
        <ul className="mt-5 space-y-3">
          {avisos.map((a) => (
            <li key={a.id}>
              <Card className="overflow-hidden shadow-none">
                {a.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.imageUrl} alt="" className="aspect-[5/2] w-full object-cover" />
                ) : null}
                <div className="p-4">
                  <p className="flex items-center gap-2 text-legenda font-bold text-suave">
                    {a.publishAt.getTime() > visto ? <span className="rounded-full bg-alerta px-2 py-0.5 text-white">Novo</span> : null}
                    {haQuanto(a.publishAt)}
                  </p>
                  <h2 className="mt-1 text-subtitulo">{a.title}</h2>
                  {a.body ? <p className="mt-1 whitespace-pre-line text-corpo text-suave">{a.body}</p> : null}
                  {a.linkUrl ? (
                    <Botao asChild variante="secundario" tamanho="medio" className="mt-3">
                      <a href={a.linkUrl}>Abrir</a>
                    </Botao>
                  ) : null}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
