import { describe, expect, it } from "vitest";
import { readStagingConfig, requireStagingConfig, STAGING_CONFIRMATION } from "./stagingSafety";

const validEnv = {
  DERMINA_STAGING_DATABASE_URL: "mysql://staging_user:secret@staging.example.invalid:3307/dermina_staging_ci",
  DERMINA_STAGING_DATABASE_NAME: "dermina_staging_ci",
  DERMINA_STAGING_CONFIRM: STAGING_CONFIRMATION,
  DERMINA_STAGING_DISPOSABLE: "true",
};

describe("staging database safety guard", () => {
  it("never falls back to DATABASE_URL", () => {
    expect(readStagingConfig({ DATABASE_URL: "mysql://unknown:unknown@unknown/production" })).toBeNull();
    expect(() => requireStagingConfig({ DATABASE_URL: "mysql://unknown:unknown@unknown/production" })).toThrow(/fallback is forbidden/);
  });

  it("requires explicit disposable confirmation and a dedicated database name", () => {
    expect(() => requireStagingConfig({ ...validEnv, DERMINA_STAGING_CONFIRM: "" })).toThrow(/explicit confirmation/);
    expect(() => requireStagingConfig({ ...validEnv, DERMINA_STAGING_DATABASE_NAME: "production" })).toThrow(/does not match/);
    expect(() => requireStagingConfig({ ...validEnv, DERMINA_STAGING_DATABASE_URL: "mysql://staging_user:secret@prod.example.invalid:3307/dermina_staging_ci" })).toThrow(/production\/shared\/live/);
  });

  it("returns only non-secret connection metadata for a valid target", () => {
    const config = requireStagingConfig(validEnv);
    expect(config).toEqual({ url: validEnv.DERMINA_STAGING_DATABASE_URL, databaseName: "dermina_staging_ci", host: "staging.example.invalid", port: 3307 });
  });
});
