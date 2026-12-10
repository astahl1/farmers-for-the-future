import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");

// Reuse one connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };
const local = /@(localhost|127\.0\.0\.1|db)[:/]/.test(url);
const sql =
  globalForDb.sql ??
  postgres(url, {
    max: 5,
    // Supabase's transaction pooler (port 6543) can't keep prepared statements between requests.
    prepare: false,
    ssl: local ? false : "require",
  });
if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;

export const db = drizzle(sql, { schema });
