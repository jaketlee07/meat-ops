// The optional Location field on Receiving, Production, and the invoice review
// (docs/specs/lot-location-at-entry). Pure: the forms and the save actions both
// import it.
import type { Location } from "./home";

// The field's name in each form's posted data.
export const LOCATION_FIELD = "location";

// The posted location value, or null when the field was left on "No location
// yet" or not sent. A non-text entry reads as blank, because a caller can send
// anything.
export function readLocation(formData: FormData): string | null {
  const value = formData.get(LOCATION_FIELD);
  return typeof value === "string" && value !== "" ? value : null;
}

// The location a posted value names, or "unknown" when the list holds no
// location with that id, whether the value is an id or not.
export function findLocation(value: string, locations: readonly Location[]): Location | "unknown" {
  return locations.find((location) => location.id === value) ?? "unknown";
}
