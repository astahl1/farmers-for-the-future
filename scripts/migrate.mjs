// Applies the SQL migrations in drizzle/ before a production build (Vercel runs
// `npm run vercel-build`). Uses MIGRATION_DATABASE_URL (Supabase: the Session
// pooler string, port 5432) and falls back to DATABASE_URL.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Preview builds share the live database, so only production deploys may change it.
if (process.env.VERCEL_ENV === "preview") {
  console.log("migrate: preview build, skipping migrations.");
  process.exit(0);
}

const name = process.env.MIGRATION_DATABASE_URL?.trim() ? "MIGRATION_DATABASE_URL" : "DATABASE_URL";
const raw = process.env[name]?.trim();
if (!raw) {
  console.log("migrate: no database URL set, skipping migrations.");
  process.exit(0);
}
if (!/^postgres(ql)?:\/\//.test(raw)) {
  console.error(`migrate: ${name} must be a connection string starting with postgresql:// (check its value in your host's settings).`);
  process.exit(1);
}
// postgres.js would send channel_binding to the server as a setting, which fails; SSL still applies.
const url = raw.replace(/([?&])channel_binding=[^&]*&?/, "$1").replace(/[?&]$/, "");
const local = /@(localhost|127\.0\.0\.1|db)[:/]/.test(url);
const sql = postgres(url, { max: 1, prepare: false, ssl: local ? false : "require", onnotice: () => {} });
try {
  await migrate(drizzle(sql), { migrationsFolder: "drizzle" });
  console.log("migrate: database is up to date.");
} finally {
  await sql.end();
}
