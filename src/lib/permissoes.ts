import type { Papel } from "@/db/schema";

export type AreaAdmin =
  | "visao"
  | "alunas"
  | "conteudo"
  | "tarefas"
  | "revisao"
  | "avisos"
  | "automacoes"
  | "produtos"
  | "equipe"
  | "configuracoes";

const REGRAS: Record<AreaAdmin, Papel[]> = {
  visao: ["dono", "admin", "editor", "suporte"],
  alunas: ["dono", "admin", "suporte"],
  conteudo: ["dono", "admin", "editor"],
  tarefas: ["dono", "admin", "editor", "suporte"],
  revisao: ["dono", "admin", "suporte"],
  avisos: ["dono", "admin"],
  automacoes: ["dono", "admin"],
  produtos: ["dono"],
  equipe: ["dono"],
  configuracoes: ["dono", "admin"],
};

export function pode(papel: Papel, area: AreaAdmin) {
  return REGRAS[area].includes(papel);
}

export function ehEquipe(papel: Papel) {
  return papel !== "aluna";
}

export const NOME_PAPEL: Record<Papel, string> = {
  aluna: "Aluna",
  suporte: "Suporte",
  editor: "Editor",
  admin: "Admin",
  dono: "Dono",
};

export const DESCRICAO_PAPEL: Record<Exclude<Papel, "aluna">, string> = {
  dono: "Tudo, incluindo equipe e produtos.",
  admin: "Tudo, menos equipe e produtos.",
  editor: "Só conteúdo: módulos, aulas, botões e tarefas.",
  suporte: "Vê e ajuda alunas, revisa tarefas. Não mexe em conteúdo.",
};
