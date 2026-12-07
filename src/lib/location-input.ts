// The optional Location field on Receiving, Production, and the invoice review
// (docs/specs/lot-location-at-entry). Pure: the forms and the save actions both
// import it.
import type { Location } from "./home";

// The field's name in each form's posted data.
export const LOCATION_FIELD = "location";

// Stands for a posted location part that is not text (a file). It is no
// location's id, so the save refuses it as it refuses any other unknown value.
const NOT_TEXT = "(not text)";

// The posted location value, or null when the field was left on "No location
// yet" or not sent. A caller can send anything: a post that is not form data
// reads as null, so the save settles the caller first and refuses it as it did
// before this field, and a part that is not text is a value that names no location.
export function readLocation(formData: FormData): string | null {
  if (!(formData instanceof FormData)) return null;
  const value = formData.get(LOCATION_FIELD);
  if (value === null || value === "") return null;
  return typeof value === "string" ? value : NOT_TEXT;
}

// The location a posted value names, checked by each save before it writes:
// null for a blank value, which reads no list, or "unknown" when the list holds
// no location with that id, whether the value is an id or not. A list read that
// fails throws, for the save to report as a failure before the write.
export async function postedLocation(
  value: string | null,
  list: () => Promise<readonly Location[]>,
): Promise<Location | null | "unknown"> {
  if (value === null) return null;
  return (await list()).find((location) => location.id === value) ?? "unknown";
}
