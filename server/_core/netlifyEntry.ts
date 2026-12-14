// The idle limit must be set before the database module is loaded.
process.env.DB_IDLE_TIMEOUT_MS ||= "30000";

async function start() {
  const { createApp } = await import("./app");
  createApp().listen(Number(process.env.PORT) || 3000);
}

await start();

export {};
