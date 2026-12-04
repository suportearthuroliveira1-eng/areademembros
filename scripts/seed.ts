/**
 * Conteúdo de exemplo: fases, módulos, aulas com vídeo de teste, tarefas, marcos,
 * 1 dono e 3 alunas em pontos diferentes da jornada.
 *
 *   npm run db:seed            cria (só se o banco estiver vazio)
 *   npm run db:seed -- --forcar   apaga tudo e recria
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { randomBytes, scryptSync } from "node:crypto";
import * as s from "../src/db/schema";
import { AUTOMACOES_PADRAO } from "../src/lib/automacoes-padrao";

const VIDEO = "/videos/aula-teste.mp4";
const LEGENDA = "/videos/aula-teste.vtt";
const DUR = 40;

function hashSenha(senha: string) {
  const sal = randomBytes(16);
  return `${sal.toString("hex")}:${scryptSync(senha, sal, 64).toString("hex")}`;
}

const dias = (n: number) => new Date(Date.now() - n * 86_400_000);
function diaStr(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

type ModSeed = {
  numero: string;
  titulo: string;
  descricao: string;
  trilha: s.TrilhaModulo;
  etapa: number | null;
  aulas: string[];
  tarefa: { titulo: string; instrucao: string; tipo: s.TipoResposta; aprova?: boolean; trava?: boolean; marco?: string; opcoes?: string[]; aula?: number };
};

const FASES: { nome: string; cor: string; modulos: ModSeed[] }[] = [
  {
    nome: "Começo e fundamentos",
    cor: "#0F5C4A",
    modulos: [
      {
        numero: "0",
        titulo: "Comece por aqui",
        descricao: "Como a área funciona e o que você vai construir até a primeira venda.",
        trilha: "nucleo",
        etapa: 0,
        aulas: ["Boas-vindas ao SDM", "Como usar a área de membros", "Seu plano das próximas semanas", "Entre no grupo das alunas"],
        tarefa: { titulo: "Me apresentei no grupo", instrucao: "Entre no grupo e conte em uma frase por que você começou.", tipo: "fiz" },
      },
      {
        numero: "1",
        titulo: "Entenda o jogo do dólar",
        descricao: "Como se ganha em dólar e euro pela internet, sem mistério.",
        trilha: "nucleo",
        etapa: 1,
        aulas: ["Como o dinheiro em dólar chega até você", "Afiliada ou produto próprio?", "Na prática: abrindo sua conta internacional", "O que você precisa ter antes de começar"],
        tarefa: {
          titulo: "Minha conta internacional está aberta",
          instrucao: "Abra a conta mostrada na aula e marque aqui quando terminar.",
          tipo: "fiz",
          trava: true,
          aula: 3,
        },
      },
      {
        numero: "2",
        titulo: "Sua base pronta",
        descricao: "As ferramentas e contas que sustentam todo o resto.",
        trilha: "nucleo",
        etapa: 2,
        aulas: ["As 4 ferramentas que você vai usar", "Criando suas contas do zero", "Na prática: organizando seu celular pra trabalhar", "Checklist da base"],
        tarefa: {
          titulo: "Qual ferramenta te deu mais trabalho?",
          instrucao: "Escolha uma opção. Isso ajuda o time a melhorar as aulas.",
          tipo: "multipla",
          opcoes: ["Conta internacional", "Plataforma de afiliada", "Ferramenta de IA", "Nenhuma, foi tranquilo"],
        },
      },
      {
        numero: "3",
        titulo: "Seu produto",
        descricao: "Escolha o que você vai vender: de afiliada ou feito com IA.",
        trilha: "nucleo",
        etapa: 3,
        aulas: ["Como escolher um produto que vende", "Diagnóstico: qual caminho combina com você", "Na prática: criando seu produto com IA", "Defina o seu produto"],
        tarefa: {
          titulo: "Meu produto",
          instrucao: "Escreva em poucas linhas qual produto você escolheu e pra quem ele é.",
          tipo: "texto",
          marco: "produto_escolhido",
        },
      },
      {
        numero: "4",
        titulo: "Seu funil no ar",
        descricao: "A página que apresenta seu produto e leva pra compra.",
        trilha: "nucleo",
        etapa: 4,
        aulas: ["O que é um funil simples", "Montando sua página passo a passo", "Na prática: escrevendo o texto com IA", "Publique sua página"],
        tarefa: {
          titulo: "Link da minha página",
          instrucao: "Cole aqui o link da sua página publicada. O time confere e aprova.",
          tipo: "link",
          aprova: true,
          marco: "funil_no_ar",
        },
      },
    ],
  },
  {
    nome: "Sua decisão",
    cor: "#5B3A5E",
    modulos: [
      {
        numero: "5",
        titulo: "Pago ou orgânico?",
        descricao: "Entenda as duas trilhas e escolha por onde você vai divulgar.",
        trilha: "nucleo",
        etapa: 5,
        aulas: ["As duas formas de divulgar", "Trilha Pago: pra quem é", "Trilha Orgânico: pra quem é", "Escolha a sua trilha"],
        tarefa: { titulo: "Escolhi minha trilha", instrucao: "Escolha sua trilha na tela de Aulas e marque aqui.", tipo: "fiz" },
      },
    ],
  },
  {
    nome: "Trilha Pago",
    cor: "#1D4E5F",
    modulos: [
      ["P1", "Preparando sua conta de anúncios", "Deixe tudo pronto pra anunciar sem bloqueio."],
      ["P2", "Seu público em dólar", "Pra quem mostrar o anúncio e em quais países."],
      ["P3", "Criativos que vendem", "Imagens e vídeos simples feitos com IA."],
      ["P4", "Seu primeiro anúncio", "Suba a campanha junto com a aula."],
      ["P5", "Lendo os números", "O que olhar e o que ignorar nos primeiros dias."],
    ].map(([numero, titulo, descricao], i) => ({
      numero,
      titulo,
      descricao,
      trilha: "pago" as const,
      etapa: 5,
      aulas: [`${titulo}: visão geral`, "O passo a passo na tela", "Na prática: fazendo junto", "Sua vez"],
      tarefa: { titulo: i === 3 ? "Meu primeiro anúncio está no ar" : `Concluí o ${numero}`, instrucao: "Marque quando terminar a prática deste módulo.", tipo: "fiz" as const },
    })),
  },
  {
    nome: "Trilha Orgânico",
    cor: "#9C4A2B",
    modulos: [
      ["O1", "Seu perfil que vende", "Arrume o perfil pra quem chega entender na hora."],
      ["O2", "O que postar", "Os formatos que funcionam pra público de fora."],
      ["O3", "Conteúdo com IA", "Roteiro, imagem e legenda em minutos."],
      ["O4", "Seu primeiro post", "Publique junto com a aula."],
      ["O5", "Rotina de 20 minutos", "Como manter a constância com pouco tempo."],
    ].map(([numero, titulo, descricao], i) => ({
      numero,
      titulo,
      descricao,
      trilha: "organico" as const,
      etapa: 5,
      aulas: [`${titulo}: visão geral`, "O passo a passo na tela", "Na prática: fazendo junto", "Sua vez"],
      tarefa: { titulo: i === 3 ? "Meu primeiro post está no ar" : `Concluí o ${numero}`, instrucao: "Marque quando terminar a prática deste módulo.", tipo: "fiz" as const },
    })),
  },
  {
    nome: "Primeira venda",
    cor: "#8A6A2E",
    modulos: [
      {
        numero: "6",
        titulo: "Sua primeira venda",
        descricao: "Os ajustes que levam do primeiro clique até a primeira venda.",
        trilha: "nucleo",
        etapa: 6,
        aulas: ["O que acontece antes da primeira venda", "Ajustes que destravam", "Na prática: revisando seu funil", "Registre sua primeira venda"],
        tarefa: {
          titulo: "Print da minha primeira venda",
          instrucao: "Envie o print da notificação de venda. O time confere e libera seu selo.",
          tipo: "arquivo",
          aprova: true,
          marco: "primeira_venda",
        },
      },
    ],
  },
  {
    nome: "Escala",
    cor: "#2B2A28",
    modulos: [
      {
        numero: "7",
        titulo: "Pronta pra escalar",
        descricao: "Repita o que deu certo e aumente com segurança.",
        trilha: "nucleo",
        etapa: 7,
        aulas: ["O que muda depois da primeira venda", "Como aumentar sem perder dinheiro", "Na prática: seu plano de 30 dias", "Seu próximo nível"],
        tarefa: { titulo: "Meu plano de 30 dias", instrucao: "Escreva as 3 ações que você vai fazer nos próximos 30 dias.", tipo: "texto" },
      },
    ],
  },
  {
    nome: "Bônus",
    cor: "#6B2234",
    modulos: [
      {
        numero: "B1",
        titulo: "Modelos prontos",
        descricao: "Textos, páginas e criativos pra copiar e adaptar.",
        trilha: "bonus",
        etapa: null,
        aulas: ["Como usar os modelos", "Modelos de página", "Modelos de anúncio e post", "Modelos de mensagem"],
        tarefa: { titulo: "Usei um modelo", instrucao: "Marque quando adaptar o seu primeiro modelo.", tipo: "fiz" },
      },
      {
        numero: "B2",
        titulo: "Aulas ao vivo gravadas",
        descricao: "As gravações dos encontros ao vivo com a professora.",
        trilha: "bonus",
        etapa: null,
        aulas: ["Encontro 1: tirando dúvidas", "Encontro 2: análise de páginas", "Encontro 3: análise de anúncios", "Encontro 4: perguntas e respostas"],
        tarefa: { titulo: "Minha maior dúvida", instrucao: "Escreva a dúvida que você quer ver respondida no próximo encontro.", tipo: "texto" },
      },
    ],
  },
];

const MARCOS = [
  { key: "primeiro_passo", name: "Primeiro passo", description: "Você concluiu a sua primeira aula.", badge: "passo" },
  { key: "base_pronta", name: "Base pronta", description: "Você concluiu o módulo 2 e tem tudo pronto pra construir.", badge: "base" },
  { key: "produto_escolhido", name: "Produto escolhido", description: "Você definiu o que vai vender.", badge: "produto" },
  { key: "funil_no_ar", name: "Funil no ar", description: "Sua página está publicada e aprovada.", badge: "funil" },
  { key: "primeira_divulgacao", name: "Primeiro anúncio / Primeiro post", description: "Sua divulgação está no ar.", badge: "anuncio" },
  { key: "primeira_venda", name: "Primeira venda", description: "Você fez a sua primeira venda em dólar.", badge: "venda" },
  { key: "pronta_pra_escalar", name: "Pronta pra escalar", description: "Você concluiu o módulo 7.", badge: "escala" },
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL");
  const cliente = postgres(url, { max: 1, prepare: false });
  const db = drizzle(cliente, { schema: s });
  const forcar = process.argv.includes("--forcar");

  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.phases);
  if (n > 0 && !forcar) {
    console.log("O banco já tem conteúdo. Use `npm run db:seed -- --forcar` pra apagar tudo e recriar.");
    await cliente.end();
    return;
  }
  if (forcar) {
    await db.execute(sql`truncate table
      users, products, enrollments, sessions, login_tokens, login_attempts, phases, modules, module_products, lessons,
      lesson_buttons, lesson_files, milestones, user_milestones, tasks, task_submissions, lesson_progress, notes, study_days,
      comments, certificates, wall_posts, announcements, automations, automation_sends, email_log, button_clicks,
      webhook_logs, audit_log, settings restart identity cascade`);
  }

  /* ----------------------------- configurações ---------------------------- */
  await db.insert(s.settings).values([
    { key: "nome", value: "SDM" },
    { key: "whatsapp", value: "5511999999999" },
    { key: "segredos", value: { hubla: randomBytes(24).toString("hex"), lastlink: randomBytes(24).toString("hex"), hotmart: randomBytes(24).toString("hex") } },
  ]);
  await db.insert(s.automations).values(AUTOMACOES_PADRAO);

  /* -------------------------------- produtos ------------------------------ */
  const [principal, bonus] = await db
    .insert(s.products)
    .values([
      { name: "SDM · Sistema Dólar Mundial", platform: "hubla", externalId: "sdm-principal" },
      { name: "Bônus SDM (order bump)", platform: "hubla", externalId: "sdm-bonus" },
    ])
    .returning();

  /* --------------------------------- marcos ------------------------------- */
  const marcos = await db
    .insert(s.milestones)
    .values(MARCOS.map((m, i) => ({ ...m, sort: i, trigger: { tipo: "tarefa" } as s.GatilhoMarco })))
    .returning();
  const marcoPorChave = new Map(marcos.map((m) => [m.key, m]));

  /* ------------------------- fases, módulos e aulas ----------------------- */
  const modPorNumero = new Map<string, s.Module>();
  const aulasPorModulo = new Map<string, s.Lesson[]>();
  const tarefaPorModulo = new Map<string, s.Task>();
  let ordemModulo = 0;

  for (const [iFase, f] of FASES.entries()) {
    const [fase] = await db.insert(s.phases).values({ name: f.nome, color: f.cor, sort: iFase }).returning();
    for (const m of f.modulos) {
      const [mod] = await db
        .insert(s.modules)
        .values({
          phaseId: fase.id,
          number: m.numero,
          title: m.titulo,
          description: m.descricao,
          track: m.trilha,
          stage: m.etapa,
          sort: ordemModulo++,
          status: "publicado",
        })
        .returning();
      modPorNumero.set(m.numero, mod);
      await db.insert(s.moduleProducts).values({ moduleId: mod.id, productId: m.trilha === "bonus" ? bonus.id : principal.id });

      const tipos: s.TipoAula[] = ["aula", "aula", "pratica", "tarefa"];
      const aulas = await db
        .insert(s.lessons)
        .values(
          m.aulas.map((titulo, i) => ({
            moduleId: mod.id,
            number: `${m.numero}.${i + 1}`,
            title: titulo,
            kind: m.numero === "B2" ? ("ao_vivo" as const) : tipos[i],
            videoUrl: VIDEO,
            videoProvider: "arquivo",
            captionsUrl: LEGENDA,
            durationSec: DUR,
            description: `<p>Nesta aula você vai ver <strong>${titulo.toLowerCase()}</strong>. Assista com calma e, se precisar, volte quantas vezes quiser.</p><ul><li>Duração curta, pra caber no seu dia.</li><li>Use a aba <em>Minhas anotações</em> pra guardar o que for importante.</li></ul>`,
            sort: i,
            status: "publicado" as const,
          })),
        )
        .returning();
      aulasPorModulo.set(m.numero, aulas);

      const aulaDaTarefa = aulas[(m.tarefa.aula ?? 4) - 1];
      const [tarefa] = await db
        .insert(s.tasks)
        .values({
          moduleId: mod.id,
          lessonId: aulaDaTarefa.id,
          title: m.tarefa.titulo,
          instructions: m.tarefa.instrucao,
          answerType: m.tarefa.tipo,
          options: m.tarefa.opcoes ?? [],
          needsApproval: !!m.tarefa.aprova,
          blocksNext: !!m.tarefa.trava,
          milestoneId: m.tarefa.marco ? marcoPorChave.get(m.tarefa.marco)!.id : null,
          dueDays: m.numero === "3" ? 14 : null,
        })
        .returning();
      tarefaPorModulo.set(m.numero, tarefa);
    }
  }
  const mod = (n: string) => modPorNumero.get(n)!;
  const aulas = (n: string) => aulasPorModulo.get(n)!;

  // Gatilhos dos marcos que dependem de módulo
  const setGatilho = (key: string, trigger: s.GatilhoMarco) =>
    db.update(s.milestones).set({ trigger }).where(sql`${s.milestones.key} = ${key}`);
  await setGatilho("primeiro_passo", { tipo: "primeira_aula" });
  await setGatilho("base_pronta", { tipo: "modulo", moduloIds: [mod("2").id] });
  await setGatilho("primeira_divulgacao", { tipo: "modulo", moduloIds: [mod("P4").id, mod("O4").id] });
  await setGatilho("pronta_pra_escalar", { tipo: "modulo", moduloIds: [mod("7").id] });

  // Regras de desbloqueio de exemplo (uma de cada tipo)
  const regra = (numero: string, unlockRule: s.RegraDesbloqueio) =>
    db.update(s.modules).set({ unlockRule }).where(sql`${s.modules.id} = ${mod(numero).id}`);
  await regra("1", { tipo: "apos_modulo", moduloId: mod("0").id });
  await regra("2", { tipo: "apos_modulo", moduloId: mod("1").id });
  await regra("3", { tipo: "apos_modulo", moduloId: mod("2").id });
  await regra("4", { tipo: "apos_modulo", moduloId: mod("3").id });
  await regra("5", { tipo: "apos_modulo", moduloId: mod("4").id });
  for (const n of ["P1", "O1"]) await regra(n, { tipo: "apos_modulo", moduloId: mod("5").id });
  for (const t of ["P", "O"]) {
    for (let i = 2; i <= 5; i++) await regra(`${t}${i}`, { tipo: "apos_modulo", moduloId: mod(`${t}${i - 1}`).id });
  }
  await regra("6", { tipo: "apos_modulo", moduloId: mod("5").id });
  await regra("B1", { tipo: "apos_modulo", moduloId: mod("2").id });
  await regra("7", { tipo: "tarefa", tarefaId: tarefaPorModulo.get("6")!.id });
  await regra("B2", { tipo: "dias", dias: 7 });

  // Botões e material de exemplo
  await db.insert(s.lessonButtons).values([
    { lessonId: aulas("3")[1].id, label: "Abrir o Diagnóstico no App", url: "sdm://diagnostico", style: "principal", target: "app", sort: 0 },
    { lessonId: aulas("3")[1].id, label: "Baixar a planilha", url: "/exemplos/planilha-exemplo.csv", style: "secundario", target: "nova", sort: 1 },
    { lessonId: aulas("0")[3].id, label: "Entrar no grupo", url: "https://chat.whatsapp.com/exemplo", style: "principal", target: "nova", sort: 0 },
    { lessonId: aulas("0")[1].id, label: "Baixar a planilha", url: "/exemplos/planilha-exemplo.csv", style: "secundario", target: "nova", sort: 0 },
  ]);
  await db.insert(s.lessonFiles).values([
    { lessonId: aulas("0")[1].id, name: "Planilha de acompanhamento.csv", url: "/exemplos/planilha-exemplo.csv", size: 120 },
    { lessonId: aulas("3")[1].id, name: "Planilha de acompanhamento.csv", url: "/exemplos/planilha-exemplo.csv", size: 120 },
  ]);
  // Uma aula com vídeo do YouTube, pra mostrar outro player
  await db
    .update(s.lessons)
    .set({ videoUrl: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", videoProvider: "youtube", durationSec: 635, captionsUrl: null })
    .where(sql`${s.lessons.id} = ${aulas("B1")[0].id}`);

  /* --------------------------------- pessoas ------------------------------ */
  const emailDono = (process.env.OWNER_EMAIL || "dono@sdm.test").trim().toLowerCase();
  const senhaDono = process.env.OWNER_PASSWORD || "sdm-admin-123";
  await db.insert(s.users).values({ name: "Dono", email: emailDono, role: "dono", passwordHash: hashSenha(senhaDono), onboardedAt: new Date() });

  const [ana, bia, carla] = await db
    .insert(s.users)
    .values([
      { name: "Ana Souza", email: "ana@sdm.test", phone: "+55 11 90000-0001", createdAt: dias(0) },
      { name: "Bia Martins", email: "bia@sdm.test", phone: "+55 21 90000-0002", onboardedAt: dias(20), lastSeenAt: dias(1), createdAt: dias(21), tags: ["turma-1"] },
      {
        name: "Carla Dias",
        email: "carla@sdm.test",
        phone: "+55 31 90000-0003",
        onboardedAt: dias(58),
        lastSeenAt: dias(16),
        createdAt: dias(60),
        track: "pago",
        tags: ["turma-1"],
      },
    ])
    .returning();

  await db.insert(s.enrollments).values([
    { userId: ana.id, productId: principal.id, source: "webhook", startsAt: dias(0), transactionId: "seed-ana-1" },
    { userId: bia.id, productId: principal.id, source: "webhook", startsAt: dias(21), transactionId: "seed-bia-1" },
    { userId: bia.id, productId: bonus.id, source: "webhook", startsAt: dias(21), transactionId: "seed-bia-2" },
    { userId: carla.id, productId: principal.id, source: "manual", startsAt: dias(60), transactionId: null },
  ]);

  const concluir = async (userId: string, numeros: string[], haDias: number) => {
    for (const n of numeros) {
      await db.insert(s.lessonProgress).values(
        aulas(n).map((a) => ({ userId, lessonId: a.id, positionSec: DUR, percent: 100, completed: true, completedAt: dias(haDias), updatedAt: dias(haDias) })),
      );
      const t = tarefaPorModulo.get(n)!;
      await db.insert(s.taskSubmissions).values({
        taskId: t.id,
        userId,
        answer: t.answerType === "texto" ? "Guia de receitas saudáveis em inglês, feito com IA, pra mães que trabalham fora." : t.answerType === "link" ? "https://minhapagina.exemplo.com" : t.answerType === "multipla" ? t.options[0] : "Feito",
        status: t.needsApproval ? "aprovada" : "enviada",
        reviewedAt: t.needsApproval ? dias(haDias) : null,
        createdAt: dias(haDias),
        updatedAt: dias(haDias),
      });
    }
  };
  const ganhar = (userId: string, chaves: string[], haDias: number) =>
    db.insert(s.userMilestones).values(chaves.map((k) => ({ userId, milestoneId: marcoPorChave.get(k)!.id, earnedAt: dias(haDias), seenAt: dias(haDias) })));

  // Bia: terminou 0 e 1, está no meio do 2. Estuda 3x por semana há 2 semanas.
  await concluir(bia.id, ["0", "1"], 6);
  await db.insert(s.lessonProgress).values([
    { userId: bia.id, lessonId: aulas("2")[0].id, positionSec: DUR, percent: 100, completed: true, completedAt: dias(2), updatedAt: dias(2) },
    { userId: bia.id, lessonId: aulas("2")[1].id, positionSec: 16, percent: 40, completed: false, updatedAt: dias(1) },
  ]);
  await ganhar(bia.id, ["primeiro_passo"], 18);
  const diasBia = new Set([1, 2, 4, 8, 9, 11, 15, 16, 18].map((d) => diaStr(dias(d))));
  await db.insert(s.studyDays).values([...diasBia].map((day) => ({ userId: bia.id, day }))).onConflictDoNothing();
  await db.insert(s.notes).values({ userId: bia.id, lessonId: aulas("1")[0].id, body: "Conta internacional: lembrar de conferir a taxa de saque antes de escolher." });

  // Carla: trilha Pago, chegou no módulo 6, enviou o print da primeira venda. Está parada há 16 dias.
  await concluir(carla.id, ["0", "1", "2", "3", "4", "5", "P1", "P2", "P3", "P4"], 20);
  await db.insert(s.lessonProgress).values([
    { userId: carla.id, lessonId: aulas("6")[0].id, positionSec: DUR, percent: 100, completed: true, completedAt: dias(17), updatedAt: dias(17) },
    { userId: carla.id, lessonId: aulas("6")[1].id, positionSec: 22, percent: 55, completed: false, updatedAt: dias(16) },
  ]);
  await db.insert(s.taskSubmissions).values({
    taskId: tarefaPorModulo.get("6")!.id,
    userId: carla.id,
    answer: "Primeira venda! 27 dólares, compradora dos Estados Unidos.",
    status: "enviada",
    createdAt: dias(16),
    updatedAt: dias(16),
  });
  await ganhar(carla.id, ["primeiro_passo", "base_pronta", "produto_escolhido", "funil_no_ar", "primeira_divulgacao"], 20);
  await db.insert(s.studyDays).values([16, 17, 20, 22, 23, 25].map((d) => ({ userId: carla.id, day: diaStr(dias(d)) }))).onConflictDoNothing();

  /* ---------------------------------- avisos ------------------------------ */
  await db.insert(s.announcements).values({
    channels: ["banner", "sino"],
    title: "Aula ao vivo nesta quinta, 20h",
    body: "A professora vai analisar páginas de alunas ao vivo. O link aparece aqui no dia.",
    filter: {},
    publishAt: dias(1),
  });

  await cliente.end();
  console.log("Conteúdo de exemplo criado.");
  console.log(`  Dono:   ${emailDono}  (senha da equipe: ${senhaDono})`);
  console.log("  Alunas: ana@sdm.test (nova) · bia@sdm.test (no meio) · carla@sdm.test (trilha Pago, parada há 16 dias)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
