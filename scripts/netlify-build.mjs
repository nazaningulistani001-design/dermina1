// Netlify build. Database changes happen ONLY when RUN_DB_SETUP=true is set on purpose.
import { execSync } from "node:child_process";

const run = (command, env = {}) => execSync(command, { stdio: "inherit", env: { ...process.env, ...env } });

run("npx vite build");
// Netlify Server entry, bundled here so path aliases and imports resolve the same everywhere.
run("npx esbuild server/_core/netlifyEntry.ts --bundle --platform=node --format=esm --packages=external --outfile=netlify/server/index.mjs");

if (process.env.RUN_DB_SETUP === "true") {
  if (!process.env.DATABASE_URL) throw new Error("RUN_DB_SETUP needs DATABASE_URL");
  if (process.env.CONTEXT && process.env.CONTEXT !== "production") throw new Error("Database setup runs only on a production deploy");
  run("npx drizzle-kit migrate");
  if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) run("npx tsx scripts/create-admin.ts", { ADMIN_IF_MISSING: "true" });
}
