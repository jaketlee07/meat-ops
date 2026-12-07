import type { Location } from "../lib/home";
import { LOCATION_FIELD } from "../lib/location-input";
import { IconBox, LABEL, SELECT_BOX } from "./form-parts";

// What a blank Location reads, on the select and on Production's check step.
export const NO_LOCATION_YET = "No location yet";

// The optional Location select on Receiving, Production, and the invoice review
// (docs/specs/lot-location-at-entry). A form shows it only while at least one
// location is loaded. "No location yet" comes first and is chosen when the page
// loads; the locations follow in the list's order, by name ignoring letter case.
// `spacing` is the margin above the box, as each form's other dropdowns have it.
export function LocationField({
  id,
  value,
  onChange,
  locations,
  spacing,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  locations: readonly Location[];
  spacing?: string;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={LABEL}>
        Location (optional)
      </label>
      <IconBox icon="chevron" spacing={spacing}>
        <select
          id={id}
          name={LOCATION_FIELD}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={SELECT_BOX}
        >
          <option value="">{NO_LOCATION_YET}</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </select>
      </IconBox>
    </div>
  );
}
