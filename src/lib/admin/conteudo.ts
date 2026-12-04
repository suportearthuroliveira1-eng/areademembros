import "server-only";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { lessons, modules, phases, tasks, type RegraDesbloqueio, type StatusConteudo } from "@/db/schema";
import { deInputData } from "@/lib/utils";

export type OpcoesRegra = {
  modulos: { id: string; rotulo: string }[];
  aulas: { id: string; rotulo: string; moduloId: string }[];
  tarefas: { id: string; rotulo: string }[];
};

/** Listas usadas nos seletores (regra de desbloqueio, módulo da aula, aula da tarefa). */
export async function carregarOpcoes() {
  const [fases, mods, aulas, tars] = await Promise.all([
    db.select().from(phases).orderBy(asc(phases.sort)),
    db.select().from(modules).orderBy(asc(modules.sort)),
    db.select({ id: lessons.id, number: lessons.number, title: lessons.title, moduleId: lessons.moduleId, sort: lessons.sort }).from(lessons).orderBy(asc(lessons.sort)),
    db.select({ id: tasks.id, title: tasks.title, moduleId: tasks.moduleId, needsApproval: tasks.needsApproval }).from(tasks).orderBy(asc(tasks.sort)),
  ]);
  const ordemFase = new Map(fases.map((f, i) => [f.id, i]));
  const modsOrdenados = [...mods].sort((a, b) => (ordemFase.get(a.phaseId) ?? 0) - (ordemFase.get(b.phaseId) ?? 0) || a.sort - b.sort);
  const numeroModulo = new Map(mods.map((m) => [m.id, m.number]));
  const ordemModulo = new Map(modsOrdenados.map((m, i) => [m.id, i]));
  const opcoes: OpcoesRegra = {
    modulos: modsOrdenados.map((m) => ({ id: m.id, rotulo: `${m.number ? m.number + " · " : ""}${m.title}` })),
    aulas: [...aulas]
      .sort((a, b) => (ordemModulo.get(a.moduleId) ?? 0) - (ordemModulo.get(b.moduleId) ?? 0) || a.sort - b.sort)
      .map((a) => ({ id: a.id, rotulo: `${a.number ? a.number + " · " : ""}${a.title}`, moduloId: a.moduleId })),
    tarefas: tars.map((t) => ({ id: t.id, rotulo: `${numeroModulo.get(t.moduleId) ? "Módulo " + numeroModulo.get(t.moduleId) + " · " : ""}${t.title}${t.needsApproval ? "" : " (sem aprovação)"}` })),
  };
  return { fases, modulos: modsOrdenados, opcoes };
}

export function lerRegra(form: FormData): { regra: RegraDesbloqueio } | { erro: string } {
  const tipo = String(form.get("regra_tipo") ?? "livre");
  if (tipo === "apos_modulo") {
    const moduloId = String(form.get("regra_modulo") ?? "");
    return moduloId ? { regra: { tipo, moduloId } } : { erro: "Escolha qual módulo precisa ser concluído antes." };
  }
  if (tipo === "apos_aula") {
    const aulaId = String(form.get("regra_aula") ?? "");
    return aulaId ? { regra: { tipo, aulaId } } : { erro: "Escolha qual aula precisa ser concluída antes." };
  }
  if (tipo === "dias") {
    const dias = Number(form.get("regra_dias"));
    return Number.isFinite(dias) && dias > 0 ? { regra: { tipo, dias: Math.round(dias) } } : { erro: "Diga quantos dias depois da compra isso abre." };
  }
  if (tipo === "data") {
    const data = deInputData(String(form.get("regra_data") ?? ""));
    return data ? { regra: { tipo, data: data.toISOString() } } : { erro: "Escolha a data em que isso abre." };
  }
  if (tipo === "tarefa") {
    const tarefaId = String(form.get("regra_tarefa") ?? "");
    return tarefaId ? { regra: { tipo, tarefaId } } : { erro: "Escolha qual tarefa precisa ser aprovada antes." };
  }
  return { regra: { tipo: "livre" } };
}

export function lerStatus(form: FormData): { status: StatusConteudo; publishAt: Date | null } | { erro: string } {
  const status = String(form.get("status") ?? "rascunho") as StatusConteudo;
  if (status === "agendado") {
    const quando = deInputData(String(form.get("publish_at") ?? ""));
    if (!quando) return { erro: "Pra agendar, escolha o dia e a hora em que isso publica." };
    if (quando <= new Date()) return { status: "publicado", publishAt: null };
    return { status, publishAt: quando };
  }
  if (status === "publicado") return { status, publishAt: null };
  return { status: "rascunho", publishAt: null };
}

/** "8:30", "1:02:03" ou "510" (segundos) */
export function lerDuracao(v: string): number {
  const t = v.trim();
  if (!t) return 0;
  const partes = t.split(":").map((p) => Number(p));
  if (partes.some((p) => !Number.isFinite(p) || p < 0)) return 0;
  if (partes.length === 1) return Math.round(partes[0] * 60);
  if (partes.length === 2) return Math.round(partes[0] * 60 + partes[1]);
  return Math.round(partes[0] * 3600 + partes[1] * 60 + partes[2]);
}

export function mostrarDuracao(seg: number) {
  if (!seg) return "";
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
