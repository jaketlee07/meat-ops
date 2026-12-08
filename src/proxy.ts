import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { clearAuthCookies, SESSION_COOKIE_OPTIONS, supabaseEnv, TIMED_FETCH } from "./app/_server/session";
import type { Database } from "./lib/database.types";
import { authFailureLogLine, type AuthFailure } from "./lib/failures";
import { currentSecond, signInAge } from "./lib/sign-in-age";
import { forwardedHostRefusalLine, hostRefusalLine, isAllowedHost } from "./allowed-host";
import { privilegedVariableNames } from "./privileged-env";

function refuse(status: number, body: string): NextResponse {
  return new NextResponse(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

// Refuses a request whose Host is neither local nor APP_HOST, or whose
// X-Forwarded-Host differs from its Host, then refreshes the session, ends an
// over-age one, and sends a signed-out GET to /sign-in. The session work is an
// optimistic check only and authorizes nothing: every page and every server
// action creates its own client and settles the caller again. The file exports
// no matcher, so Next runs it on every request, including static files and images.
export async function proxy(request: NextRequest): Promise<NextResponse> {
  // The raw header, so a request with no Host is refused too. APP_HOST is read
  // here, per request, so a host can set it when the app starts. Each refusal
  // writes one line, which a host keeps in its runtime logs.
  const host = request.headers.get("host");
  const appHost = process.env.APP_HOST;
  if (host === null || !isAllowedHost(host, appHost)) {
    console.error(hostRefusalLine(host, appHost));
    return refuse(421, "Misdirected request.");
  }

  // Next.js fills a missing X-Forwarded-Host from Host, and Vercel sets it equal
  // to Host, so a different one names a site the request was not sent to.
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost !== null && forwardedHost.toLowerCase() !== host.toLowerCase()) {
    console.error(forwardedHostRefusalLine(forwardedHost, host, appHost));
    return refuse(421, "Misdirected request.");
  }

  // A privileged variable can reach a running `next dev` when an env file
  // changes, after the boot check in next.config.ts has passed. Names only.
  // Vercel sets VERCEL to "1", and there the rule skips its one exempt name.
  const leaked = privilegedVariableNames(process.env.VERCEL === "1");
  if (leaked.length > 0) {
    console.error(`Server misconfigured: privileged variable(s) in the app environment: ${leaked.join(", ")}`);
    return refuse(500, "Server misconfigured.");
  }

  // Build output, the favicon, the install file, and the icons need no session work.
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/_next/static/") ||
    pathname === "/_next/image" ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/icon-192.png" ||
    pathname === "/icon-512.png" ||
    pathname === "/apple-touch-icon.png"
  ) {
    return NextResponse.next();
  }

  const isRead = request.method === "GET" || request.method === "HEAD";

  // The refreshed cookies go to the request, so this render's pages see them,
  // and to the response, so the browser keeps them.
  let response = NextResponse.next({ request });
  let cacheHeaders: Record<string, string> = {};
  const { url, anonKey } = supabaseEnv();
  const supabase = createServerClient<Database>(url, anonKey, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    global: { fetch: TIMED_FETCH },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        // Next.js renders the page again inside a server action's response when
        // the proxy sets a cookie. A cleared session would then send that render
        // to /sign-in and throw away the form the action is about to answer, so
        // the action must see the stale session and answer "signed out" itself.
        // A refresh still goes through, so the browser keeps the rotated tokens.
        if (!isRead && cookiesToSet.every(({ value }) => value === "")) return;
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        cacheHeaders = { ...cacheHeaders, ...headers };
        for (const [key, value] of Object.entries(cacheHeaders)) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const overAge = !!claims && signInAge(claims, currentSecond()) === "ended";

  if (overAge && !isRead) {
    // The page or action reads the same claims from the request and treats the
    // caller as signed out. No cookie goes on this response, not even a
    // refreshed one, so Next.js renders no page inside an action's answer and
    // the action keeps its form.
    return NextResponse.next({ request });
  }

  if (overAge) {
    // End this session on the auth server and clear its cookies. After a failed
    // logout call the auth client removes the session itself, and setAll puts the
    // cleared cookies on this response. A client that keeps them, as when its own
    // session lookup fails first or the call throws, has them removed here, by the
    // helper signOut in src/app/sign-in/actions.ts uses. One line records each
    // failure: after an error answer the auth server still holds the session, and
    // after no answer it may or may not.
    let failure: AuthFailure | null;
    try {
      ({ error: failure } = await supabase.auth.signOut({ scope: "local" }));
    } catch {
      // A call that threw got no answer from the auth server.
      failure = {};
    }
    if (failure) {
      console.error(authFailureLogLine(failure, "over-age sign-out"));
      clearAuthCookies(request.cookies.getAll(), (name, value, options) => response.cookies.set(name, value, options));
    }
  }

  const signedOut = !claims || overAge;
  if (signedOut && isRead && (overAge || request.nextUrl.pathname !== "/sign-in")) {
    const redirect = NextResponse.redirect(new URL("/sign-in", request.url));
    // Keep any cookie the client just cleared, and the headers that say not to cache it.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    for (const [key, value] of Object.entries(cacheHeaders)) redirect.headers.set(key, value);
    return redirect;
  }

  return response;
}
