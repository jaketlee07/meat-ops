// The app's own limit on a session's age. The hosted auth server sets no
// session limit (the accepted risk in docs/architecture/overview.md, "The hosted
// project"), so the app treats a session as signed out once 168 hours have
// passed since its sign-in, on this Mac and hosted alike.
//
// The sign-in time is the smallest `timestamp` in the access token's `amr`
// claim, in Unix seconds. The auth server writes it at sign-in and a refresh
// keeps it unchanged. Claims whose `amr` cannot give that time count as ended,
// so a malformed token never extends a session. Pure: the caller passes the
// claims and the current Unix second.

export const SIGN_IN_MAX_AGE_SECONDS = 604_800;

export type SignInAge = "live" | "ended";

function signInSecond(claims: object): number | null {
  const amr: unknown = (claims as { amr?: unknown }).amr;
  if (!Array.isArray(amr) || amr.length === 0) return null;
  let earliest = Infinity;
  for (const entry of amr) {
    if (typeof entry !== "object" || entry === null) return null;
    const timestamp: unknown = (entry as { timestamp?: unknown }).timestamp;
    if (typeof timestamp !== "number" || !Number.isFinite(timestamp)) return null;
    earliest = Math.min(earliest, timestamp);
  }
  return earliest;
}

export function signInAge(claims: object, nowSecond: number): SignInAge {
  const signedIn = signInSecond(claims);
  return signedIn !== null && nowSecond - signedIn < SIGN_IN_MAX_AGE_SECONDS ? "live" : "ended";
}

// The current Unix second, read once by each caller and passed to signInAge.
export function currentSecond(): number {
  return Math.floor(Date.now() / 1000);
}
