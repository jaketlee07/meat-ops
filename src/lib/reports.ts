import { isCalendarDate } from "./batch-input";
import { required } from "./sales";
import type { TypedClient } from "./supabase.js";
import { readAllPages } from "./trace";

// The Reports page's period and its read. The period comes from the address and
// the app's today, so the page and its tests share one rule. The read returns
// raw_cost_report's rows as the database computed them, as lines whose figures
// are all present or absent together; nothing here adds, averages, or compares
// a figure.

export interface Period {
  from: string;
  to: string;
}

export interface ReportPeriod {
  // The period, or null when the address's dates are refused.
  period: Period | null;
  // What the From and To fields hold: each address date that is a date, empty
  // for one that is not, and the default for one the address leaves out.
  fields: Period;
}

type AddressValue = string | string[] | undefined;

// A real calendar date written YYYY-MM-DD, with the year bound parseListSearch
// applies (100 to 9999). Anything else, an empty value or a repeated name
// included, is not one.
function addressDate(value: AddressValue): string | null {
  if (typeof value !== "string" || !isCalendarDate(value)) return null;
  const year = Number(value.slice(0, 4));
  return year >= 100 && year <= 9999 ? value : null;
}

export function reportPeriod(address: { from?: AddressValue; to?: AddressValue }, today: string): ReportPeriod {
  const field = (value: AddressValue, fallback: string): string | null =>
    value === undefined ? fallback : addressDate(value);
  const from = field(address.from, `${today.slice(0, 8)}01`);
  const to = field(address.to, today);
  const fields = { from: from ?? "", to: to ?? "" };
  // YYYY-MM-DD text with a four-digit year sorts as the dates do.
  return { period: from !== null && to !== null && from <= to ? { from, to } : null, fields };
}

// One raw_cost_report row as the database sends it. The generated types mark no
// column of a function's result nullable, but a product with no period receipt
// has null for its average, both costs, both vendors, and both dates.
type ReportRow = {
  product_id: string;
  code: string;
  description: string;
  receipts: number;
  lbs_received: number;
  average_paid: number | null;
  lowest_paid: number | null;
  lowest_vendor: string | null;
  lowest_received: string | null;
  highest_paid: number | null;
  highest_vendor: string | null;
  highest_received: string | null;
};

// A cost paid, with the vendor and received date of the latest period receipt
// at that cost.
export interface PaidAt {
  cost: number;
  vendor: string;
  received: string;
}

// A product's figures for a period in which it has at least one receipt.
export interface RawCostFigures {
  receipts: number;
  lbsReceived: number;
  averagePaid: number;
  lowest: PaidAt;
  highest: PaidAt;
}

// One line of the report: a raw product, and its figures, or null when it has
// no period receipt.
export interface RawCostLine {
  productId: string;
  code: string;
  description: string;
  figures: RawCostFigures | null;
}

const READ = "getRawCostReport";

function paidAt(cost: number | null, vendor: string | null, received: string | null): PaidAt {
  return { cost: required(cost, READ), vendor: required(vendor, READ), received: required(received, READ) };
}

// A product with a period receipt always has every figure, vendor, and date, so
// a null among them is a broken read, not an empty one.
function reportLine(row: ReportRow): RawCostLine {
  return {
    productId: row.product_id,
    code: row.code,
    description: row.description,
    figures:
      row.receipts === 0
        ? null
        : {
            receipts: row.receipts,
            lbsReceived: row.lbs_received,
            averagePaid: required(row.average_paid, READ),
            lowest: paidAt(row.lowest_paid, row.lowest_vendor, row.lowest_received),
            highest: paidAt(row.highest_paid, row.highest_vendor, row.highest_received),
          },
  };
}

// Every line of the report, page by page, so a report longer than one database
// read is never cut short. Codes are unique, so the order is total.
export async function getRawCostReport(client: TypedClient, period: Period): Promise<RawCostLine[]> {
  let rows: ReportRow[];
  try {
    rows = await readAllPages<ReportRow>(
      async (from, to) => {
        const { data, error, count } = await client
          .rpc("raw_cost_report", { p_from: period.from, p_to: period.to }, { count: "exact" })
          .order("code")
          .range(from, to);
        if (error) throw new Error(error.message);
        if (count === null) throw new Error("the database sent no count");
        return { rows: data, count };
      },
      (row) => row.product_id,
      "report rows",
    );
  } catch (error) {
    throw new Error(`${READ} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return rows.map(reportLine);
}
