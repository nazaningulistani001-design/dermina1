const DATABASE_NAME_PATTERN = /^dermina_(?:staging|test|verify)[a-z0-9_-]*$/i;
const FORBIDDEN_NAME_PATTERN = /(?:prod|production|shared|live)/i;

export const STAGING_CONFIRMATION = "DERMINA_STAGING_ISOLATED_DISPOSABLE";

export type StagingConfig = {
  url: string;
  databaseName: string;
  host: string;
  port: number;
};

function invalid(message: string): never {
  throw new Error(`Unsafe staging configuration: ${message}`);
}

export function readStagingConfig(env: NodeJS.ProcessEnv = process.env): StagingConfig | null {
  const rawUrl = env.DERMINA_STAGING_DATABASE_URL?.trim();
  if (!rawUrl) return null;
  if (env.DERMINA_STAGING_CONFIRM !== STAGING_CONFIRMATION) invalid("explicit confirmation is required");
  if (env.DERMINA_STAGING_DISPOSABLE !== "true") invalid("DERMINA_STAGING_DISPOSABLE=true is required");

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    invalid("the staging URL is not valid");
  }
  if (!/^mysql(?:\+tcp)?:$/.test(parsed.protocol)) invalid("only a MySQL-compatible URL is accepted");
  if (!parsed.hostname || !parsed.username || !parsed.password) invalid("host and dedicated credentials are required");

  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  const declaredName = env.DERMINA_STAGING_DATABASE_NAME?.trim();
  if (!declaredName || declaredName !== databaseName) invalid("declared database name does not match the URL");
  if (!DATABASE_NAME_PATTERN.test(databaseName) || FORBIDDEN_NAME_PATTERN.test(databaseName)) invalid("database name is not a dedicated staging/test name");
  if (FORBIDDEN_NAME_PATTERN.test(parsed.hostname)) invalid("host is identified as production/shared/live");

  return {
    url: rawUrl,
    databaseName,
    host: parsed.hostname,
    port: Number(parsed.port || 3306),
  };
}

export function requireStagingConfig(env: NodeJS.ProcessEnv = process.env): StagingConfig {
  const config = readStagingConfig(env);
  if (!config) invalid("DERMINA_STAGING_DATABASE_URL is required; DATABASE_URL fallback is forbidden");
  return config;
}

export function stagingSummary(config: StagingConfig) {
  return { host: config.host, port: config.port, databaseName: config.databaseName };
}
