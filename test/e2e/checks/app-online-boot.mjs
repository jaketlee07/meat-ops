// The app-online spec's boot checks (docs/specs/app-online/spec.md), run by hand
// with the repository folder as the one argument, while no app runs in that
// folder and no other folder runs tests on its stack: the check builds the app.
//   AC-0004: `npm run build`, then over one clean build `npm run start`, each with
//            APP_TIME_ZONE=Mars/Olympus, exit 1 before serving any request, print
//            the refusal line, and never print the value. Every start run also
//            checks that its port never answered a request, and reports how many
//            probes it sent and how many opened a connection.
//   AC-0044: `npm run start` with a made-up AWS_SECRET_ACCESS_KEY and VERCEL unset,
//            empty, then `true`, exits 1 and prints the name, never the value.
//   AC-0042: `npm run start` with VERCEL=1, a made-up AWS_SECRET_ACCESS_KEY, and a
//            made-up SUPABASE_SERVICE_ROLE_KEY exits 1, prints the second name, and
//            prints neither the first name nor either value.
import { spawn, spawnSync } from "node:child_process";
import { request } from "node:http";

const RULE = /SERVICE_ROLE|SECRET|JWT|DB_URL|DATABASE_URL|POSTGRES/i;
const REPO = process.argv[2];
if (!REPO) throw new Error("Pass the repository folder.");

const baseEnv = { ...process.env };
for (const key of Object.keys(baseEnv)) {
  if (RULE.test(key) || key === "APP_TIME_ZONE" || key === "VERCEL") delete baseEnv[key];
}

const ZONE_LINE = "Refusing to run: APP_TIME_ZONE is not a time zone name.";
const PRIVILEGED_LINE = "Refusing to run: privileged variable(s) in the app environment:";
const AWS_VALUE = "made-up-aws-value-7c1e";
const ROLE_VALUE = "made-up-role-value-9d4a";
const results = [];

// Each start listens on its own port. `next start` prints "Ready" before it loads
// next.config.ts, so the check asks the port for /sign-in every 25 ms while the
// process runs, and any HTTP answer means the app served a request. Each ask
// says whether a connection opened, so the result shows whether the probes
// reached a listening port at all.
const START_PORT = 3290;
function ask(port) {
  return new Promise((resolve) => {
    let connected = false;
    const sent = request({ host: "127.0.0.1", port, path: "/sign-in", agent: false, timeout: 2_000 }, (reply) => {
      reply.resume();
      resolve({ connected: true, status: reply.statusCode ?? 0 });
    });
    sent.on("socket", (socket) => socket.on("connect", () => (connected = true)));
    sent.on("timeout", () => sent.destroy());
    sent.on("error", () => resolve({ connected, status: null }));
    sent.end();
  });
}

// Runs one npm script with these variables added, and checks its exit and output.
function run(label, script, added, timeoutMs, check) {
  return new Promise((resolve) => {
    const env = { ...baseEnv };
    for (const [name, value] of Object.entries(added)) {
      if (value === undefined) delete env[name];
      else env[name] = value;
    }
    const args = script === "start" ? ["run", "start", "--", "-p", String(START_PORT)] : ["run", script];
    const child = spawn("npm", args, { cwd: REPO, env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
    let running = true;
    const answers = [];
    const probes = { sent: 0, reached: 0 };
    if (script === "start") {
      (async () => {
        while (running) {
          const { connected, status } = await ask(START_PORT);
          probes.sent += 1;
          if (connected) probes.reached += 1;
          if (status !== null) answers.push(status);
          await new Promise((done) => setTimeout(done, 25));
        }
      })();
    }
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
    }, timeoutMs);
    child.on("close", (code) => {
      running = false;
      clearTimeout(timer);
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
      const checks = { exit1: code === 1, notTimedOut: !timedOut, noAnswer: answers.length === 0, ...check(out) };
      const pass = Object.values(checks).every(Boolean);
      results.push({ label, pass, code, checks, probes: script === "start" ? probes : null });
      if (!pass) console.log(`--- FAIL ${label}\n${out.slice(0, 1500)}`);
      resolve();
    });
  });
}

// The start port must be free, or an answer could come from another app.
if ((await ask(START_PORT)).connected) throw new Error(`Port ${START_PORT} already listens; stop that app first.`);

const zoneCheck = (out) => ({ printsLine: out.includes(ZONE_LINE), noValue: !out.includes("Mars/Olympus") && !out.includes("Olympus") });

await run("AC-0004 build", "build", { APP_TIME_ZONE: "Mars/Olympus" }, 120_000, zoneCheck);

// One clean build for the start runs.
spawnSync("rm", ["-rf", ".next"], { cwd: REPO });
const clean = spawnSync("npm", ["run", "build"], { cwd: REPO, env: baseEnv, encoding: "utf8" });
console.log(`clean build exit=${clean.status}`);

await run("AC-0004 start", "start", { APP_TIME_ZONE: "Mars/Olympus" }, 30_000, zoneCheck);

for (const [label, vercel] of [
  ["unset", undefined],
  ["empty", ""],
  ["true", "true"],
]) {
  await run(`AC-0044 start VERCEL ${label}`, "start", { VERCEL: vercel, AWS_SECRET_ACCESS_KEY: AWS_VALUE }, 30_000, (out) => ({
    printsName: out.includes(`${PRIVILEGED_LINE} AWS_SECRET_ACCESS_KEY`),
    noValue: !out.includes(AWS_VALUE),
  }));
}

await run(
  "AC-0042 start VERCEL 1",
  "start",
  { VERCEL: "1", AWS_SECRET_ACCESS_KEY: AWS_VALUE, SUPABASE_SERVICE_ROLE_KEY: ROLE_VALUE },
  30_000,
  (out) => ({
    printsRoleName: out.includes(`${PRIVILEGED_LINE} SUPABASE_SERVICE_ROLE_KEY`),
    noAwsName: !out.includes("AWS_SECRET_ACCESS_KEY"),
    noValues: !out.includes(AWS_VALUE) && !out.includes(ROLE_VALUE),
  }),
);

for (const r of results) {
  const detail = Object.entries(r.checks)
    .map(([name, ok]) => `${name}=${ok}`)
    .join(" ");
  const reach = r.probes ? ` probes=${r.probes.sent} reached=${r.probes.reached}` : "";
  console.log(`${r.pass ? "PASS" : "FAIL"} ${r.label.padEnd(26)} exit=${r.code} ${detail}${reach}`);
}
const failed = results.filter((r) => !r.pass).length;
console.log(`total=${results.length} failed=${failed}`);
process.exit(failed === 0 && clean.status === 0 ? 0 : 1);
