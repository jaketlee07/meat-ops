import { describe, expect, it } from "vitest";
import { isAllowedHost, quoteHeaderValue } from "../src/allowed-host.js";

const APP = "meat-ops.example";
const LOCAL = ["127.0.0.1", "localhost", "127.0.0.1:3000", "LOCALHOST:3100"];

describe("The Host the app answers", () => {
  // STUB: AC-0002
  it("AC-0002: serves the APP_HOST name, ignoring letter case on both sides", () => {
    for (const host of [APP, "MEAT-OPS.Example"]) expect(isAllowedHost(host, APP), host).toBe(true);
    expect(isAllowedHost(APP, "Meat-Ops.Example"), "a mixed-case APP_HOST").toBe(true);
  });

  // STUB: AC-0004
  it("AC-0004: refuses look-alikes of the APP_HOST name and other names", () => {
    const refused = [`${APP}:443`, `x${APP}`, `sub.${APP}`, `${APP}.rebind.example`, "meat-opsxexample", "rebind.example:3100", "", null];
    for (const host of refused) expect(isAllowedHost(host, APP), String(host)).toBe(false);
  });

  // STUB: AC-0005
  it("AC-0005: with APP_HOST unset or empty, refuses the hosted name, other names, and an empty Host", () => {
    for (const appHost of [undefined, ""]) {
      for (const host of [APP, "rebind.example:3100", "", null]) {
        expect(isAllowedHost(host, appHost), `${String(host)} with ${String(appHost)}`).toBe(false);
      }
    }
  });

  // STUB: AC-0012
  it("AC-0012: serves 127.0.0.1 and localhost in every APP_HOST setting", () => {
    for (const appHost of [undefined, "", APP]) {
      for (const host of LOCAL) expect(isAllowedHost(host, appHost), `${host} with ${String(appHost)}`).toBe(true);
    }
  });
});

describe("app-online: the quoted form of a refused header value", () => {
  it("AC-0014: a one-character value is quoted, with every character outside printable ASCII escaped", () => {
    const hex = (code: number) => `\\u${code.toString(16).padStart(4, "0")}`;
    const codes = [...Array.from({ length: 0xa0 }, (_, code) => code), 0x2028, 0x2029];
    for (const code of codes) {
      const char = String.fromCharCode(code);
      let inner: string;
      if (char === '"') inner = '\\"';
      else if (char === "\\") inner = "\\\\";
      else if (code < 0x20 || code > 0x7e) inner = hex(code);
      else inner = char;
      expect(quoteHeaderValue(char, undefined), `U+${code.toString(16)}`).toBe(`"${inner}"`);
    }
    // The edges of each range, and a few more, written out in full.
    const rows: [string, string][] = [
      ["\u0000", String.raw`"\u0000"`],
      ["\t", String.raw`"\u0009"`],
      ["\u007f", String.raw`"\u007f"`],
      ["\u0085", String.raw`"\u0085"`],
      ["\u2028", String.raw`"\u2028"`],
      ["\u2029", String.raw`"\u2029"`],
      ["\u001f", String.raw`"\u001f"`],
      [" ", `" "`],
      ["\u009f", String.raw`"\u009f"`],
      ['"', String.raw`"\""`],
      ["\\", String.raw`"\\"`],
      ["~", `"~"`],
    ];
    for (const [value, quoted] of rows) expect(quoteHeaderValue(value, "meat-ops.example")).toBe(quoted);
  });

  it("AC-0015: 300 TAB characters keep the first 255, each escaped", () => {
    expect(quoteHeaderValue("\t".repeat(300), undefined)).toBe(`"${"\\u0009".repeat(255)}"`);
  });

  it("AC-0034: each run of the APP_HOST value becomes <APP_HOST>, and none does while APP_HOST is unset or empty", () => {
    const app = "meat-ops.example";
    expect(quoteHeaderValue("MEAT-OPS.example:8443", app)).toBe('"<APP_HOST>:8443"');
    expect(quoteHeaderValue("meat-ops.example.rebind.example", app)).toBe('"<APP_HOST>.rebind.example"');
    expect(quoteHeaderValue("meat-ops.example.MEAT-OPS.example", app)).toBe('"<APP_HOST>.<APP_HOST>"');
    expect(quoteHeaderValue(`${"x".repeat(240)}meat-ops.example`, app)).toBe(`"${"x".repeat(240)}<APP_HOST>"`);
    for (const appHost of [undefined, ""]) {
      expect(quoteHeaderValue("MEAT-OPS.example:8443", appHost), String(appHost)).toBe('"MEAT-OPS.example:8443"');
    }
  });
});
