import { describe, expect, it } from "vitest";
import { signInAge } from "../src/lib/sign-in-age.js";

// A made-up sign-in second; the rule reads only the claims and the second passed in.
const SIGNED_IN = 1_765_000_000;
const claimsAt = (...timestamps: number[]) => ({
  sub: "made-up",
  amr: timestamps.map((timestamp) => ({ method: "password", timestamp })),
});

describe("app-online: the sign-in age rule", () => {
  it("AC-0005: a session ends 604,800 seconds after its sign-in and is live one second before", () => {
    expect(signInAge(claimsAt(SIGNED_IN), SIGNED_IN + 604_800)).toBe("ended");
    expect(signInAge(claimsAt(SIGNED_IN), SIGNED_IN + 604_799)).toBe("live");
    // The sign-in time is the smallest timestamp.
    expect(signInAge(claimsAt(SIGNED_IN + 100, SIGNED_IN), SIGNED_IN + 604_800)).toBe("ended");
    expect(signInAge(claimsAt(SIGNED_IN, SIGNED_IN + 100), SIGNED_IN + 604_799)).toBe("live");
  });

  it("AC-0006: claims whose amr cannot give a sign-in time count as ended", () => {
    const now = SIGNED_IN + 60;
    const rows: [string, object][] = [
      ["no amr", { sub: "made-up" }],
      ["an amr that is not an array", { amr: { method: "password", timestamp: SIGNED_IN } }],
      ["an amr that is a string", { amr: "password" }],
      ["an empty amr", { amr: [] }],
      ["an entry that is not an object", { amr: ["password"] }],
      ["a null entry", { amr: [null] }],
      ["an entry with no timestamp", { amr: [{ method: "password" }] }],
      ["a text timestamp", { amr: [{ method: "password", timestamp: String(SIGNED_IN) }] }],
      ["a NaN timestamp", { amr: [{ method: "password", timestamp: Number.NaN }] }],
      ["an infinite timestamp", { amr: [{ method: "password", timestamp: Number.NEGATIVE_INFINITY }] }],
      ["one good entry beside a bad one", { amr: [{ method: "password", timestamp: SIGNED_IN }, { method: "otp" }] }],
    ];
    for (const [label, claims] of rows) expect(signInAge(claims, now), label).toBe("ended");
    expect(signInAge(claimsAt(SIGNED_IN), now), "a well-formed amr").toBe("live");
  });
});
