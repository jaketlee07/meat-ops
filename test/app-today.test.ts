import { afterEach, describe, expect, it } from "vitest";
import { appToday, dateInAppZone } from "../src/lib/app-today.js";

// Each test sets the process's zone and APP_TIME_ZONE itself, so both go back
// to what the run started with.
const original = { TZ: process.env.TZ, APP_TIME_ZONE: process.env.APP_TIME_ZONE };
afterEach(() => {
  for (const [name, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

// The app's today at the instant, and the app-zone date of the same instant
// stored as an ISO text.
function datesAt(iso: string): [string, string] {
  return [appToday(new Date(iso)), dateInAppZone(iso)];
}

describe("app-online: the app's date follows APP_TIME_ZONE", () => {
  it("AC-0002: with TZ UTC and APP_TIME_ZONE Pacific/Auckland, each date is the instant's date in Auckland", () => {
    process.env.TZ = "UTC";
    process.env.APP_TIME_ZONE = "Pacific/Auckland";
    // UTC+12 after daylight saving ends on 2026-04-05, and UTC+13 in December.
    const rows: [string, string][] = [
      ["2026-04-05T11:59:59Z", "2026-04-05"],
      ["2026-04-05T12:00:01Z", "2026-04-06"],
      ["2026-12-07T10:59:59Z", "2026-12-07"],
      ["2026-12-07T11:00:01Z", "2026-12-08"],
    ];
    for (const [instant, date] of rows) expect(datesAt(instant), instant).toEqual([date, date]);
  });

  it("AC-0003: with APP_TIME_ZONE unset or empty, each date is the process's own zone's date", () => {
    process.env.TZ = "America/Los_Angeles";
    for (const setting of [undefined, ""]) {
      if (setting === undefined) delete process.env.APP_TIME_ZONE;
      else process.env.APP_TIME_ZONE = setting;
      expect(datesAt("2026-12-08T05:00:00Z"), `APP_TIME_ZONE ${String(setting)}`).toEqual(["2026-12-07", "2026-12-07"]);
    }
  });
});
