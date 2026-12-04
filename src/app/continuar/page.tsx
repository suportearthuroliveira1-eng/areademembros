import { redirect } from "next/navigation";
import { jornadaDe } from "@/lib/jornada";
import { exigirAluna } from "@/lib/sessao";
import { diasDesde } from "@/lib/utils";
import { ultimaAtividade } from "@/lib/atividade";

/** Depois do login: manda direto pra aula onde ela parou. */
export default async function Continuar() {
  const v = await exigirAluna();
  if (v.equipe) redirect("/admin");
  if (!v.usuario.onboardedAt) redirect("/boas-vindas");
  const [jornada, ultima] = await Promise.all([jornadaDe(v.usuario), ultimaAtividade(v.usuario.id)]);
  // 14 dias fora: a home abre com "Bem-vinda de volta" e o resumo de onde ela estava.
  if (ultima && diasDesde(ultima) >= 14) redirect("/inicio");
  if (jornada.continuar) redirect(`/aula/${jornada.continuar.aula.id}?tocar=1`);
  redirect("/inicio");
}
