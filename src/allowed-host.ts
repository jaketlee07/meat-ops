// The Host values the app answers: 127.0.0.1 or localhost on any port, and the
// one name in APP_HOST. A page on another name that resolves to this machine
// (DNS rebinding) sends its own name, so it is refused before anything runs.
const LOCAL_HOST = /^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/i;

// `host` is the raw Host header, null when absent. `appHost` is compared whole,
// ignoring letter case; unset or empty means no hosted name, so an empty Host
// never matches. Exact equality, not a pattern, so no escaping is needed and a
// look-alike cannot match.
export function isAllowedHost(host: string | null, appHost: string | undefined): boolean {
  if (host === null) return false;
  if (LOCAL_HOST.test(host)) return true;
  return appHost !== undefined && appHost !== "" && host.toLowerCase() === appHost.toLowerCase();
}

// The quoted form of a header value for a refusal log line. First each run of
// the APP_HOST value, ignoring letter case, becomes the ten characters
// <APP_HOST>, left to right, so the hosted name never reaches a log; nothing is
// replaced while APP_HOST is unset or empty. Then the first 255 characters are
// kept (Node decodes a header one character per byte). Then the result is
// wrapped in double quotes, with `"` and `\` escaped and every character outside
// printable ASCII written as \u and four lowercase hex digits, so a line can
// hold no control character and no line break.
export function quoteHeaderValue(value: string, appHost: string | undefined): string {
  let named = value;
  if (appHost) {
    const needle = appHost.toLowerCase();
    named = "";
    let i = 0;
    while (i < value.length) {
      if (value.slice(i, i + appHost.length).toLowerCase() === needle) {
        named += "<APP_HOST>";
        i += appHost.length;
      } else {
        named += value[i];
        i += 1;
      }
    }
  }
  let quoted = '"';
  for (const char of named.slice(0, 255).split("")) {
    const code = char.charCodeAt(0);
    if (char === '"' || char === "\\") quoted += `\\${char}`;
    else if (code >= 0x20 && code <= 0x7e) quoted += char;
    else quoted += `\\u${code.toString(16).padStart(4, "0")}`;
  }
  return `${quoted}"`;
}

// The one log line for a request whose Host the allowlist refuses.
export function hostRefusalLine(host: string | null, appHost: string | undefined): string {
  const quoted = host === null ? "none" : quoteHeaderValue(host, appHost);
  const setting = appHost ? "set" : "unset";
  return `Misdirected request refused: Host ${quoted} is not 127.0.0.1, localhost, or APP_HOST (APP_HOST ${setting}).`;
}

// The one log line for a request whose X-Forwarded-Host differs from its Host.
export function forwardedHostRefusalLine(forwardedHost: string, host: string, appHost: string | undefined): string {
  return `Misdirected request refused: X-Forwarded-Host ${quoteHeaderValue(forwardedHost, appHost)} does not match Host ${quoteHeaderValue(host, appHost)}.`;
}
