// Display formats for the receiving screen (receiving AC-0024) and the production
// screen (production AC-0045 and AC-0046). Numbers come in as the
// database returned them and strings go out. These round for display only:
// every cost, price, and quantity is computed in Postgres. Intl's default
// rounding mode, halfExpand, rounds half away from zero.

const weight = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

const costPerLb = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

const pricePerLb = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const percent = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

// A date-only value is read as UTC midnight and shown in UTC, so the device's
// time zone never moves the day.
const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatWeight(lbs: number): string {
  return `${weight.format(lbs)} lbs`;
}

export function formatCostPerLb(cost: number): string {
  return `${costPerLb.format(cost)}/lb`;
}

export function formatPricePerLb(price: number): string {
  return `${pricePerLb.format(price)}/lb`;
}

const hours = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

// Crew hours (labor-cost-per-batch AC-0020): 0 to 2 decimals, no unit.
export function formatHours(value: number): string {
  return hours.format(value);
}

const people = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

// A crew size (labor-cost-per-batch AC-0020): "1 person", "4 people".
export function formatCrewSize(size: number): string {
  return size === 1 ? "1 person" : `${people.format(size)} people`;
}

// A labor rate (labor-cost-per-batch AC-0021 and AC-0026): "$20.00/hr".
export function formatRatePerHour(rate: number): string {
  return `${pricePerLb.format(rate)}/hr`;
}

export function formatDate(isoDate: string): string {
  return date.format(new Date(`${isoDate}T00:00:00Z`));
}

export function formatMoney(total: number): string {
  return money.format(total);
}

// The stored fraction as percent text. The decimal point moves two places in the
// number's decimal text; nothing is multiplied by 100.
function movedPercent(fraction: number): number {
  const [whole = "0", part = ""] = fraction.toFixed(10).split(".");
  return Number(`${whole}${part.slice(0, 2)}.${part.slice(2)}`);
}

export function formatShrink(fraction: number): string {
  return `${percent.format(movedPercent(fraction))}%`;
}

// A margin shows the same way as a shrink (pricing AC-0140).
export function formatMargin(fraction: number): string {
  return formatShrink(fraction);
}

// A target margin field's starting value: the percent without "%" (pricing AC-0090).
export function percentText(fraction: number): string {
  return percent.format(movedPercent(fraction));
}

const priceField = new Intl.NumberFormat("en-US", {
  useGrouping: false,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// A list price field's starting value: 2 decimals, no "$" (pricing AC-0100).
export function priceFieldText(price: number): string {
  return priceField.format(price);
}

const oneDecimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

// A customer's payment terms on an invoice (sale-invoice AC-0022).
export function formatTerms(days: number): string {
  return days === 0 ? "Due on receipt" : `Net ${days}`;
}

// Days left (alerts AC-0107): 0 to 1 decimals, then "day" when the rounded
// value is exactly 1 and "days" otherwise.
export function formatDays(days: number): string {
  const text = oneDecimal.format(days);
  return `${text} ${text === "1" ? "day" : "days"}`;
}

// A cost change or drift (alerts AC-0108): the absolute value as a percent, 0
// to 2 decimals. The words "up", "down", "above", and "below" carry the sign.
export function formatChange(fraction: number): string {
  return `${percent.format(movedPercent(Math.abs(fraction)))}%`;
}
