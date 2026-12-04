import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalParaDb = globalThis as unknown as { __sdmSql?: ReturnType<typeof postgres> };

function conectar() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Falta a variável DATABASE_URL. Copie .env.example para .env.local e preencha.");
  }
  // prepare:false é exigido pelo pooler de transação do Supabase (porta 6543).
  return postgres(url, { prepare: false, max: process.env.NODE_ENV === "production" ? 5 : 10, idle_timeout: 20 });
}

const sql = globalParaDb.__sdmSql ?? conectar();
if (process.env.NODE_ENV !== "production") globalParaDb.__sdmSql = sql;

export const db = drizzle(sql, { schema });
export type Db = typeof db;
export { schema };
