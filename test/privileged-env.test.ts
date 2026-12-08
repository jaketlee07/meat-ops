import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { privilegedVariableNames } from "../src/privileged-env.js";

// The rule's own pattern, so each test starts with no matching name set and
// then sets exactly the names it lists. Every name goes back afterwards.
const MATCHES = /SERVICE_ROLE|SECRET|JWT|DB_URL|DATABASE_URL|POSTGRES/i;
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = {};
  for (const name of Object.keys(process.env)) {
    if (MATCHES.test(name)) {
      saved[name] = process.env[name];
      delete process.env[name];
    }
  }
});

afterEach(() => {
  for (const name of Object.keys(process.env)) if (MATCHES.test(name)) delete process.env[name];
  for (const [name, value] of Object.entries(saved)) if (value !== undefined) process.env[name] = value;
});

// Sets only these made-up values, then asks the rule.
function namesWith(names: string[], onVercel?: boolean): string[] {
  for (const name of names) process.env[name] = `made-up-${name.length}`;
  const found = onVercel === undefined ? privilegedVariableNames() : privilegedVariableNames(onVercel);
  for (const name of names) delete process.env[name];
  return found.sort();
}

describe("app-online: the privileged rule's one Vercel exemption", () => {
  it("AC-0039: on Vercel the rule skips exactly AWS_SECRET_ACCESS_KEY, and off Vercel it finds it", () => {
    expect(namesWith(["AWS_SECRET_ACCESS_KEY"], true)).toEqual([]);
    for (const name of ["aws_secret_access_key", "AWS_SECRET_ACCESS_KEY_PROD", "X_AWS_SECRET_ACCESS_KEY"]) {
      expect(namesWith([name], true), name).toEqual([name]);
    }
    expect(namesWith(["AWS_SECRET_ACCESS_KEY"], false)).toEqual(["AWS_SECRET_ACCESS_KEY"]);
    expect(namesWith(["AWS_SECRET_ACCESS_KEY"]), "no argument").toEqual(["AWS_SECRET_ACCESS_KEY"]);
  });

  it("AC-0040: on Vercel, beside the exempt name, the rule finds every other privileged name", () => {
    expect(
      namesWith(["AWS_SECRET_ACCESS_KEY", "VERCEL_AUTOMATION_BYPASS_SECRET", "SUPABASE_SERVICE_ROLE_KEY"], true),
    ).toEqual(["SUPABASE_SERVICE_ROLE_KEY", "VERCEL_AUTOMATION_BYPASS_SECRET"]);
  });
});
