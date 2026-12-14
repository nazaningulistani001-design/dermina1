import { requireStagingConfig, stagingSummary, STAGING_CONFIRMATION } from "../server/stagingSafety";

const staging = requireStagingConfig();
const restore = requireStagingConfig({
  ...process.env,
  DERMINA_STAGING_DATABASE_URL: process.env.DERMINA_STAGING_RESTORE_DATABASE_URL,
  DERMINA_STAGING_DATABASE_NAME: process.env.DERMINA_STAGING_RESTORE_DATABASE_NAME,
  DERMINA_STAGING_CONFIRM: process.env.DERMINA_STAGING_RESTORE_CONFIRM,
});

if (process.env.DERMINA_STAGING_RESTORE_CONFIRM !== STAGING_CONFIRMATION) {
  throw new Error("Unsafe staging configuration: explicit restore confirmation is required");
}
if (process.env.DERMINA_STAGING_RESTORE_EMPTY !== "true") {
  throw new Error("Unsafe staging configuration: DERMINA_STAGING_RESTORE_EMPTY=true is required");
}

console.log(JSON.stringify({ staging: stagingSummary(staging), restore: stagingSummary(restore) }));
