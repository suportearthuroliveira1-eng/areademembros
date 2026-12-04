import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  enrollments,
  lessonProgress,
  lessons,
  moduleProducts,
  modules,
  phases,
  products,
  taskSubmissions,
  tasks,
  users,
  type Lesson,
  type Module,
  type Phase,
  type RegraDesbloqueio,
  type Task,
  type TaskSubmission,
  type Trilha,
  type User,
} from "@/db/schema";
import { dataCurta, porcento } from "./utils";
import { ehEquipe } from "./permissoes";

export const ETAPAS = ["Começo", "Entenda", "Base", "Produto", "Funil", "Divulgação", "Primeira venda", "Escala"] as const;

export type EstadoAula = "nova" | "andamento" | "concluida" | "trancada";
export type EstadoTarefa = "pendente" | "enviada" | "aprovada" | "ajuste";

export type TarefaJ = Task & {
  envio: TaskSubmission | null;
  estado: EstadoTarefa;
  /** Conta no progresso do módulo. */
  obrigatoria: boolean;
  /** Data limite sugerida (dias depois da compra). */
  prazo: Date | null;
};

export type AulaJ = Lesson & {
  estado: EstadoAula;
  percent: number;
  positionSec: number;
  motivoTrava: string | null;
  tarefas: TarefaJ[];
  cor: string;
  /** posição 1..n dentro do módulo */
  posicao: number;
  rascunho: boolean;
};

export type ModuloJ = Module & {
  fase: Phase;
  cor: string;
  aulas: AulaJ[];
  tarefas: TarefaJ[];
  percent: number;
  aulasFeitas: number;
  totalAulas: number;
  trancado: boolean;
  motivoTrava: string | null;
  /** Entra na conta da jornada (núcleo + trilha escolhida). */
  conta: boolean;
  /** É da trilha que ela não escolheu. */
  extra: boolean;
  rascunho: boolean;
  duracaoTotal: number;
};

export type FaseJ = Phase & { modulos: ModuloJ[]; trilha: "pago" | "organico" | "bonus" | null; extra: boolean };

export type Jornada = {
  fases: FaseJ[];
  /** Módulos na ordem em que a aluna percorre. */
  modulos: ModuloJ[];
  percent: number;
  aulasFeitas: number;
  totalAulas: number;
  continuar: { aula: AulaJ; modulo: ModuloJ } | null;
  /** 0..7 no mapa da jornada */
  etapaAtual: number;
  concluida: boolean;
  trilha: Trilha | null;
  inicioAcesso: Date | null;
};

function tarefaObrigatoria(t: Task) {
  return t.blocksNext || t.needsApproval || !!t.milestoneId;
}

/** A tarefa conta como feita? (pedido de ajuste volta a contar como pendente) */
export function tarefaEntregue(t: TarefaJ) {
  return t.estado === "enviada" || t.estado === "aprovada";
}

function rotuloModulo(m: Pick<Module, "number" | "title">) {
  return m.number ? `Módulo ${m.number}` : `módulo "${m.title}"`;
}

/**
 * Monta tudo que a área precisa saber sobre a aluna: fases, módulos, aulas,
 * tarefas, travas (com o motivo) e os três níveis de progresso.
 */
export async function montarJornada(user: Pick<User, "id" | "role" | "track">): Promise<Jornada> {
  const equipe = ehEquipe(user.role);
  const agora = new Date();

  const [listaFases, listaModulos, listaAulas, listaTarefas, envios, progresso, matriculas, vinculos] = await Promise.all([
    db.select().from(phases).orderBy(asc(phases.sort)),
    db.select().from(modules).orderBy(asc(modules.sort)),
    db.select().from(lessons).orderBy(asc(lessons.sort)),
    db.select().from(tasks).orderBy(asc(tasks.sort)),
    db.select().from(taskSubmissions).where(eq(taskSubmissions.userId, user.id)),
    db.select().from(lessonProgress).where(eq(lessonProgress.userId, user.id)).orderBy(desc(lessonProgress.updatedAt)),
    db.select().from(enrollments).where(eq(enrollments.userId, user.id)),
    db
      .select({ moduleId: moduleProducts.moduleId, productId: moduleProducts.productId, nome: products.name })
      .from(moduleProducts)
      .innerJoin(products, eq(products.id, moduleProducts.productId)),
  ]);

  const matriculasAtivas = matriculas.filter(
    (e) => e.status === "ativo" && e.startsAt <= agora && (!e.endsAt || e.endsAt > agora),
  );
  const produtosAtivos = new Set(matriculasAtivas.map((e) => e.productId));
  const inicioAcesso =
    matriculas.length > 0 ? new Date(Math.min(...matriculas.map((e) => e.startsAt.getTime()))) : null;

  const envioPorTarefa = new Map(envios.map((e) => [e.taskId, e]));
  const progressoPorAula = new Map(progresso.map((p) => [p.lessonId, p]));
  const fasePorId = new Map(listaFases.map((f) => [f.id, f]));

  const visivel = (status: string) => equipe || status !== "rascunho";

  const montarTarefa = (t: Task): TarefaJ => {
    const envio = envioPorTarefa.get(t.id) ?? null;
    return {
      ...t,
      envio,
      estado: envio ? envio.status : "pendente",
      obrigatoria: tarefaObrigatoria(t),
      prazo: t.dueDays != null && inicioAcesso ? new Date(inicioAcesso.getTime() + t.dueDays * 86_400_000) : null,
    };
  };

  // 1ª passada: monta módulos com aulas, tarefas e porcentagem (sem travas).
  const modulosJ: ModuloJ[] = [];
  for (const m of listaModulos) {
    const fase = fasePorId.get(m.phaseId);
    if (!fase || !visivel(m.status)) continue;
    const tarefasModulo = listaTarefas.filter((t) => t.moduleId === m.id).map(montarTarefa);
    const aulas: AulaJ[] = listaAulas
      .filter((a) => a.moduleId === m.id && visivel(a.status))
      .map((a, i) => {
        const p = progressoPorAula.get(a.id);
        return {
          ...a,
          estado: p?.completed ? "concluida" : p && (p.percent > 0 || p.positionSec > 0) ? "andamento" : "nova",
          percent: p?.completed ? 100 : (p?.percent ?? 0),
          positionSec: p?.positionSec ?? 0,
          motivoTrava: null,
          tarefas: tarefasModulo.filter((t) => t.lessonId === a.id),
          cor: fase.color,
          posicao: i + 1,
          rascunho: a.status === "rascunho",
        } satisfies AulaJ;
      });
    const idsAulas = new Set(aulas.map((a) => a.id));
    // tarefas de aulas escondidas (rascunho) não aparecem pra aluna
    const tarefas = tarefasModulo.filter((t) => !t.lessonId || idsAulas.has(t.lessonId));
    const obrig = tarefas.filter((t) => t.obrigatoria);
    const aulasFeitas = aulas.filter((a) => a.estado === "concluida").length;
    const feitos = aulasFeitas + obrig.filter(tarefaEntregue).length;
    const total = aulas.length + obrig.length;
    const conta = m.track === "nucleo" || (!!user.track && m.track === user.track);
    modulosJ.push({
      ...m,
      fase,
      cor: fase.color,
      aulas,
      tarefas,
      percent: porcento(feitos, total),
      aulasFeitas,
      totalAulas: aulas.length,
      trancado: false,
      motivoTrava: null,
      conta,
      extra: (m.track === "pago" || m.track === "organico") && !!user.track && m.track !== user.track,
      rascunho: m.status === "rascunho",
      duracaoTotal: aulas.reduce((s, a) => s + a.durationSec, 0),
    });
  }

  const moduloPorId = new Map(modulosJ.map((m) => [m.id, m]));
  const aulaPorId = new Map(modulosJ.flatMap((m) => m.aulas).map((a) => [a.id, a]));
  const tarefaPorId = new Map(modulosJ.flatMap((m) => m.tarefas).map((t) => [t.id, t]));

  const motivoRegra = (regra: RegraDesbloqueio | null, oQue: "módulo" | "aula"): string | null => {
    if (!regra || regra.tipo === "livre") return null;
    if (regra.tipo === "apos_modulo") {
      const alvo = moduloPorId.get(regra.moduloId);
      if (alvo && alvo.percent < 100) return `Libera quando você terminar o ${rotuloModulo(alvo)}.`;
      return null;
    }
    if (regra.tipo === "apos_aula") {
      const alvo = aulaPorId.get(regra.aulaId);
      if (alvo && alvo.estado !== "concluida") return `Libera quando você concluir a aula ${alvo.number || `"${alvo.title}"`}.`;
      return null;
    }
    if (regra.tipo === "dias") {
      if (!inicioAcesso) return null;
      const abre = new Date(inicioAcesso.getTime() + regra.dias * 86_400_000);
      return abre > agora ? `${oQue === "módulo" ? "Esse módulo" : "Essa aula"} abre em ${dataCurta(abre)}.` : null;
    }
    if (regra.tipo === "data") {
      const abre = new Date(regra.data);
      return abre > agora ? `${oQue === "módulo" ? "Esse módulo" : "Essa aula"} abre em ${dataCurta(abre)}.` : null;
    }
    if (regra.tipo === "tarefa") {
      const alvo = tarefaPorId.get(regra.tarefaId);
      if (alvo && alvo.estado !== "aprovada") return `Libera quando a tarefa "${alvo.title}" for aprovada.`;
      return null;
    }
    return null;
  };

  // 2ª passada: travas (o time nunca fica travado).
  if (!equipe) {
    for (const m of modulosJ) {
      const produtosDoModulo = vinculos.filter((v) => v.moduleId === m.id);
      let motivo: string | null = null;
      if (produtosDoModulo.length > 0 && !produtosDoModulo.some((v) => produtosAtivos.has(v.productId))) {
        motivo = `Esse módulo faz parte de "${produtosDoModulo.map((v) => v.nome).join('" ou "')}". Fala com o suporte se quiser liberar.`;
      } else if (m.status === "agendado" && m.publishAt && m.publishAt > agora) {
        motivo = `Esse módulo abre em ${dataCurta(m.publishAt)}.`;
      } else {
        motivo = motivoRegra(m.unlockRule, "módulo");
      }
      m.trancado = !!motivo;
      m.motivoTrava = motivo;

      let travaAnterior: string | null = null;
      for (const a of m.aulas) {
        let motivoAula = motivo;
        if (!motivoAula && a.status === "agendado" && a.publishAt && a.publishAt > agora) {
          motivoAula = `Essa aula abre em ${dataCurta(a.publishAt)}.`;
        }
        if (!motivoAula) motivoAula = motivoRegra(a.unlockRule, "aula");
        if (!motivoAula && travaAnterior) motivoAula = travaAnterior;
        if (motivoAula && a.estado !== "concluida") {
          a.estado = "trancada";
          a.motivoTrava = motivoAula;
        }
        // Tarefa que trava a próxima: passa a trava adiante até ser enviada.
        const pendente = a.tarefas.find((t) => t.blocksNext && !tarefaEntregue(t));
        if (pendente) travaAnterior = `Libera depois que você enviar a tarefa da aula ${a.number || a.posicao}.`;
      }
    }
  }

  // Fases, com a trilha escolhida antes da outra.
  const fasesJ: FaseJ[] = listaFases
    .map((f) => {
      const mods = modulosJ.filter((m) => m.phaseId === f.id);
      const trilhas = new Set(mods.map((m) => m.track));
      const trilha = trilhas.size === 1 ? [...trilhas][0] : null;
      const trilhaFase = trilha === "pago" || trilha === "organico" || trilha === "bonus" ? trilha : null;
      return { ...f, modulos: mods, trilha: trilhaFase, extra: mods.length > 0 && mods.every((m) => m.extra) };
    })
    .filter((f) => f.modulos.length > 0);

  // A trilha extra troca de lugar com a escolhida, se vier antes dela.
  const iExtra = fasesJ.findIndex((f) => f.extra);
  const iEscolhida = fasesJ.findIndex((f) => !!user.track && f.trilha === user.track);
  if (iExtra >= 0 && iEscolhida >= 0 && iExtra < iEscolhida) {
    [fasesJ[iExtra], fasesJ[iEscolhida]] = [fasesJ[iEscolhida], fasesJ[iExtra]];
  }
  const ordenados = fasesJ.flatMap((f) => f.modulos);

  // Jornada: núcleo + trilha escolhida.
  const contados = ordenados.filter((m) => m.conta);
  let feitos = 0;
  let total = 0;
  let aulasFeitas = 0;
  let totalAulas = 0;
  for (const m of contados) {
    const obrig = m.tarefas.filter((t) => t.obrigatoria);
    feitos += m.aulasFeitas + obrig.filter(tarefaEntregue).length;
    total += m.aulas.length + obrig.length;
    aulasFeitas += m.aulasFeitas;
    totalAulas += m.aulas.length;
  }
  const percent = porcento(feitos, total);
  const concluida = total > 0 && feitos >= total && !!user.track;

  // Continuar de onde parou.
  const fila = [...contados, ...ordenados.filter((m) => !m.conta && !m.extra), ...ordenados.filter((m) => m.extra)].flatMap(
    (m) => m.aulas.map((aula) => ({ aula, modulo: m })),
  );
  const aberta = (a: AulaJ) => a.estado === "nova" || a.estado === "andamento";
  let continuar: Jornada["continuar"] = null;
  const ultimo = progresso[0];
  if (ultimo) {
    const i = fila.findIndex((x) => x.aula.id === ultimo.lessonId);
    if (i >= 0) {
      if (aberta(fila[i].aula)) continuar = fila[i];
      else continuar = fila.slice(i + 1).find((x) => aberta(x.aula)) ?? null;
    }
  }
  if (!continuar) continuar = fila.find((x) => aberta(x.aula)) ?? null;

  let etapaAtual = 0;
  if (concluida) etapaAtual = ETAPAS.length - 1;
  else if (continuar?.modulo.stage != null) etapaAtual = continuar.modulo.stage;
  else {
    const feitosComEtapa = contados.filter((m) => m.percent === 100 && m.stage != null).map((m) => m.stage as number);
    etapaAtual = feitosComEtapa.length ? Math.min(ETAPAS.length - 1, Math.max(...feitosComEtapa)) : 0;
  }

  return {
    fases: fasesJ,
    modulos: ordenados,
    percent,
    aulasFeitas,
    totalAulas,
    continuar,
    etapaAtual,
    concluida,
    trilha: user.track,
    inicioAcesso,
  };
}

/** Versão com cache por pedido (várias partes da mesma tela usam a jornada). */
export const getJornada = cache(async (userId: string, role: User["role"], track: User["track"]) =>
  montarJornada({ id: userId, role, track }),
);

export function jornadaDe(user: Pick<User, "id" | "role" | "track">) {
  return getJornada(user.id, user.role, user.track);
}

export function acharAula(j: Jornada, aulaId: string) {
  for (const modulo of j.modulos) {
    const i = modulo.aulas.findIndex((a) => a.id === aulaId);
    if (i >= 0) {
      const aula = modulo.aulas[i];
      // próxima: no mesmo módulo, ou a 1ª do próximo módulo da fila dela
      let proxima: { aula: AulaJ; modulo: ModuloJ } | null = null;
      if (modulo.aulas[i + 1]) proxima = { aula: modulo.aulas[i + 1], modulo };
      else {
        const fila = j.modulos.filter((m) => (modulo.conta ? m.conta : true));
        const im = fila.findIndex((m) => m.id === modulo.id);
        const prox = fila.slice(im + 1).find((m) => m.aulas.length > 0);
        if (prox) proxima = { aula: prox.aulas[0], modulo: prox };
      }
      const anterior = modulo.aulas[i - 1] ?? null;
      return { aula, modulo, proxima, anterior };
    }
  }
  return null;
}

/** Todas as tarefas visíveis da aluna, com módulo e aula. */
export function tarefasDaJornada(j: Jornada) {
  return j.modulos
    .filter((m) => !m.trancado)
    .flatMap((m) =>
      m.tarefas.map((t) => ({
        tarefa: t,
        modulo: m,
        aula: t.lessonId ? (m.aulas.find((a) => a.id === t.lessonId) ?? null) : null,
      })),
    )
    .filter((x) => !x.aula || x.aula.estado !== "trancada");
}

/** Progresso resumido de várias alunas de uma vez (usado nas tabelas do admin). */
export async function progressoEmLote(userIds: string[]) {
  const resultado = new Map<string, { percent: number; aulasFeitas: number; totalAulas: number }>();
  if (userIds.length === 0) return resultado;
  const [mods, aulas, feitas, pessoas] = await Promise.all([
    db.select({ id: modules.id, track: modules.track, status: modules.status }).from(modules),
    db.select({ id: lessons.id, moduleId: lessons.moduleId, status: lessons.status }).from(lessons),
    db
      .select({ userId: lessonProgress.userId, lessonId: lessonProgress.lessonId })
      .from(lessonProgress)
      .where(and(inArray(lessonProgress.userId, userIds), eq(lessonProgress.completed, true))),
    db.select({ id: users.id, track: users.track }).from(users).where(inArray(users.id, userIds)),
  ]);
  const trilhaModulo = new Map(mods.filter((m) => m.status !== "rascunho").map((m) => [m.id, m.track]));
  const aulasValidas = aulas.filter((a) => a.status !== "rascunho" && trilhaModulo.has(a.moduleId));
  const feitasPorAluna = new Map<string, Set<string>>();
  for (const f of feitas) {
    if (!feitasPorAluna.has(f.userId)) feitasPorAluna.set(f.userId, new Set());
    feitasPorAluna.get(f.userId)!.add(f.lessonId);
  }
  for (const p of pessoas) {
    const contam = aulasValidas.filter((a) => {
      const t = trilhaModulo.get(a.moduleId);
      return t === "nucleo" || (!!p.track && t === p.track);
    });
    const set = feitasPorAluna.get(p.id) ?? new Set();
    const n = contam.filter((a) => set.has(a.id)).length;
    resultado.set(p.id, { percent: porcento(n, contam.length), aulasFeitas: n, totalAulas: contam.length });
  }
  return resultado;
}
