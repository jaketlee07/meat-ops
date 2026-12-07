import { formatCostPerLb, formatDate, formatMoney, formatWeight } from "../../lib/format";
import type { Location, LocationStock, StockLot } from "../../lib/home";
import { MoveArea, MoveButton, type MoveTarget } from "../move/move-area";
import { StatusTag } from "../status-tag";

const HEADING_ID = "stock-by-lot-heading";
const NOTE = "Oldest first, the order batches and sales use stock. It matches the cooler only after a count.";
const NOTHING = "No lot holds stock.";
const NO_LOCATION = "No location yet";

// Where the section is a table (the `stock-table` variant: the section is the container named `stocklots`
// and at least 57rem wide at the current text size), each group's header line and its lines share one
// template: the "Used next" column, then the line's values. A raw group has a Vendor and a Received column;
// a finished group has a Produced column. Otherwise each line is a card of label and value rows.
const COLUMNS = {
  raw: "stock-table:grid-cols-[6.5rem_minmax(9rem,1.2fr)_minmax(6rem,2fr)_6.5rem_minmax(8.5rem,1fr)_6rem_minmax(8rem,1fr)]",
  finished: "stock-table:grid-cols-[6.5rem_minmax(9rem,1.2fr)_6.5rem_minmax(8.5rem,1fr)_6rem_minmax(8rem,1fr)]",
} as const;
const SPAN = { raw: "stock-table:col-span-6", finished: "stock-table:col-span-5" } as const;
const ROW = "stock-table:grid stock-table:items-center stock-table:gap-x-3 stock-table:px-3";

// A pair is a row in a card: the label, then the value, which drops under the label when the two do not
// share a line. In the table the pair is two grid cells' worth of nothing: the label stays in the page,
// hidden visually, and the value is the cell. Figures read right in both looks. A vendor name wraps. Every
// other value stays on one line, except that in the table a value that outgrows its cell, as under a reader's
// larger text spacing, wraps inside that cell rather than running over the next one.
const PAIR = "flex flex-wrap items-baseline justify-between gap-x-4 py-1.5 stock-table:contents";
const LABEL = "text-sm text-ink-secondary stock-table:sr-only";
const VALUE = "whitespace-nowrap text-base font-medium tabular-nums stock-table:min-w-0 stock-table:whitespace-normal stock-table:break-words stock-table:py-1.5 stock-table:text-sm stock-table:font-normal";
const WRAPPING_VALUE = "min-w-0 break-words text-right text-base font-medium stock-table:py-1.5 stock-table:text-left stock-table:text-sm stock-table:font-normal";

type Pair = readonly [label: string, value: string, figure: boolean];

function pairsOf(line: StockLot): Pair[] {
  const figures: Pair[] = [
    ["Lbs left", formatWeight(line.lbsLeft), true],
    ["Cost per lb", formatCostPerLb(line.costPerLb), true],
    ["Value", formatMoney(line.value), true],
  ];
  return line.kind === "raw"
    ? [["Lot", line.number, false], ["Vendor", line.vendor ?? "", false], ["Received", formatDate(line.stockDate), false], ...figures]
    : [["Batch", line.number, false], ["Produced", formatDate(line.stockDate), false], ...figures];
}

function targetOf(line: StockLot): MoveTarget {
  return { kind: line.kind, stockId: line.stockId, number: line.number, locationId: line.locationId, location: line.location };
}

// A product's lbs at each location, in the order of the location list, then its lbs with no location.
function totalsOf(productId: string, locations: Location[], locationStock: LocationStock[]): [string, string][] {
  const order = new Map(locations.map((location, index) => [location.id, index]));
  const rank = (row: LocationStock) => (row.locationId === null ? locations.length : (order.get(row.locationId) ?? locations.length));
  return locationStock
    .filter((row) => row.productId === productId)
    .sort((a, b) => rank(a) - rank(b))
    .map((row) => [row.location ?? NO_LOCATION, formatWeight(row.lbs)]);
}

function groupsOf(lines: StockLot[]): StockLot[][] {
  const groups: StockLot[][] = [];
  for (const line of lines) {
    const last = groups.at(-1);
    if (last && last[0]!.productId === line.productId) last.push(line);
    else groups.push([line]);
  }
  return groups;
}

// Every lot and finished good that holds stock, grouped by product in the order of "Stock on hand", each
// group in the order the engine draws it. The first line of a group is the one used next. Each figure is the
// database's, rounded only for display. Once a location exists, each line shows where it was last recorded
// and can move, each group lists its lbs by location, and the lines with no location are listed first.
export function StockByLot({
  lines,
  locations,
  locationStock,
}: {
  lines: StockLot[];
  locations: Location[];
  locationStock: LocationStock[];
}) {
  const placed = locations.length > 0;
  const body = (
    <>
      <p className="mb-4 text-sm text-ink-secondary">{NOTE}</p>
      {placed && <NeedsALocation lines={lines.filter((line) => line.locationId === null)} />}
      <div className="flex flex-col gap-6">
        {groupsOf(lines).map((group) => (
          <StockGroup
            key={group[0]!.productId}
            lines={group}
            totals={placed ? totalsOf(group[0]!.productId, locations, locationStock) : null}
          />
        ))}
      </div>
    </>
  );
  return (
    <section
      aria-labelledby={HEADING_ID}
      className="@container/stocklots rounded-card border border-card-border bg-surface p-3.5 desk:p-4"
    >
      {/* Takes focus when a closing Move dialog has no button of its lot left to return to. */}
      <h2 id={HEADING_ID} tabIndex={-1} className="mb-1 text-xl font-semibold">
        Stock by lot
      </h2>
      {lines.length === 0 ? (
        <p className="mt-2 text-base">{NOTHING}</p>
      ) : placed ? (
        <MoveArea locations={locations} headingId={HEADING_ID}>
          {body}
        </MoveArea>
      ) : (
        body
      )}
    </section>
  );
}

// The lines with no location, in the order they run in the product groups. Hidden once every line is placed.
function NeedsALocation({ lines }: { lines: StockLot[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="mb-6">
      <h3 id="needs-a-location" className="mb-2 text-base font-semibold">
        Needs a location
      </h3>
      <ul aria-labelledby="needs-a-location" className="flex flex-col">
        {lines.map((line) => (
          <li
            key={line.stockId}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-card-border py-2"
          >
            <span className="min-w-0 flex-[1_1_16rem] break-words text-base font-medium">{`${line.code} ${line.description}`}</span>
            <span className="whitespace-nowrap text-base">{`${line.kind === "raw" ? "Lot" : "Batch"} ${line.number}`}</span>
            <span className="whitespace-nowrap text-base tabular-nums">{formatWeight(line.lbsLeft)}</span>
            <span className="ml-auto">
              <MoveButton target={targetOf(line)} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StockGroup({ lines, totals }: { lines: StockLot[]; totals: [string, string][] | null }) {
  const first = lines[0]!;
  const kind = first.kind;
  const headingId = `stock-by-lot-${first.productId}`;
  return (
    <div>
      <h3 id={headingId} className="mb-2 break-words text-base font-semibold">
        {`${first.code} ${first.description}`}
      </h3>
      {/* Each lbs figure stays whole on its line; a long location name wraps. */}
      {totals && (
        <p className="mb-2 break-words text-sm">
          {totals.map(([name, lbs], index) => (
            <span key={name + index}>
              {index > 0 && ", "}
              {`${name}: `}
              <span className="whitespace-nowrap tabular-nums">{lbs}</span>
            </span>
          ))}
        </p>
      )}
      {/* Where the section is a table the header line names the columns; each line's own labels stay in the page. */}
      <div
        aria-hidden="true"
        className={`hidden items-end border-t border-card-border bg-page py-2 text-xs font-semibold text-ink-secondary stock-table:grid ${ROW} ${COLUMNS[kind]}`}
      >
        <span />
        {pairsOf(first).map(([label, , figure]) => (
          <span key={label} className={figure ? "text-right" : undefined}>
            {label}
          </span>
        ))}
      </div>
      {/* Cards tile in columns of at least 18rem, so a label stays near its value on a wide screen. */}
      <ul
        aria-labelledby={headingId}
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-3 stock-table:flex stock-table:flex-col stock-table:gap-0"
      >
        {lines.map((line, index) => (
          <li
            key={line.stockId}
            className={`flex flex-col gap-1 rounded-card border border-card-border px-3.5 py-2.5 stock-table:rounded-none stock-table:border-0 stock-table:border-t stock-table:py-0 ${ROW} ${COLUMNS[kind]}`}
          >
            {index === 0 ? (
              <div className="stock-table:col-start-1">
                <StatusTag tone="priced">Used next</StatusTag>
              </div>
            ) : (
              <div className="hidden stock-table:block" />
            )}
            <dl className={`stock-table:col-start-2 stock-table:grid stock-table:grid-cols-subgrid ${SPAN[kind]}`}>
              {pairsOf(line).map(([label, value, figure]) => (
                <div key={label} className={PAIR}>
                  <dt className={LABEL}>{label}</dt>
                  <dd className={label === "Vendor" ? WRAPPING_VALUE : `${VALUE} ${figure ? "text-right" : "text-left"}`}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            {/* In the table, a second row under the line's values: its location, then its Move button. */}
            {totals && (
              <div
                className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 stock-table:col-start-2 stock-table:pb-2 ${SPAN[kind]}`}
              >
                <dl className="min-w-0 grow stock-table:grow-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5 stock-table:justify-start stock-table:gap-x-2">
                    <dt className="text-sm text-ink-secondary">Location</dt>
                    <dd className={WRAPPING_VALUE}>{line.location ?? NO_LOCATION}</dd>
                  </div>
                </dl>
                <MoveButton target={targetOf(line)} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
