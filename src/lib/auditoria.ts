import "server-only";
import { db } from "@/db";
import { auditLog } from "@/db/schema";

/** Registra uma ação do time (Admin > Equipe > Registro de ações). */
export async function registrarAcao(
  actorId: string | null,
  action: string,
  alvo?: { tipo?: string; id?: string; detalhe?: string },
) {
  try {
    await db.insert(auditLog).values({
      actorId,
      action,
      targetType: alvo?.tipo ?? null,
      targetId: alvo?.id ?? null,
      detail: alvo?.detalhe ?? null,
    });
  } catch (e) {
    console.error("auditoria", e);
  }
}
