import { formatCostPerLb, formatCrewSize, formatHours, formatRatePerHour } from "../../lib/format";
import type { BatchCrew } from "../../lib/production";

// The Crew and Crew labor texts (labor-cost-per-batch AC-0020 and AC-0021). The
// check step, the "Batch saved" panel, and Recent batches all take their text
// from here, so the three cannot disagree. The texts are picked from the stored
// columns alone: no crew size is no crew, a crew with no crew labor was saved
// with no rate, and otherwise the batch was costed with crew labor.

export const CREW_NOT_ENTERED = "Not entered";
export const FEES_NO_RATE = "Per-lb fees used, no labor rate when saved";
export const FEES_NO_CREW = "Per-lb fees used, no crew entered";

export function crewText(size: number | null, hours: number | null): string {
  if (size === null || hours === null) return CREW_NOT_ENTERED;
  const hoursText = formatHours(hours);
  return `${formatCrewSize(size)} for ${hoursText} ${hoursText === "1" ? "hour" : "hours"}`;
}

export function crewLaborText(crew: BatchCrew): string {
  if (crew.crewSize === null) return FEES_NO_CREW;
  if (crew.laborPerFinishedLb === null || crew.laborRatePerHour === null) return FEES_NO_RATE;
  return `${formatCostPerLb(crew.laborPerFinishedLb)} at ${formatRatePerHour(crew.laborRatePerHour)}`;
}
