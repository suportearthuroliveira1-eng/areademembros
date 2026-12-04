import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Tipos compartilhados                                                */
/* ------------------------------------------------------------------ */

export type Papel = "aluna" | "suporte" | "editor" | "admin" | "dono";
export type Trilha = "pago" | "organico";
export type TrilhaModulo = "nucleo" | "pago" | "organico" | "bonus";
export type StatusConteudo = "rascunho" | "publicado" | "agendado";
export type TipoAula = "aula" | "pratica" | "tarefa" | "ao_vivo";
export type TipoResposta = "fiz" | "texto" | "link" | "arquivo" | "multipla";
export type StatusEnvio = "enviada" | "aprovada" | "ajuste";
export type Plataforma = "hubla" | "lastlink" | "hotmart" | "manual";

/** Regra de desbloqueio de módulo ou aula. */
export type RegraDesbloqueio =
  | { tipo: "livre" }
  | { tipo: "apos_modulo"; moduloId: string }
  | { tipo: "apos_aula"; aulaId: string }
  | { tipo: "dias"; dias: number }
  | { tipo: "data"; data: string }
  | { tipo: "tarefa"; tarefaId: string };

/** Gatilho de marco. Marcos de tarefa são ligados pela própria tarefa (tasks.milestone_id). */
export type GatilhoMarco =
  | { tipo: "primeira_aula" }
  | { tipo: "modulo"; moduloIds: string[] }
  | { tipo: "tarefa" };

export type FiltroAviso = {
  trilha?: Trilha | null;
  moduloId?: string | null;
  etiqueta?: string | null;
};

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const criadoEm = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const ts = (nome: string) => timestamp(nome, { withTimezone: true });

/* ------------------------------------------------------------------ */
/* Pessoas e acesso                                                    */
/* ------------------------------------------------------------------ */

export const users = pgTable(
  "users",
  {
    id: id(),
    name: text("name").notNull().default(""),
    email: text("email").notNull(),
    phone: text("phone"),
    photoUrl: text("photo_url"),
    role: text("role").$type<Papel>().notNull().default("aluna"),
    status: text("status").$type<"ativa" | "pausada">().notNull().default("ativa"),
    pausedReason: text("paused_reason"),
    track: text("track").$type<Trilha>(),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    teamNotes: text("team_notes").notNull().default(""),
    passwordHash: text("password_hash"),
    onboardedAt: ts("onboarded_at"),
    playbackRate: real("playback_rate").notNull().default(1),
    bellSeenAt: ts("bell_seen_at"),
    lastSeenAt: ts("last_seen_at"),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email), index("users_role_idx").on(t.role)],
).enableRLS();

export const products = pgTable(
  "products",
  {
    id: id(),
    name: text("name").notNull(),
    platform: text("platform").$type<Plataforma>().notNull().default("manual"),
    externalId: text("external_id"),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("products_platform_external_idx").on(t.platform, t.externalId)],
).enableRLS();

export const enrollments = pgTable(
  "enrollments",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    source: text("source").$type<"webhook" | "manual" | "csv">().notNull().default("manual"),
    startsAt: ts("starts_at").notNull().defaultNow(),
    endsAt: ts("ends_at"),
    status: text("status").$type<"ativo" | "pausado">().notNull().default("ativo"),
    pausedReason: text("paused_reason"),
    transactionId: text("transaction_id"),
    createdAt: criadoEm(),
  },
  (t) => [
    index("enrollments_user_id_idx").on(t.userId),
    uniqueIndex("enrollments_user_product_idx").on(t.userId, t.productId),
    index("enrollments_transaction_idx").on(t.transactionId),
  ],
).enableRLS();

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    deviceId: text("device_id"),
    device: text("device").notNull().default("Aparelho"),
    userAgent: text("user_agent"),
    ip: text("ip"),
    city: text("city"),
    createdAt: criadoEm(),
    lastUsedAt: ts("last_used_at").notNull().defaultNow(),
    expiresAt: ts("expires_at").notNull(),
    revokedAt: ts("revoked_at"),
  },
  (t) => [uniqueIndex("sessions_token_idx").on(t.tokenHash), index("sessions_user_id_idx").on(t.userId)],
).enableRLS();

/** Link de entrada direta (e-mail de boas-vindas, convite da equipe). Uso único. */
export const loginTokens = pgTable(
  "login_tokens",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    purpose: text("purpose").$type<"entrar" | "senha">().notNull().default("entrar"),
    expiresAt: ts("expires_at").notNull(),
    usedAt: ts("used_at"),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("login_tokens_hash_idx").on(t.tokenHash), index("login_tokens_user_id_idx").on(t.userId)],
).enableRLS();

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: id(),
    deviceId: text("device_id"),
    ip: text("ip"),
    email: text("email"),
    ok: boolean("ok").notNull().default(false),
    createdAt: criadoEm(),
  },
  (t) => [index("login_attempts_device_idx").on(t.deviceId, t.createdAt), index("login_attempts_ip_idx").on(t.ip, t.createdAt)],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Conteúdo                                                            */
/* ------------------------------------------------------------------ */

export const phases = pgTable("phases", {
  id: id(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#0F5C4A"),
  sort: integer("sort").notNull().default(0),
  createdAt: criadoEm(),
}).enableRLS();

export const modules = pgTable(
  "modules",
  {
    id: id(),
    phaseId: uuid("phase_id").notNull().references(() => phases.id, { onDelete: "cascade" }),
    number: text("number").notNull().default(""),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    coverUrl: text("cover_url"),
    bannerUrl: text("banner_url"),
    track: text("track").$type<TrilhaModulo>().notNull().default("nucleo"),
    /** Etapa do mapa da jornada (0 Começo … 7 Escala). */
    stage: integer("stage"),
    sort: integer("sort").notNull().default(0),
    status: text("status").$type<StatusConteudo>().notNull().default("rascunho"),
    publishAt: ts("publish_at"),
    unlockRule: jsonb("unlock_rule").$type<RegraDesbloqueio>().notNull().default({ tipo: "livre" }),
    createdAt: criadoEm(),
  },
  (t) => [index("modules_phase_id_idx").on(t.phaseId)],
).enableRLS();

export const moduleProducts = pgTable(
  "module_products",
  {
    moduleId: uuid("module_id").notNull().references(() => modules.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.moduleId, t.productId] })],
).enableRLS();

export const lessons = pgTable(
  "lessons",
  {
    id: id(),
    moduleId: uuid("module_id").notNull().references(() => modules.id, { onDelete: "cascade" }),
    number: text("number").notNull().default(""),
    title: text("title").notNull(),
    kind: text("kind").$type<TipoAula>().notNull().default("aula"),
    videoUrl: text("video_url"),
    videoProvider: text("video_provider"),
    durationSec: integer("duration_sec").notNull().default(0),
    thumbUrl: text("thumb_url"),
    captionsUrl: text("captions_url"),
    description: text("description").notNull().default(""),
    sort: integer("sort").notNull().default(0),
    status: text("status").$type<StatusConteudo>().notNull().default("rascunho"),
    publishAt: ts("publish_at"),
    commentsEnabled: boolean("comments_enabled").notNull().default(false),
    unlockRule: jsonb("unlock_rule").$type<RegraDesbloqueio>().notNull().default({ tipo: "livre" }),
    createdAt: criadoEm(),
  },
  (t) => [index("lessons_module_id_idx").on(t.moduleId)],
).enableRLS();

export const lessonButtons = pgTable(
  "lesson_buttons",
  {
    id: id(),
    lessonId: uuid("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    url: text("url").notNull(),
    style: text("style").$type<"principal" | "secundario" | "texto">().notNull().default("secundario"),
    target: text("target").$type<"mesma" | "nova" | "app">().notNull().default("nova"),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("lesson_buttons_lesson_id_idx").on(t.lessonId)],
).enableRLS();

export const lessonFiles = pgTable(
  "lesson_files",
  {
    id: id(),
    lessonId: uuid("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    url: text("url").notNull(),
    size: integer("size").notNull().default(0),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("lesson_files_lesson_id_idx").on(t.lessonId)],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Marcos, tarefas e progresso                                         */
/* ------------------------------------------------------------------ */

export const milestones = pgTable(
  "milestones",
  {
    id: id(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    badge: text("badge").notNull().default("estrela"),
    trigger: jsonb("trigger").$type<GatilhoMarco>().notNull().default({ tipo: "tarefa" }),
    sort: integer("sort").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("milestones_key_idx").on(t.key)],
).enableRLS();

export const userMilestones = pgTable(
  "user_milestones",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    milestoneId: uuid("milestone_id").notNull().references(() => milestones.id, { onDelete: "cascade" }),
    earnedAt: ts("earned_at").notNull().defaultNow(),
    seenAt: ts("seen_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.milestoneId] })],
).enableRLS();

export const tasks = pgTable(
  "tasks",
  {
    id: id(),
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id").notNull().references(() => modules.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    instructions: text("instructions").notNull().default(""),
    answerType: text("answer_type").$type<TipoResposta>().notNull().default("fiz"),
    options: jsonb("options").$type<string[]>().notNull().default([]),
    needsApproval: boolean("needs_approval").notNull().default(false),
    blocksNext: boolean("blocks_next").notNull().default(false),
    milestoneId: uuid("milestone_id").references(() => milestones.id, { onDelete: "set null" }),
    dueDays: integer("due_days"),
    sort: integer("sort").notNull().default(0),
    createdAt: criadoEm(),
  },
  (t) => [index("tasks_lesson_id_idx").on(t.lessonId), index("tasks_module_id_idx").on(t.moduleId)],
).enableRLS();

export const taskSubmissions = pgTable(
  "task_submissions",
  {
    id: id(),
    taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    answer: text("answer").notNull().default(""),
    fileUrl: text("file_url"),
    status: text("status").$type<StatusEnvio>().notNull().default("enviada"),
    teamComment: text("team_comment"),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: ts("reviewed_at"),
    createdAt: criadoEm(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("task_submissions_task_user_idx").on(t.taskId, t.userId),
    index("task_submissions_user_id_idx").on(t.userId),
    index("task_submissions_status_idx").on(t.status),
  ],
).enableRLS();

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
    positionSec: integer("position_sec").notNull().default(0),
    percent: integer("percent").notNull().default(0),
    completed: boolean("completed").notNull().default(false),
    completedAt: ts("completed_at"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), index("lesson_progress_lesson_id_idx").on(t.lessonId)],
).enableRLS();

export const notes = pgTable(
  "notes",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
    body: text("body").notNull().default(""),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
).enableRLS();

/** Dias em que a aluna estudou (base da sequência semanal). */
export const studyDays = pgTable(
  "study_days",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
).enableRLS();

export const comments = pgTable(
  "comments",
  {
    id: id(),
    lessonId: uuid("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: text("status").$type<"pendente" | "aprovado" | "oculto">().notNull().default("pendente"),
    createdAt: criadoEm(),
  },
  (t) => [index("comments_lesson_id_idx").on(t.lessonId)],
).enableRLS();

export const certificates = pgTable(
  "certificates",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    issuedAt: ts("issued_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("certificates_user_idx").on(t.userId), uniqueIndex("certificates_code_idx").on(t.code)],
).enableRLS();

/** Mural de primeiras vendas (só entra quem aceita). */
export const wallPosts = pgTable(
  "wall_posts",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    photoUrl: text("photo_url"),
    country: text("country").notNull().default(""),
    createdAt: criadoEm(),
  },
  (t) => [uniqueIndex("wall_posts_user_idx").on(t.userId)],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Comunicação e operação                                              */
/* ------------------------------------------------------------------ */

export const announcements = pgTable("announcements", {
  id: id(),
  /** Onde aparece: banner da home, sino, e-mail. */
  channels: text("channels").array().notNull().default(sql`'{}'::text[]`),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  imageUrl: text("image_url"),
  linkUrl: text("link_url"),
  filter: jsonb("filter").$type<FiltroAviso>().notNull().default({}),
  publishAt: ts("publish_at").notNull().defaultNow(),
  endsAt: ts("ends_at"),
  emailSentAt: ts("email_sent_at"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: criadoEm(),
}).enableRLS();

export const automations = pgTable(
  "automations",
  {
    id: id(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    enabled: boolean("enabled").notNull().default(true),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("automations_key_idx").on(t.key)],
).enableRLS();

/** Evita mandar a mesma automação duas vezes pra mesma aluna. */
export const automationSends = pgTable(
  "automation_sends",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    ref: text("ref").notNull().default(""),
    sentAt: ts("sent_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key, t.ref] })],
).enableRLS();

export const emailLog = pgTable(
  "email_log",
  {
    id: id(),
    to: text("to").notNull(),
    subject: text("subject").notNull(),
    html: text("html").notNull(),
    kind: text("kind").notNull().default("geral"),
    status: text("status").$type<"enviado" | "simulado" | "erro">().notNull().default("simulado"),
    error: text("error"),
    createdAt: criadoEm(),
  },
  (t) => [index("email_log_created_idx").on(t.createdAt)],
).enableRLS();

export const buttonClicks = pgTable(
  "button_clicks",
  {
    id: id(),
    buttonId: uuid("button_id").notNull().references(() => lessonButtons.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: criadoEm(),
  },
  (t) => [index("button_clicks_button_idx").on(t.buttonId)],
).enableRLS();

export const webhookLogs = pgTable(
  "webhook_logs",
  {
    id: id(),
    platform: text("platform").$type<Plataforma>().notNull(),
    event: text("event").notNull().default(""),
    /** aprovada | cancelada | outro */
    action: text("action").notNull().default("outro"),
    transactionId: text("transaction_id"),
    email: text("email"),
    payload: jsonb("payload").notNull().default({}),
    status: text("status").$type<"recebido" | "processado" | "ignorado" | "erro">().notNull().default("recebido"),
    message: text("message"),
    createdAt: criadoEm(),
    processedAt: ts("processed_at"),
  },
  (t) => [
    index("webhook_logs_created_idx").on(t.createdAt),
    // Idempotência: cada transação + ação só é processada uma vez.
    uniqueIndex("webhook_logs_once_idx")
      .on(t.platform, t.transactionId, t.action)
      .where(sql`status = 'processado'`),
  ],
).enableRLS();

export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    detail: text("detail"),
    createdAt: criadoEm(),
  },
  (t) => [index("audit_log_created_idx").on(t.createdAt)],
).enableRLS();

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
}).enableRLS();

export type User = typeof users.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Phase = typeof phases.$inferSelect;
export type Module = typeof modules.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type LessonButton = typeof lessonButtons.$inferSelect;
export type LessonFile = typeof lessonFiles.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type TaskSubmission = typeof taskSubmissions.$inferSelect;
export type LessonProgress = typeof lessonProgress.$inferSelect;
export type Milestone = typeof milestones.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;
export type Automation = typeof automations.$inferSelect;
export type WebhookLog = typeof webhookLogs.$inferSelect;
