import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { ShoppingBag } from "lucide-react";
import { db } from "@/db";
import { wallPosts } from "@/db/schema";
import { Avatar, Card, EstadoVazio } from "@/components/ui/card";
import { Selo } from "@/components/selo";
import { getConfig } from "@/lib/config";
import { exigirAluna } from "@/lib/sessao";
import { haQuanto, primeiroNome } from "@/lib/utils";

export const metadata: Metadata = { title: "Mural de primeiras vendas" };

export default async function Mural() {
  await exigirAluna();
  const cfg = await getConfig();
  const posts = cfg.muralAtivo ? await db.select().from(wallPosts).orderBy(desc(wallPosts.createdAt)).limit(200) : [];
  return (
    <div className="px-4 py-6 md:px-8">
      <h1 className="text-display">Mural de primeiras vendas</h1>
      <p className="mt-1 max-w-[680px] text-corpo text-suave">Alunas que já fizeram a primeira venda em dólar ou euro. A próxima pode ser você.</p>
      {posts.length === 0 ? (
        <EstadoVazio
          className="mt-6"
          icone={<ShoppingBag className="size-6" />}
          titulo="O mural ainda está em branco"
          texto="Quando a primeira venda de uma aluna for aprovada (e ela topar aparecer), o nome dela entra aqui."
        />
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <li key={p.id}>
              <Card className="flex items-center gap-3 p-4 shadow-none">
                <Avatar nome={p.name} foto={p.photoUrl} tamanho={52} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-corpo font-bold">{primeiroNome(p.name)}</p>
                  <p className="truncate text-apoio text-suave">
                    Venda pra {p.country} · {haQuanto(p.createdAt)}
                  </p>
                </div>
                <Selo icone="venda" tamanho={40} />
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-apoio text-suave">
        Já fez a sua?{" "}
        <Link href="/perfil#mural" className="font-bold text-acao underline underline-offset-4">
          Entre no mural pelo seu perfil
        </Link>
        .
      </p>
    </div>
  );
}
