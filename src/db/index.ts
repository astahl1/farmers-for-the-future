import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const raw = process.env.DATABASE_URL?.trim();
if (!raw) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
if (!/^postgres(ql)?:\/\//.test(raw)) throw new Error("DATABASE_URL must be a connection string starting with postgresql://");
// postgres.js would send channel_binding to the server as a setting, which fails; SSL still applies.
const url = raw.replace(/([?&])channel_binding=[^&]*&?/, "$1").replace(/[?&]$/, "");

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
