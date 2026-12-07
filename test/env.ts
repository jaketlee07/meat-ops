import { execSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Resolves the local Supabase connection details from `supabase status -o env`.
// Nothing is hardcoded: URLs and keys come straight from the running stack.
// Results are cached on process.env so we only shell out once per process.
//
// Safety: the suites truncate tables and create users, so they must only ever
// reach a local stack. Every URL is checked before any detail is returned or
// cached (AC-0042).

export interface StackEnv {
  apiUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  dbUrl: string;
}

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

function assertLocalUrl(name: string, value: string): void {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} is not a valid URL, so its host is not local. Refusing to run.`);
  }
  if (!LOCAL_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error(`${name} host is not local (expected 127.0.0.1 or localhost). Refusing to run.`);
  }
  // `pg` lets a `host` query parameter replace the URL host, so refuse it.
  for (const key of url.searchParams.keys()) {
    const lower = key.toLowerCase();
    if (lower === "host" || lower === "hostaddr") {
      throw new Error(`${name} has a "${key}" query parameter, so its host is not local. Refusing to run.`);
    }
  }
}

function readStatusEnv(): Record<string, string> {
  let raw: string;
  try {
    raw = execSync("supabase status -o env", { encoding: "utf8" });
  } catch {
    throw new Error(
      "Could not read `supabase status`. Start the local stack first: `supabase start`.",
    );
  }
  const out: Record<string, string> = {};
  for (const line of raw.split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (match && match[1]) out[match[1]] = match[2] ?? "";
  }
  return out;
}

export function resolveStackEnv(): StackEnv {
  // Check whatever the environment already holds before anything else.
  if (process.env.API_URL) assertLocalUrl("API_URL", process.env.API_URL);
  if (process.env.DB_URL) assertLocalUrl("DB_URL", process.env.DB_URL);

  if (
    process.env.API_URL &&
    process.env.ANON_KEY &&
    process.env.SERVICE_ROLE_KEY &&
    process.env.DB_URL
  ) {
    return {
      apiUrl: process.env.API_URL,
      anonKey: process.env.ANON_KEY,
      serviceRoleKey: process.env.SERVICE_ROLE_KEY,
      dbUrl: process.env.DB_URL,
    };
  }

  const status = readStatusEnv();
  const apiUrl = status.API_URL;
  const anonKey = status.ANON_KEY;
  const serviceRoleKey = status.SERVICE_ROLE_KEY;
  const dbUrl = status.DB_URL;

  if (!apiUrl || !anonKey || !serviceRoleKey || !dbUrl) {
    throw new Error(
      "Local Supabase stack is not fully up (missing API_URL / ANON_KEY / SERVICE_ROLE_KEY / DB_URL). Run `supabase start`.",
    );
  }

  assertLocalUrl("API_URL", apiUrl);
  assertLocalUrl("DB_URL", dbUrl);

  process.env.API_URL = apiUrl;
  process.env.ANON_KEY = anonKey;
  process.env.SERVICE_ROLE_KEY = serviceRoleKey;
  process.env.DB_URL = dbUrl;

  return { apiUrl, anonKey, serviceRoleKey, dbUrl };
}

// The browser suite's port. It goes into the web server's shell command, so only
// canonical digits pass. Playwright takes any app that answers its port during the
// build as its own, so a folder on its own stack must name its port.
export function e2ePort(value: string | undefined, ownStack: boolean): number {
  if (value === undefined) {
    if (ownStack) {
      throw new Error(
        "This folder's supabase/.env names its own Supabase stack, so set E2E_PORT to that stack's browser port (3200 for stack B). Refusing to run.",
      );
    }
    return 3100;
  }
  if (!/^[1-9][0-9]{0,4}$/.test(value) || Number(value) > 65535) {
    throw new Error(
      "E2E_PORT must be a whole number from 1 to 65535 with no leading zero, or unset for port 3100. Refusing to run.",
    );
  }
  return Number(value);
}

// A folder's own Supabase stack settings: <cwd>/supabase/.env, the file the
// Supabase CLI reads in the same folder. Null when the folder has none.
export function readOwnStackFile(): string | null {
  try {
    return readFileSync(join(process.cwd(), "supabase", ".env"), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

// Lines end at LF, CRLF, or a bare CR, as in the CLI's env loader.
function linesOf(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

// Setting lines as the CLI's env loader reads them: leading spaces, an optional
// `export`, `=` or `:` between name and value, and the last line for a name wins.
// Any other line is skipped.
function settingsOf(text: string): Map<string, string> {
  const settings = new Map<string, string>();
  for (const line of linesOf(text)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*[=:]\s*(.*)$/.exec(line);
    if (match) settings.set(match[1]!, match[2]!);
  }
  return settings;
}

// A folder names its own stack when its supabase/.env sets SUPABASE_PROJECT_ID.
// A file with other names only, such as Studio's OPENAI_API_KEY, does not. The CLI
// also reads a setting after a quoted value on the same line, so any non-comment
// line where the name meets `=` or `:` counts, erring toward the refusals below.
export function namesOwnStack(text: string | null): boolean {
  if (text === null) return false;
  return linesOf(text).some((line) => !/^\s*#/.test(line) && /(?:^|[^A-Za-z0-9_])SUPABASE_PROJECT_ID\s*[=:]/.test(line));
}

// True when resolveStackEnv() will take the stack from the environment, not from
// `supabase status`. Read it before calling resolveStackEnv(), which caches there.
export function stackEnvIsSet(): boolean {
  return ["API_URL", "ANON_KEY", "SERVICE_ROLE_KEY", "DB_URL"].every((name) => Boolean(process.env[name]));
}

// Stack A's ports, as supabase/config.toml's [api] and [db] sections set them
// (test/own-stack.test.ts checks they match). A folder that names no stack of its
// own runs on stack A.
export const STACK_A_API_PORT = "54321";
export const STACK_A_DB_PORT = "54322";

// Whether <cwd>/supabase/.env.local exists. The Supabase CLI reads it beside
// supabase/.env, so its mere presence refuses the run, whatever it holds.
export function ownStackLocalExists(): boolean {
  try {
    lstatSync(join(process.cwd(), "supabase", ".env.local"));
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

// The folder-root .env, which the app reads day to day. Null when there is none.
export function readRootEnv(): string | null {
  try {
    return readFileSync(join(process.cwd(), ".env"), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

// Lines split at LF, with a CR directly before an LF removed. A CR anywhere else
// stays in its line.
function lfLines(text: string): string[] {
  const lines = text.split("\n");
  return lines.map((line, index) => (index < lines.length - 1 && line.endsWith("\r") ? line.slice(0, -1) : line));
}

// Refusals that need only the folder's files, so both runners call this before
// anything runs the Supabase CLI, whose parse errors print file text. Messages
// name the file, the line, and the kind of character, never a value.
export function ownStackFileRefusal(text: string | null, envLocal: boolean): string | null {
  if (envLocal) {
    return "This folder has a supabase/.env.local, which the Supabase CLI reads beside supabase/.env, so the run cannot confirm which stack it reaches. Refusing to run.";
  }
  if (text === null) return null;
  const lines = lfLines(text);
  // Printable ASCII and tabs only: the CLI's env reader skips other spaces and
  // line breaks inside a name, where this check would not see the setting.
  const odd = lines.findIndex((line) => /[^\t\x20-\x7e]/.test(line));
  if (odd !== -1) {
    return `This folder's supabase/.env has, on line ${odd + 1}, a character other than printable ASCII or a tab, or a carriage return that is not directly before a line feed, which the Supabase CLI may read differently, so the run cannot confirm which stack it reaches. Refusing to run.`;
  }
  // The CLI reads a quoted value across lines and a setting after it, so any quote
  // outside a comment line refuses.
  const quoted = lines.findIndex((line) => !/^[ \t]*#/.test(line) && /["'`]/.test(line));
  if (quoted !== -1) {
    return `This folder's supabase/.env has a quote on line ${quoted + 1}, which the Supabase CLI may read differently, so the run cannot confirm which stack it reaches. Refusing to run.`;
  }
  return null;
}

// The one form the folder-root .env may give SUPABASE_URL in: the AGENTS.md
// command's line, a local address on a port, with or without double quotes.
const ROOT_SUPABASE_URL = /^SUPABASE_URL=("?)http:\/\/(?:127\.0\.0\.1|localhost):([0-9]+)\/?\1$/;

// Refuses a run whose stack is not the one the folder names: its own stack when
// supabase/.env names one, stack A otherwise. Also refuses a folder-root .env
// that points the app at another port, so the app the folder serves day to day
// never reaches another folder's stack.
export function ownStackRefusal(
  text: string | null,
  env: { apiUrl: string; dbUrl: string },
  fromEnvironment = false,
  rootEnv: string | null = null,
): string | null {
  const fileRefusal = ownStackFileRefusal(text, false);
  if (fileRefusal) return fileRefusal;
  // pg re-encodes a URL with a space or a stray `%` before reading it, so its port
  // can differ from the one read here.
  if (/ |%(?![0-9a-f]{2})/i.test(env.dbUrl)) {
    return "Whatever this folder's supabase/.env names, this run's DB_URL has a space or a stray % that Postgres reads differently, so the run cannot confirm which stack it reaches. Refusing to run.";
  }
  // A scheme other than postgresql: or postgres: (socket:, say) is read by pg as a Unix socket or a
  // default port, not the host and port read here. URL gives the scheme in lower case.
  if (!["postgresql:", "postgres:"].includes(new URL(env.dbUrl).protocol)) {
    return "Whatever this folder's supabase/.env names, this run's DB_URL does not start with postgresql:// or postgres://, so Postgres may connect somewhere other than its host and port, and the run cannot confirm which stack it reaches. Refusing to run.";
  }
  // pg connects to a `port` query parameter over the URL's own port; the last one
  // wins, and an empty one falls back to the URL's port.
  const dbUrl = new URL(env.dbUrl);
  const portParam = dbUrl.searchParams.getAll("port").at(-1);
  if (portParam && !/^[0-9]+$/.test(portParam)) {
    return "Whatever this folder's supabase/.env names, this run's DB_URL has a port value that is not a plain number, which Postgres reads differently, so the run cannot confirm which stack it reaches. Refusing to run.";
  }
  const runApiPort = new URL(env.apiUrl).port;
  const runDbPort = portParam || dbUrl.port;
  const source = fromEnvironment ? "the API_URL and DB_URL in the environment" : "supabase status";
  if (namesOwnStack(text)) {
    const settings = settingsOf(text!);
    const apiPort = settings.get("SUPABASE_API_PORT");
    const dbPort = settings.get("SUPABASE_DB_PORT");
    if (!apiPort || !dbPort || !/^[1-9][0-9]*$/.test(apiPort) || !/^[1-9][0-9]*$/.test(dbPort)) {
      return "This folder's supabase/.env names its own Supabase stack but does not set SUPABASE_API_PORT and SUPABASE_DB_PORT as plain numbers, so the run cannot confirm which stack it reaches. Refusing to run.";
    }
    if (runApiPort !== apiPort || runDbPort !== dbPort) {
      return `This folder's supabase/.env names a Supabase stack on API port ${apiPort} and Postgres port ${dbPort}, but this run would use API port ${runApiPort || "none"} and Postgres port ${runDbPort || "none"}, from ${source}, so it could reach another folder's stack. Refusing to run.`;
    }
  } else if (runApiPort !== STACK_A_API_PORT || runDbPort !== STACK_A_DB_PORT) {
    return `This folder names no Supabase stack of its own, so it belongs on stack A, on API port ${STACK_A_API_PORT} and Postgres port ${STACK_A_DB_PORT}, but this run would use API port ${runApiPort || "none"} and Postgres port ${runDbPort || "none"}, from ${source}, so it could reach another folder's stack. Refusing to run.`;
  }
  return rootEnvRefusal(rootEnv, runApiPort);
}

// The Next.js env loader can set SUPABASE_URL only where that text appears, so
// allowing it once, in one exact line, fails closed whatever forms the loader reads.
function rootEnvRefusal(rootEnv: string | null, runApiPort: string): string | null {
  if (rootEnv === null || !rootEnv.includes("SUPABASE_URL")) return null;
  const matches = lfLines(rootEnv)
    .map((line) => ROOT_SUPABASE_URL.exec(line))
    .filter((match) => match !== null);
  if (rootEnv.split("SUPABASE_URL").length !== 2 || matches.length !== 1) {
    return "This folder's root .env holds the text SUPABASE_URL more than once, or other than as one plain SUPABASE_URL= line with a local address, so the run cannot confirm which stack the app reaches. Refusing to run.";
  }
  const port = matches[0]![2]!;
  if (port !== runApiPort) {
    return `This folder's root .env points SUPABASE_URL at API port ${port}, but this run uses API port ${runApiPort || "none"}, so the app this folder serves could reach another folder's stack. Refusing to run.`;
  }
  return null;
}
