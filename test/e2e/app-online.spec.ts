import { createServer, request as httpRequest } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { expect, test, type BrowserContext } from "@playwright/test";
import { query, resetTestData } from "../db";
import { resolveStackEnv } from "../env";
import { OPERATOR_EMAIL } from "../users";
import { ports, startSpare, type SpareApp } from "./invoices-page";
import { captureSignIn, operatorSessionCount, rawHttp10, rawHttp11, rawRequest } from "./raw-http";
import { fillReceipt, lotCount, openForm, SIGNED_OUT } from "./receiving-page";
import { addRaw } from "./reports-page";
import { isAuthCookie, readSession, tokenClaims, withExpiredAccessToken, withRefreshedTokens } from "./session";
import { OPERATOR_STATE, signInThroughForm } from "./states";

// The app-online spec's browser-suite criteria (docs/specs/app-online/spec.md).
// Every host name here is made up, under .example.

const HOSTED = "meat-ops.example";
const MISDIRECTED = "Misdirected request.";
const REFUSED_LINE = "Misdirected request refused:";

// ---- The business's zone ----

// Today's date in a zone, worked out here and never read from the app.
function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );
}

test.describe("the business's zone", () => {
  test("AC-0001: with TZ UTC, /reports with no period shows today's date in APP_TIME_ZONE as its To date", async ({
    browser,
    baseURL,
  }) => {
    // UTC+14 and UTC-11: their dates are never both the UTC date, so a run that
    // read TZ, or the suite's own zone, fails for at least one of them.
    for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago"]) {
      const spare = await startSpare(ports(baseURL).spare, { TZ: "UTC", APP_TIME_ZONE: zone });
      const context = await browser.newContext({ baseURL: spare.url, storageState: OPERATOR_STATE });
      try {
        const page = await context.newPage();
        const before = todayIn(zone);
        await page.goto("/reports");
        await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
        const to = await page.getByRole("form", { name: "Report period", exact: true }).getByLabel("To", { exact: true }).inputValue();
        // A run that crosses the zone's midnight may show either date.
        expect([before, todayIn(zone)], `the To date in ${zone}`).toContain(to);
      } finally {
        await context.close();
        await spare.stop();
      }
    }
  });
});

// ---- Sessions end 168 hours after sign-in ----

// Moves the session's sign-in time back `hours` on the local stack, refreshes the
// session at the stack's token endpoint with the browser's refresh token, and puts
// the new tokens in the browser's cookies. Returns the session's id.
async function ageSession(context: BrowserContext, hours: number): Promise<string> {
  const cookies = (await context.cookies()).filter(isAuthCookie);
  const stored = readSession(cookies);
  const before = tokenClaims(stored.access_token);
  const sessionId = String(before.session_id);
  const moved = await query<{ n: number }>(
    `with moved as (
       update auth.mfa_amr_claims set updated_at = updated_at - make_interval(hours => $2)
       where session_id = $1 returning 1)
     select count(*)::int as n from moved`,
    [sessionId, hours],
  );
  expect(moved[0]?.n, "the session's sign-in rows moved").toBeGreaterThan(0);

  const stack = resolveStackEnv();
  const refreshed = await fetch(`${stack.apiUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: stack.anonKey, "content-type": "application/json" },
    body: JSON.stringify({ refresh_token: stored.refresh_token }),
  });
  expect(refreshed.status, "the stack's refresh answer").toBe(200);
  const tokens = (await refreshed.json()) as { access_token: string; refresh_token: string; expires_at: number };

  // The new access token carries the moved sign-in time.
  const signedIn = (claims: Record<string, unknown>) =>
    Math.min(...(claims.amr as { timestamp: number }[]).map((entry) => entry.timestamp));
  expect(signedIn(tokenClaims(tokens.access_token)), "the refreshed sign-in time").toBe(
    signedIn(before) - hours * 3600,
  );
  await context.addCookies(withRefreshedTokens(cookies, tokens));
  return sessionId;
}

// A stand-in for the local stack's API: it passes every request on to the stack,
// except the sign-out, which it answers 503, as a failing auth server would.
async function signOutFailingApi(): Promise<{ url: string; signOuts: () => number; close: () => Promise<void> }> {
  const target = new URL(resolveStackEnv().apiUrl);
  let signOuts = 0;
  const server = createServer((incoming, answer) => {
    if (incoming.method === "POST" && incoming.url?.startsWith("/auth/v1/logout")) {
      signOuts += 1;
      incoming.resume();
      answer.writeHead(503, { "content-type": "application/json" });
      answer.end(JSON.stringify({ message: "made-up outage" }));
      return;
    }
    const onward = httpRequest(
      {
        host: target.hostname,
        port: target.port,
        path: incoming.url,
        method: incoming.method,
        headers: { ...incoming.headers, host: target.host },
        agent: false,
      },
      (reply) => {
        answer.writeHead(reply.statusCode ?? 502, reply.headers);
        reply.pipe(answer);
      },
    );
    onward.on("error", () => answer.destroy());
    incoming.pipe(onward);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", () => done()));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    signOuts: () => signOuts,
    close: () =>
      new Promise((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}

async function sessionRows(sessionId: string): Promise<number> {
  const [row] = await query<{ n: number }>("select count(*)::int as n from auth.sessions where id = $1", [sessionId]);
  return row?.n ?? -1;
}

// A POST of /receiving that is not a server action: a text/plain body and no Next-Action header.
async function plainPost(context: BrowserContext): Promise<{ status: number; body: string }> {
  const reply = await context.request.post("/receiving", {
    headers: { "content-type": "text/plain" },
    data: "made-up text",
    maxRedirects: 0,
  });
  return { status: reply.status(), body: await reply.text() };
}

const DESCRIPTION = "Made-up Online Brisket";

test.describe("sessions end 168 hours after sign-in", () => {
  test("AC-0010 and AC-0037: a session signed in 167 hours ago still loads /receiving and the page's POST", async ({
    browser,
    baseURL,
  }) => {
    await resetTestData();
    await addRaw("RAW-ONL", DESCRIPTION);
    // A session of its own, so the saved operator session that later tests reuse is untouched.
    const context = await browser.newContext({ baseURL });
    try {
      const page = await context.newPage();
      await signInThroughForm(page, OPERATOR_EMAIL);
      await ageSession(context, 167);

      // AC-0010
      const reply = await page.goto("/receiving");
      expect(reply?.status(), "status of /receiving").toBe(200);
      expect(new URL(page.url()).pathname).toBe("/receiving");
      await expect(page.getByRole("heading", { level: 1, name: "Receiving" })).toBeVisible();

      // AC-0037
      const post = await plainPost(context);
      expect(post.status, "status of the plain POST").toBe(200);
      expect(post.body).toContain(DESCRIPTION);
    } finally {
      await context.close();
    }
  });

  test("AC-0009, AC-0031, AC-0007, and AC-0008: a session signed in 169 hours ago is signed out on every method", async ({
    browser,
    baseURL,
  }) => {
    await resetTestData();
    await addRaw("RAW-ONL", DESCRIPTION);
    const context = await browser.newContext({ baseURL });
    try {
      const page = await context.newPage();
      await signInThroughForm(page, OPERATOR_EMAIL);
      // The form loads while the session is young, then the session ages.
      const f = await openForm(page, "/receiving?product=RAW-TOM");
      await fillReceipt(f, {});
      const sessionId = await ageSession(context, 169);

      // AC-0009: the Save answers signed out and writes no lot.
      await f.save.click();
      await expect(f.message).toHaveText(SIGNED_OUT);
      expect(await lotCount()).toBe(0);

      // AC-0031: the page's POST does not show the made-up product.
      const post = await plainPost(context);
      expect(post.body).not.toContain(DESCRIPTION);

      // AC-0007: a GET is sent to /sign-in.
      const redirect = await context.request.get("/receiving", { maxRedirects: 0 });
      expect(redirect.status(), "status of /receiving").toBe(307);
      expect(redirect.headers().location).toBe("/sign-in");

      // AC-0008: and the session is gone from the auth server.
      expect(await sessionRows(sessionId)).toBe(0);
    } finally {
      await context.close();
    }
  });

  test("AC-0032: an over-age session the proxy refreshes still gets the signed-out answer on Save", async ({
    browser,
    baseURL,
  }) => {
    await resetTestData();
    const context = await browser.newContext({ baseURL });
    try {
      const page = await context.newPage();
      await signInThroughForm(page, OPERATOR_EMAIL);
      const f = await openForm(page, "/receiving?product=RAW-TOM");
      await fillReceipt(f, {});
      await ageSession(context, 169);
      // Mark the stored access token expired, so the proxy refreshes it on the Save.
      const aged = (await context.cookies()).filter(isAuthCookie);
      const storedBefore = readSession(aged);
      await context.addCookies(withExpiredAccessToken(aged));

      const saveReply = page.waitForResponse(
        (response) => response.request().method() === "POST" && "next-action" in response.request().headers(),
      );
      await f.save.click();
      await expect(f.message).toHaveText(SIGNED_OUT);
      expect(await lotCount()).toBe(0);

      // The proxy did refresh: the session's refresh token was used. No cookie
      // came back on the action's answer.
      const used = await query<{ revoked: boolean }>(
        "select revoked from auth.refresh_tokens where token = $1",
        [storedBefore.refresh_token],
      );
      expect(used.map((row) => row.revoked), "the stored refresh token was spent").toEqual([true]);
      expect(await (await saveReply).headerValue("set-cookie")).toBeNull();
    } finally {
      await context.close();
    }
  });

  test("AC-0007: when the auth server fails the over-age sign-out, a GET still ends on /sign-in with the auth cookies cleared and one line logged", async ({
    browser,
    baseURL,
  }) => {
    await resetTestData();
    const api = await signOutFailingApi();
    const spare = await startSpare(ports(baseURL).spare, { SUPABASE_URL: api.url });
    const context = await browser.newContext({ baseURL: spare.url });
    try {
      const page = await context.newPage();
      await signInThroughForm(page, OPERATOR_EMAIL);
      // Close the page, so none of its menu prefetches carries the aged cookies:
      // the one sign-out and the one line must come from the GET below.
      await page.close();
      const sessionId = await ageSession(context, 169);
      const stored = readSession((await context.cookies()).filter(isAuthCookie));
      expect(api.signOuts(), "sign-outs before the GET").toBe(0);

      const reply = await context.request.get("/receiving", { maxRedirects: 0 });
      expect(reply.status(), "status of /receiving").toBe(307);
      expect(reply.headers().location).toBe("/sign-in");
      expect((await context.cookies()).filter(isAuthCookie), "auth cookies left in the browser").toEqual([]);

      // The sign-out reached the stand-in and failed, so the auth server still
      // holds the session, and the app says so in one line with no token in it.
      expect(api.signOuts(), "sign-outs the stand-in refused").toBe(1);
      expect(await sessionRows(sessionId)).toBe(1);
      const failedLines = () => spare.output().split("\n").filter((line) => line.startsWith("over-age sign-out failed:"));
      await expect.poll(failedLines).toEqual(["over-age sign-out failed: code=none status=503"]);
      expect(spare.output()).not.toContain(stored.access_token);
      expect(spare.output()).not.toContain(stored.refresh_token);
    } finally {
      await context.close();
      await spare.stop();
      await api.close();
    }
  });
});

// ---- Host refusals ----

// The lines starting "Misdirected request refused:" in a spare's output.
function refusedLines(spare: SpareApp): string[] {
  return spare
    .output()
    .split("\n")
    .filter((line) => line.startsWith(REFUSED_LINE));
}

// Sends one request, then a marker request with a made-up Host of its own, and
// returns the refusal lines written between them. The app writes a refusal line
// before it answers, and one output stream keeps its order, so once the marker's
// line is in the output every line the first request caused is there too.
let markers = 0;
async function linesAdded(spare: SpareApp, send: () => Promise<unknown>): Promise<string[]> {
  const before = refusedLines(spare).length;
  await send();
  markers += 1;
  const marker = `"settle-${markers}.example"`;
  await rawRequest(new URL(spare.url), "/sign-in", { headers: { host: marker.slice(1, -1) } });
  const isMarker = (line: string) => line.includes(marker);
  await expect.poll(() => refusedLines(spare).some(isMarker), { message: `the line for ${marker}` }).toBe(true);
  const added = refusedLines(spare).slice(before);
  return added.slice(0, added.findIndex(isMarker));
}

// A GET of /sign-in whose Host line holds exactly these bytes, written to a raw
// socket, so a byte such as 0x85 or a bare CR goes out as itself.
function rawHostGet(base: URL, hostBytes: Buffer): Promise<number> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: base.hostname, port: Number(base.port), timeout: 10_000 });
    const chunks: Buffer[] = [];
    socket.on("connect", () =>
      socket.write(
        Buffer.concat([
          Buffer.from("GET /sign-in HTTP/1.1\r\nHost: ", "latin1"),
          hostBytes,
          Buffer.from("\r\nConnection: close\r\n\r\n", "latin1"),
        ]),
      ),
    );
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.on("timeout", () => socket.destroy(new Error("no answer for the raw Host GET")));
    socket.on("error", reject);
    socket.on("close", () => resolve(Number(/^HTTP\/1\.[01] (\d{3})/.exec(Buffer.concat(chunks).toString("latin1"))?.[1] ?? 0)));
  });
}

test.describe("Host refusals", () => {
  test("AC-0011, AC-0012, AC-0013, AC-0035, AC-0036, AC-0016, AC-0017: with APP_HOST set, each refusal is one escaped line", async ({
    page,
    baseURL,
  }) => {
    // The sign-in request a real form sends, captured before the server sees it.
    const captured = await captureSignIn(page);
    const spare = await startSpare(ports(baseURL).spare, { APP_HOST: HOSTED });
    try {
      const base = new URL(spare.url);

      // AC-0011 and AC-0036: a GET whose X-Forwarded-Host names another site.
      let reply: { status: number; body: string } | undefined;
      const forwardedGet = await linesAdded(spare, async () => {
        reply = await rawRequest(base, "/sign-in", { headers: { host: HOSTED, "x-forwarded-host": "rebind.example" } });
      });
      expect(reply).toEqual({ status: 421, body: MISDIRECTED });
      expect(forwardedGet).toEqual([
        'Misdirected request refused: X-Forwarded-Host "rebind.example" does not match Host "<APP_HOST>".',
      ]);

      // AC-0011: the sign-in post with that header is refused and opens no session.
      // Its Origin names the forwarded site, and the framework's own check compares
      // Origin with X-Forwarded-Host, so only the proxy is left to refuse it.
      const body = captured.postDataBuffer();
      if (!body) throw new Error("the captured sign-in request has no body");
      const headers = captured.headers();
      for (const name of ["cookie", "content-length", "host", "connection", "transfer-encoding", "accept-encoding"]) {
        delete headers[name];
      }
      const signInPost = (origin: string, extra: Record<string, string>) =>
        rawHttp11(base, "/sign-in", {
          method: "POST",
          host: HOSTED,
          headers: { ...headers, origin, referer: `${origin}/sign-in`, ...extra },
          body,
        });

      // The control: the same post with the hosted name as Origin and no
      // X-Forwarded-Host opens a session, so a post that fails for another reason
      // turns this test red. Its redirect makes `next start` fetch the next page
      // from its own 127.0.0.1 address with the hosted name as X-Forwarded-Host, so
      // the only lines it may add refuse that fetch.
      const beforeControl = await operatorSessionCount();
      const controlLines = await linesAdded(spare, () => signInPost(`http://${HOSTED}`, {}));
      expect(await operatorSessionCount(), "operator sessions after the control post").toBe(beforeControl + 1);
      for (const line of controlLines) {
        expect(line, "a line the control post added").toBe(
          `Misdirected request refused: X-Forwarded-Host "<APP_HOST>" does not match Host "127.0.0.1:${base.port}".`,
        );
      }

      const sessions = await operatorSessionCount();
      let posted: { status: number; body: string } | undefined;
      const forwardedPost = await linesAdded(spare, async () => {
        const raw = await signInPost("http://rebind.example", { "x-forwarded-host": "rebind.example" });
        posted = { status: raw.status, body: raw.body };
      });
      expect(await operatorSessionCount(), "operator sessions after the refused post").toBe(sessions);
      expect(posted).toEqual({ status: 421, body: MISDIRECTED });
      expect(forwardedPost).toEqual([
        'Misdirected request refused: X-Forwarded-Host "rebind.example" does not match Host "<APP_HOST>".',
      ]);

      // AC-0012 and AC-0013: the same name in another case is served and logs nothing.
      const served = await linesAdded(spare, async () => {
        reply = await rawRequest(base, "/sign-in", { headers: { host: HOSTED, "x-forwarded-host": "MEAT-OPS.example" } });
      });
      expect(reply?.status).toBe(200);
      expect(reply?.body).toContain("Sign in");
      expect(served).toEqual([]);
      // A request with no X-Forwarded-Host logs nothing either.
      expect(await linesAdded(spare, () => rawRequest(base, "/sign-in", { headers: { host: "127.0.0.1" } }))).toEqual([]);

      // AC-0035: a refused Host, and no Host at all.
      const refusedHost = await linesAdded(spare, async () => {
        reply = await rawRequest(base, "/sign-in", { headers: { host: "MEAT-OPS.example:8443" } });
      });
      expect(reply?.status).toBe(421);
      expect(refusedHost).toEqual([
        'Misdirected request refused: Host "<APP_HOST>:8443" is not 127.0.0.1, localhost, or APP_HOST (APP_HOST set).',
      ]);
      const noHost = await linesAdded(spare, async () => {
        reply = await rawHttp10(base, "/sign-in");
      });
      expect(reply?.status).toBe(421);
      expect(noHost).toEqual([
        "Misdirected request refused: Host none is not 127.0.0.1, localhost, or APP_HOST (APP_HOST set).",
      ]);

      // AC-0016: a TAB byte and the byte 0x85 reach the app and are escaped.
      for (const [byte, quoted] of [
        [0x09, String.raw`"a\u0009b"`],
        [0x85, String.raw`"a\u0085b"`],
      ] as const) {
        let status = 0;
        const added = await linesAdded(spare, async () => {
          status = await rawHostGet(base, Buffer.from([0x61, byte, 0x62]));
        });
        expect(status, `status for byte ${byte}`).toBe(421);
        expect(added).toEqual([
          `Misdirected request refused: Host ${quoted} is not 127.0.0.1, localhost, or APP_HOST (APP_HOST set).`,
        ]);
      }

      // AC-0017: a bare CR, a bare LF, or a NUL in the Host gets Node's 400 and no line.
      for (const byte of [0x0d, 0x0a, 0x00]) {
        let status = 0;
        const added = await linesAdded(spare, async () => {
          status = await rawHostGet(base, Buffer.from([0x61, byte, 0x62]));
        });
        expect(status, `status for byte ${byte}`).toBe(400);
        expect(added, `lines for byte ${byte}`).toEqual([]);
      }
    } finally {
      await spare.stop();
    }
  });

  test("AC-0035: while APP_HOST is unset or empty, the line says unset", async ({ baseURL }) => {
    for (const setting of [undefined, ""]) {
      const spare = await startSpare(ports(baseURL).spare, setting === undefined ? {} : { APP_HOST: setting });
      try {
        let status = 0;
        const added = await linesAdded(spare, async () => {
          status = (await rawRequest(new URL(spare.url), "/sign-in", { headers: { host: "MEAT-OPS.example:8443" } })).status;
        });
        expect(status).toBe(421);
        expect(added, `APP_HOST ${String(setting)}`).toEqual([
          'Misdirected request refused: Host "MEAT-OPS.example:8443" is not 127.0.0.1, localhost, or APP_HOST (APP_HOST unset).',
        ]);
      } finally {
        await spare.stop();
      }
    }
  });
});

// ---- The image endpoint and the Vercel exemption ----

test.describe("the image endpoint and the Vercel exemption", () => {
  test("AC-0018: a signed-out GET of /_next/image answers 404", async ({ baseURL }) => {
    const reply = await rawRequest(new URL(baseURL ?? ""), "/_next/image?url=%2Ficon-192.png&w=64&q=75", {
      headers: { host: "127.0.0.1" },
    });
    expect(reply.status).toBe(404);
  });

  test("AC-0041: an app started with VERCEL 1 and a made-up AWS_SECRET_ACCESS_KEY serves /sign-in", async ({
    baseURL,
  }) => {
    const spare = await startSpare(ports(baseURL).spare, { VERCEL: "1", AWS_SECRET_ACCESS_KEY: "made-up-aws-value" });
    try {
      const reply = await rawRequest(new URL(spare.url), "/sign-in", { headers: { host: "127.0.0.1" } });
      expect(reply.status).toBe(200);
    } finally {
      await spare.stop();
    }
  });
});
