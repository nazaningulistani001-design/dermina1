import { existsSync, readFileSync } from "node:fs";

const required = [
  "index.html", "client", "server", "shared", "drizzle", "public", "assets", "offline",
  "docs", "scripts", "package.json", "pnpm-lock.yaml", "tsconfig.json", "vite.config.ts",
  "drizzle.config.ts", "Dockerfile", ".env.example", ".gitignore", "README.md",
  "offline/offline.js", "offline/offline.css", "assets/dermina-mark.svg"
];
const missing = required.filter(path => !existsSync(path));
if (missing.length) {
  console.error(`Missing package paths: ${missing.join(", ")}`);
  process.exit(1);
}
const html = readFileSync("index.html", "utf8");
for (const marker of ["./offline/offline.css", "./offline/offline.js", "dir=\"rtl\""]) {
  if (!html.includes(marker)) throw new Error(`Offline entry is missing ${marker}`);
}
console.log(`DERMINA package layout verified: ${required.length} required paths present.`);
