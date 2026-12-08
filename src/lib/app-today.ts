// The app's time zone is the one APP_TIME_ZONE names when it is set and not
// empty, and the app server process's local time zone otherwise. The app's
// today is today's date in it. A host can reserve TZ (Vercel does), so the
// hosted app names the business's zone in APP_TIME_ZONE instead. next.config.ts
// refuses a value that is not a zone name before build, start, or dev serves a
// request. Only a value that reaches a running `npm run dev` later, through an
// edited env file, can still make the formatter below throw, and each request
// that reads a date then fails until dev restarts and refuses the value.
// Each function takes the instant it reads and reads the variable on each call,
// so a test passes an exact instant and sets TZ and APP_TIME_ZONE itself.

function localDate(instant: Date): string {
  const year = String(instant.getFullYear()).padStart(4, "0");
  const month = String(instant.getMonth() + 1).padStart(2, "0");
  const day = String(instant.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function zoneDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const part = (type: "year" | "month" | "day") => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year").padStart(4, "0")}-${part("month")}-${part("day")}`;
}

function appDate(instant: Date): string {
  const zone = process.env.APP_TIME_ZONE;
  return zone ? zoneDate(instant, zone) : localDate(instant);
}

export function appToday(now: Date): string {
  return appDate(now);
}

// AC-0106: the date of a stored timestamp (an ISO text or a Date) in the app's
// time zone, as YYYY-MM-DD.
export function dateInAppZone(timestamp: string | Date): string {
  return appDate(new Date(timestamp));
}
