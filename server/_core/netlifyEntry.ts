// The idle limit must be set before the database module is loaded.
process.env.DB_IDLE_TIMEOUT_MS ||= "30000";
// Secure cookies, no error stack traces, and per-visitor rate limits behind Netlify's proxy.
process.env.NODE_ENV ||= "production";
process.env.TRUST_NETLIFY_IP = "1";

async function start() {
  const { createApp } = await import("./app");
  const app = createApp();
  app.set("trust proxy", 1);
  app.listen(Number(process.env.PORT) || 3000);
}

await start();

export {};
