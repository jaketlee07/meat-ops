import { describe, expect, it } from "vitest";
import { ownStackRefusal } from "./env.js";

const STACK_B_FILE = "SUPABASE_PROJECT_ID=meat-ops-b\nSUPABASE_API_PORT=55321\nSUPABASE_DB_PORT=55322\n";
const STACK_A = { apiUrl: "http://127.0.0.1:54321", dbUrl: "postgresql://postgres:postgres@127.0.0.1:54322/postgres" };
const STACK_B = { apiUrl: "http://127.0.0.1:55321", dbUrl: "postgresql://postgres:postgres@127.0.0.1:55322/postgres" };

describe("Own-stack check", () => {
  // STUB: AC-0015
  it("AC-0015: refuses when supabase status reports a stack other than the one supabase/.env names", () => {
    expect(ownStackRefusal(STACK_B_FILE, STACK_A)).toMatch(/supabase\/\.env/);
    expect(ownStackRefusal(STACK_B_FILE, STACK_B)).toBeNull();
  });
});

// Build-out of AC-0015, added after the stub was proven red.
import { readFileSync } from "node:fs";
import { namesOwnStack } from "./env.js";

describe("Own-stack check, every form", () => {
  const TEMPLATE = readFileSync(new URL("../supabase/stack-b.env", import.meta.url), "utf8");

  it("AC-0015: passes a folder that names no stack of its own", () => {
    expect(ownStackRefusal(null, STACK_A)).toBeNull();
    expect(ownStackRefusal("OPENAI_API_KEY=sk-local\n", STACK_A)).toBeNull();
    expect(namesOwnStack(null)).toBe(false);
    expect(namesOwnStack("OPENAI_API_KEY=sk-local\n")).toBe(false);
  });

  it("AC-0015: passes the stack B template, comments and blank lines included, on stack B", () => {
    expect(namesOwnStack(TEMPLATE)).toBe(true);
    expect(ownStackRefusal(TEMPLATE, STACK_B)).toBeNull();
  });

  it("AC-0015: refuses the stack B template on stack A, and names where the ports came from", () => {
    expect(ownStackRefusal(TEMPLATE, STACK_A)).toMatch(/supabase\/\.env.*API port 54321 and Postgres port 54322, from supabase status/);
    expect(ownStackRefusal(TEMPLATE, STACK_A, true)).toMatch(/from the API_URL and DB_URL in the environment/);
  });

  it("AC-0015: refuses when only one port differs", () => {
    const apiOnly = { apiUrl: STACK_B.apiUrl, dbUrl: STACK_A.dbUrl };
    const dbOnly = { apiUrl: STACK_A.apiUrl, dbUrl: STACK_B.dbUrl };
    expect(ownStackRefusal(STACK_B_FILE, apiOnly)).toMatch(/supabase\/\.env/);
    expect(ownStackRefusal(STACK_B_FILE, dbOnly)).toMatch(/supabase\/\.env/);
  });

  it("AC-0015: refuses a file that names its own stack without both ports as plain digits", () => {
    for (const file of [
      "SUPABASE_PROJECT_ID=meat-ops-b\nSUPABASE_DB_PORT=55322\n",
      "SUPABASE_PROJECT_ID=meat-ops-b\nSUPABASE_API_PORT=55321\n",
      "SUPABASE_PROJECT_ID=meat-ops-b\nSUPABASE_API_PORT=55321\nSUPABASE_DB_PORT=55322 # Postgres\n",
    ]) {
      expect(ownStackRefusal(file, STACK_B), JSON.stringify(file)).toMatch(/supabase\/\.env.*plain numbers/);
    }
  });

  it("AC-0015: reads the file as the CLI does: Windows line ends, leading spaces, an export prefix, and a colon count, and the last line for a name wins", () => {
    expect(namesOwnStack("export SUPABASE_PROJECT_ID=meat-ops-b\n")).toBe(true);
    expect(namesOwnStack("  SUPABASE_PROJECT_ID=meat-ops-b\n")).toBe(true);
    expect(namesOwnStack("SUPABASE_PROJECT_ID: meat-ops-b\n")).toBe(true);
    expect(namesOwnStack("SUPABASE_PROJECT_ID = meat-ops-b\n")).toBe(true);
    const otherForms = "  SUPABASE_PROJECT_ID: meat-ops-b\nSUPABASE_API_PORT: 55321\n  SUPABASE_DB_PORT = 55322\n";
    expect(ownStackRefusal(otherForms, STACK_B)).toBeNull();
    expect(ownStackRefusal(otherForms, STACK_A)).toMatch(/supabase\/\.env/);
    const crlf = STACK_B_FILE.replaceAll("\n", "\r\n");
    expect(ownStackRefusal(crlf, STACK_B)).toBeNull();
    expect(ownStackRefusal(crlf, STACK_A)).toMatch(/supabase\/\.env/);
    const repointed = `${STACK_B_FILE}SUPABASE_API_PORT=54321\nSUPABASE_DB_PORT=54322\n`;
    expect(ownStackRefusal(repointed, STACK_A)).toBeNull();
    expect(ownStackRefusal(repointed, STACK_B)).toMatch(/supabase\/\.env/);
  });

  it("AC-0015: compares the Postgres port pg connects to, which a port query parameter overrides", () => {
    const hidden = { apiUrl: STACK_B.apiUrl, dbUrl: `${STACK_B.dbUrl}?port=54322` };
    expect(ownStackRefusal(STACK_B_FILE, hidden)).toMatch(/supabase\/\.env.*Postgres port 54322/);
    const twice = { apiUrl: STACK_B.apiUrl, dbUrl: `${STACK_A.dbUrl}?port=54322&port=55322` };
    expect(ownStackRefusal(STACK_B_FILE, twice)).toBeNull();
  });

  it("AC-0015: counts any non-comment line where SUPABASE_PROJECT_ID meets = or :, as the CLI reads them", () => {
    expect(namesOwnStack('OPENAI_API_KEY="k" SUPABASE_PROJECT_ID=meat-ops-b\n')).toBe(true);
    expect(namesOwnStack("OPENAI_API_KEY=k\rSUPABASE_PROJECT_ID=meat-ops-b\r")).toBe(true);
    expect(namesOwnStack("# SUPABASE_PROJECT_ID=meat-ops-b\nOPENAI_API_KEY=k\n")).toBe(false);
    expect(namesOwnStack("XSUPABASE_PROJECT_ID=meat-ops-b\n")).toBe(false);
    const bareCr = STACK_B_FILE.replaceAll("\n", "\r");
    expect(ownStackRefusal(bareCr, STACK_A)).toMatch(/supabase\/\.env/);
  });

  it("AC-0015: refuses a DB_URL that Postgres re-reads before connecting", () => {
    const encoded = { apiUrl: STACK_B.apiUrl, dbUrl: `${STACK_A.dbUrl}?p%6Frt=55322&x=%zz` };
    expect(ownStackRefusal(STACK_B_FILE, encoded)).toMatch(/supabase\/\.env.*DB_URL has a space or a stray %/);
    const spaced = { apiUrl: STACK_B.apiUrl, dbUrl: `${STACK_B.dbUrl}?application_name=a b` };
    expect(ownStackRefusal(STACK_B_FILE, spaced)).toMatch(/supabase\/\.env/);
    const escaped = { apiUrl: STACK_B.apiUrl, dbUrl: `${STACK_B.dbUrl}?application_name=a%20b` };
    expect(ownStackRefusal(STACK_B_FILE, escaped)).toBeNull();
  });
});

// review-nits-2026-12: the checks that fail closed. Each refusal case also holds a
// value shaped like a key, which its message must not repeat.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ownStackFileRefusal,
  ownStackLocalExists,
  readRootEnv,
  STACK_A_API_PORT,
  STACK_A_DB_PORT,
} from "./env.js";

const KEY = "eyJmadeUpKeyShapedValue0123456789";
const CR = "\r";
const NEL = String.fromCharCode(0x85);
const NBSP = String.fromCharCode(0xa0);
const BOM = String.fromCharCode(0xfeff);
const ROOT_ENV_A = `SUPABASE_URL="http://127.0.0.1:54321"\nSUPABASE_ANON_KEY="${KEY}"\n`;
const ROOT_ENV_B = `SUPABASE_URL="http://127.0.0.1:55321"\nSUPABASE_ANON_KEY="${KEY}"\n`;
const NOT_OWN = "names its own Supabase stack";

function expectRefusal(message: string | null, pattern: RegExp, label = ""): void {
  expect(message, label).not.toBeNull();
  expect(message!, label).toMatch(pattern);
  expect(message!, label).toMatch(/Refusing to run\.$/);
  expect(message!, label).not.toContain(KEY);
}

describe("Own-stack check, review-nits-2026-12", () => {
  const TEMPLATE = readFileSync(new URL("../supabase/stack-b.env", import.meta.url), "utf8");

  it("review-nits-2026-12 AC-0025: refuses a supabase/.env.local whatever it holds, beside any supabase/.env or none", () => {
    for (const text of [null, `OPENAI_API_KEY=${KEY}\n`, TEMPLATE]) {
      expectRefusal(ownStackFileRefusal(text, true), /supabase\/\.env\.local/, JSON.stringify(text));
    }
    expect(ownStackFileRefusal(null, false)).toBeNull();
  });

  it("review-nits-2026-12 AC-0025, AC-0042: the readers find supabase/.env.local and the root .env in the folder the run starts in", () => {
    const folder = mkdtempSync(join(tmpdir(), "own-stack-"));
    const start = process.cwd();
    try {
      process.chdir(folder);
      expect(ownStackLocalExists()).toBe(false);
      expect(readRootEnv()).toBeNull();
      mkdirSync("supabase");
      writeFileSync(join("supabase", ".env.local"), "");
      writeFileSync(".env", ROOT_ENV_A);
      expect(ownStackLocalExists()).toBe(true);
      expect(readRootEnv()).toBe(ROOT_ENV_A);
    } finally {
      process.chdir(start);
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("review-nits-2026-12 AC-0026: refuses a character other than printable ASCII, a tab, or a CR before a line feed, and names the line", () => {
    const cases: Array<[string, number]> = [
      [`SUPABASE_PROJECT_ID${CR}=meat-ops-b\n`, 1],
      [`SUPABASE_PROJECT_ID${NEL}=meat-ops-b\n`, 1],
      [`OPENAI_API_KEY=${KEY}\nSUPABASE_PROJECT_ID${CR}=meat-ops-b\n`, 2],
      [`OPENAI_API_KEY=${KEY}${NBSP}\n`, 1],
      [`OPENAI_API_KEY=${KEY}\fx\n`, 1],
      [`${BOM}OPENAI_API_KEY=${KEY}\n`, 1],
      [`OPENAI_API_KEY=${KEY}${CR}`, 1],
      [`${STACK_B_FILE}OPENAI_API_KEY=${KEY}${String.fromCharCode(0xe9)}\n`, 4],
    ];
    for (const [text, line] of cases) {
      const pattern = new RegExp(`supabase/\\.env has, on line ${line}, a character`);
      expectRefusal(ownStackFileRefusal(text, false), pattern, JSON.stringify(text));
      // Whether or not the file names a stack of its own, and on either stack.
      expectRefusal(ownStackRefusal(text, STACK_A), pattern, JSON.stringify(text));
      expectRefusal(ownStackRefusal(text, STACK_B), pattern, JSON.stringify(text));
    }
    // The base's bare-CR copy of the stack B file, which it passed on stack B.
    const bareCr = STACK_B_FILE.replaceAll("\n", "\r");
    expectRefusal(ownStackRefusal(bareCr, STACK_B), /supabase\/\.env has, on line 1, a character/);
    // A tab is allowed.
    expect(ownStackFileRefusal(`OPENAI_API_KEY=${KEY}\t\n`, false)).toBeNull();
  });

  it("review-nits-2026-12 AC-0027: refuses a quote on a line that is not a comment, and names the line", () => {
    const cases: Array<[string, number]> = [
      [`OPENAI_API_KEY="${KEY}"\n`, 1],
      [`OPENAI_API_KEY='${KEY}'\n`, 1],
      [`OPENAI_API_KEY=\`${KEY}\`\n`, 1],
      // The probed form: a quoted value that closes on a `#` line, then the setting.
      [`OPENAI_API_KEY="${KEY}\n# x" SUPABASE_PROJECT_ID=meat-ops-b\n`, 1],
      [`# a note\n  OPENAI_API_KEY="${KEY}"\n`, 2],
      // The base's two quote cases, which it refused only as not plain numbers.
      ['SUPABASE_PROJECT_ID=meat-ops-b\nSUPABASE_API_PORT="55321"\nSUPABASE_DB_PORT=55322\n', 2],
      ['OPENAI_API_KEY="k" SUPABASE_PROJECT_ID=meat-ops-b\n', 1],
    ];
    for (const [text, line] of cases) {
      const pattern = new RegExp(`supabase/\\.env has a quote on line ${line}`);
      expectRefusal(ownStackFileRefusal(text, false), pattern, JSON.stringify(text));
      expectRefusal(ownStackRefusal(text, STACK_A), pattern, JSON.stringify(text));
      expectRefusal(ownStackRefusal(text, STACK_B), pattern, JSON.stringify(text));
    }
    // A comment line may hold a quote, indented or not.
    expect(ownStackFileRefusal(`# the "stack" note\n\t# it's fine\nOPENAI_API_KEY=${KEY}\n`, false)).toBeNull();
  });

  it("review-nits-2026-12 AC-0039: a folder that names no stack of its own runs only on stack A's ports, read as pg reads them", () => {
    const apiOnly = { apiUrl: STACK_B.apiUrl, dbUrl: STACK_A.dbUrl };
    const dbOnly = { apiUrl: STACK_A.apiUrl, dbUrl: STACK_B.dbUrl };
    const queryPort = { apiUrl: STACK_A.apiUrl, dbUrl: `${STACK_A.dbUrl}?port=55322` };
    const both = /stack A, on API port 54321 and Postgres port 54322, but this run would use API port (\d+) and Postgres port (\d+)/;
    for (const text of [null, `OPENAI_API_KEY=${KEY}\n`]) {
      for (const [env, api, db] of [
        [STACK_B, "55321", "55322"],
        [apiOnly, "55321", "54322"],
        [dbOnly, "54321", "55322"],
        [queryPort, "54321", "55322"],
      ] as const) {
        const message = ownStackRefusal(text, env);
        expectRefusal(message, both, JSON.stringify([text, env]));
        expect(both.exec(message!)!.slice(1)).toEqual([api, db]);
      }
      expect(ownStackRefusal(text, STACK_A)).toBeNull();
      // pg reads the last port parameter, and an empty one falls back to the URL's port.
      expect(ownStackRefusal(text, { apiUrl: STACK_A.apiUrl, dbUrl: `${STACK_B.dbUrl}?port=55322&port=54322` })).toBeNull();
      expect(ownStackRefusal(text, { apiUrl: STACK_A.apiUrl, dbUrl: `${STACK_A.dbUrl}?port=` })).toBeNull();
    }
    expectRefusal(ownStackRefusal(null, STACK_B, true), /from the API_URL and DB_URL in the environment/);
    expectRefusal(ownStackRefusal(null, STACK_B), /from supabase status/);
    expectRefusal(
      ownStackRefusal(null, { apiUrl: "http://127.0.0.1", dbUrl: "postgresql://postgres:postgres@127.0.0.1/postgres" }),
      /would use API port none and Postgres port none/,
    );
  });

  it("review-nits-2026-12 AC-0039: stack A's ports in test/env.ts are the [api] and [db] ports in supabase/config.toml", () => {
    const config = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8");
    const portOf = (section: string) => {
      const body = config.split(/^\[/m).find((part) => part.startsWith(`${section}]`));
      return /^port\s*=\s*(\d+)\s*$/m.exec(body ?? "")?.[1];
    };
    expect(portOf("api")).toBe(STACK_A_API_PORT);
    expect(portOf("db")).toBe(STACK_A_DB_PORT);
  });

  it("review-nits-2026-12 AC-0039: refuses a DB_URL that is not a postgresql or postgres URL", () => {
    const scheme = /DB_URL does not start with postgresql:\/\/ or postgres:\/\//;
    // A folder that names no stack of its own, on stack A's ports, and one that names stack B, on stack B's.
    const runs: Array<[string | null, string, string]> = [
      [null, STACK_A.apiUrl, "socket://127.0.0.1:54322/tmp"],
      [null, STACK_A.apiUrl, "SOCKET://127.0.0.1:54322/tmp"],
      [STACK_B_FILE, STACK_B.apiUrl, "socket://127.0.0.1:55322/tmp"],
    ];
    for (const [file, apiUrl, dbUrl] of runs) {
      const message = ownStackRefusal(file, { apiUrl, dbUrl });
      expectRefusal(message, scheme, dbUrl);
      expect(message).toBe(
        "Whatever this folder's supabase/.env names, this run's DB_URL does not start with postgresql:// or postgres://, so Postgres may connect somewhere other than its host and port, and the run cannot confirm which stack it reaches. Refusing to run.",
      );
    }
    // The two allowed schemes, the second also in upper case, pass the scheme check; stack A's own ports then pass.
    for (const dbUrl of [
      "postgresql://127.0.0.1:54322/postgres",
      "postgres://127.0.0.1:54322/postgres",
      "POSTGRES://127.0.0.1:54322/postgres",
    ]) {
      expect(ownStackRefusal(null, { apiUrl: STACK_A.apiUrl, dbUrl })).toBeNull();
    }
  });

  it("review-nits-2026-12 AC-0041: refuses a DB_URL that Postgres re-reads, or whose last port is not a plain number, whatever the folder names", () => {
    const strayPercent = /DB_URL has a space or a stray %/;
    const notNumber = /DB_URL has a port value that is not a plain number/;
    const cases: Array<[string, RegExp]> = [
      [`postgresql://postgres:postgres@127.0.0.1:55322/postgres?x=%zz&p%6Frt=54322`, strayPercent],
      [`${STACK_A.dbUrl}?application_name=a b`, strayPercent],
      [`${STACK_A.dbUrl}?application_name=a%`, strayPercent],
      [`${STACK_A.dbUrl}?application_name=a%4`, strayPercent],
      [`${STACK_A.dbUrl}?port=55322abc`, notNumber],
      [`${STACK_A.dbUrl}?port=54322&port=5432x`, notNumber],
    ];
    for (const text of [null, `OPENAI_API_KEY=${KEY}\n`, STACK_B_FILE]) {
      for (const [dbUrl, pattern] of cases) {
        for (const apiUrl of [STACK_A.apiUrl, STACK_B.apiUrl]) {
          const message = ownStackRefusal(text, { apiUrl, dbUrl });
          expectRefusal(message, pattern, JSON.stringify([text, dbUrl]));
          expect(message!).not.toContain(NOT_OWN);
          expect(message!).not.toContain("abc");
          expect(message!).not.toContain("5432x");
        }
      }
    }
    // A well-formed escape is read as it stands.
    expect(ownStackRefusal(null, { apiUrl: STACK_A.apiUrl, dbUrl: `${STACK_A.dbUrl}?application_name=a%20b` })).toBeNull();
  });

  it("review-nits-2026-12 AC-0042: refuses a root .env that holds SUPABASE_URL other than once, on one plain line, on the run's API port", () => {
    const wrongPort = /root \.env points SUPABASE_URL at API port 55321, but this run uses API port 54321/;
    const form = /root \.env holds the text SUPABASE_URL more than once, or other than as one plain SUPABASE_URL= line/;
    const cases: Array<[string, RegExp]> = [
      [ROOT_ENV_B, wrongPort],
      [`SUPABASE_URL=http://localhost:55321/\n`, wrongPort],
      [`${ROOT_ENV_A}export SUPABASE_URL=http://127.0.0.1:55321\n`, form],
      [`${ROOT_ENV_A}SUPABASE_URL:\nhttp://127.0.0.1:55321\n`, form],
      [`${BOM}SUPABASE_URL=http://127.0.0.1:55321\n`, form],
      [`${NBSP}SUPABASE_URL=http://127.0.0.1:54321\n`, form],
      [`${ROOT_ENV_A}# SUPABASE_URL review-nits check\n`, form],
      [`# SUPABASE_URL=http://127.0.0.1:54321\n`, form],
      [`SUPABASE_URL="http://127.0.0.1:54321\${X}"\n`, form],
      [`SUPABASE_URL=http://127.0.0.1:\${X}\n`, form],
      [`SUPABASE_URL = http://127.0.0.1:54321\n`, form],
      [`SUPABASE_URL='http://127.0.0.1:54321'\n`, form],
      [`SUPABASE_URL=http://127.0.0.1:54321${CR}`, form],
      [`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\n`, form],
    ];
    for (const text of [null, `OPENAI_API_KEY=${KEY}\n`]) {
      for (const [rootEnv, pattern] of cases) {
        expectRefusal(ownStackRefusal(text, STACK_A, false, rootEnv), pattern, JSON.stringify(rootEnv));
      }
    }
    // Whatever supabase/.env holds: a stack B folder's root .env must be on 55321.
    expectRefusal(
      ownStackRefusal(STACK_B_FILE, STACK_B, false, ROOT_ENV_A),
      /root \.env points SUPABASE_URL at API port 54321, but this run uses API port 55321/,
    );
    // The forms that pass: quoted or bare, a trailing slash, localhost, a CRLF line end.
    for (const rootEnv of [
      ROOT_ENV_A,
      "SUPABASE_URL=http://127.0.0.1:54321\n",
      "SUPABASE_URL=http://localhost:54321/\r\nSUPABASE_ANON_KEY=k\r\n",
      'SUPABASE_URL="http://127.0.0.1:54321/"',
      `SUPABASE_ANON_KEY="${KEY}"\n`,
      "",
    ]) {
      expect(ownStackRefusal(null, STACK_A, false, rootEnv), JSON.stringify(rootEnv)).toBeNull();
    }
  });

  it("review-nits-2026-12 AC-0028: passes a folder with neither file on stack A, and the stack B file and its CRLF copy on stack B, with or without the AGENTS.md root .env", () => {
    const crlf = TEMPLATE.replaceAll("\n", "\r\n");
    for (const [text, stack, rootEnv] of [
      [null, STACK_A, ROOT_ENV_A],
      [TEMPLATE, STACK_B, ROOT_ENV_B],
      [crlf, STACK_B, ROOT_ENV_B],
    ] as const) {
      expect(ownStackRefusal(text, stack), JSON.stringify(text)).toBeNull();
      expect(ownStackRefusal(text, stack, false, null), JSON.stringify(text)).toBeNull();
      expect(ownStackRefusal(text, stack, false, rootEnv), JSON.stringify(text)).toBeNull();
    }
  });
});
