// Applies the SQL migrations in drizzle/ before a production build (Vercel runs
// `npm run vercel-build`). Uses MIGRATION_DATABASE_URL (Supabase: the Session
// pooler string, port 5432) and falls back to DATABASE_URL.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
if (!url) {
  console.log("migrate: no database URL set, skipping migrations.");
  process.exit(0);
}
const local = /@(localhost|127\.0\.0\.1|db)[:/]/.test(url);
const sql = postgres(url, { max: 1, prepare: false, ssl: local ? false : "require", onnotice: () => {} });
try {
  await migrate(drizzle(sql), { migrationsFolder: "drizzle" });
  console.log("migrate: database is up to date.");
} finally {
  await sql.end();
}
