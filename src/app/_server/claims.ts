import "server-only";
import type { JwtPayload } from "@supabase/supabase-js";
import type { AuthFailure } from "../../lib/failures";
import { currentSecond, signInAge } from "../../lib/sign-in-age";
import type { TypedClient } from "../../lib/supabase";

// The one read of who is calling, for every page, the photo route, and every
// server action (through checkCaller). It reads the session's claims and gives
// them only while the session is younger than the sign-in age limit
// (src/lib/sign-in-age.ts). An over-age session gives no claims and no error, so
// a page sends the browser to /sign-in and an action answers its signed-out
// text, on every request method. The proxy applies the same rule to its own read.
export async function readLiveClaims(
  supabase: TypedClient,
): Promise<{ claims: JwtPayload | null; error: AuthFailure | null }> {
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims ?? null;
  if (claims && signInAge(claims, currentSecond()) === "ended") return { claims: null, error: null };
  return { claims, error };
}
