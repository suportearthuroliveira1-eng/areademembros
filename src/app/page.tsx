import { redirect } from "next/navigation";
import { getSessao } from "@/lib/sessao";

export default async function Raiz() {
  const sessao = await getSessao();
  redirect(sessao ? "/continuar" : "/entrar");
}
