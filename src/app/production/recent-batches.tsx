import { formatCostPerLb, formatDate, formatWeight } from "../../lib/format";
import { isSearchSet, type ListSearch } from "../../lib/list-search";
import type { RecentBatches as Batches } from "../../lib/production";
import { Facts } from "../facts";
import { ListEnd, SearchForm } from "../list-search";
import { REASON_LINE, StatusTag } from "../status-tag";
import { reverseBatch } from "./actions";
import { crewLaborText, crewText } from "./crew-text";
import { ReverseControl, type Preview } from "./reverse-control";

const HEADING_ID = "recent-batches-heading";
const LIST_ID = "recent-batches-list";
// The search form and the lines under the list line up with the list's own text where the section is a table.
const INSET = "batch-table:px-4 batch-table:pb-3";
// While the lines under the list show nothing, this cancels the section's gap above them.
const COLLAPSED = "-mt-2 batch-table:mt-0";

// Where the section is a table (the `batch-table` variant: the section is the container named
// `batches` and at least 38rem wide at the current text size) it reads as one template for the header
// line and every batch: five figure columns and an actions column. Otherwise each batch is a card.
// The batch number and date columns are fixed; the three weight and cost columns share what is left and
// are sized for a six-digit weight with three decimals, so a unit may drop under its number. A batch
// number breaks only at its hyphens.
const TABLE_COLUMNS =
  "batch-table:grid-cols-[6rem_5.5rem_repeat(3,minmax(0,1fr))_5.75rem] batch-table:gap-x-1.5 batch-table:px-4";
// The figures list sits on the first five columns, the same "cells" way Receiving's does, but through
// the row's own classes: each pair becomes a cell, its label stays in the page and is hidden visually,
// the first two values read left and the three figures read right, and a value may shrink to its column.
const FIGURE_CELLS = [
  "batch-table:[&>dl]:grid batch-table:[&>dl]:col-span-5 batch-table:[&>dl]:grid-cols-subgrid batch-table:[&>dl]:border-y-0",
  "batch-table:[&>dl>div]:contents batch-table:[&>dl>div>dt]:sr-only",
  "batch-table:[&>dl>div>dd]:min-w-0 batch-table:[&>dl>div>dd]:max-w-none batch-table:[&>dl>div>dd]:shrink batch-table:[&>dl>div>dd]:text-sm batch-table:[&>dl>div>dd]:font-normal",
  "batch-table:[&>dl>div:nth-child(-n+2)>dd]:text-left batch-table:[&>dl>div:first-child>dd]:break-normal",
].join(" ");
const COLUMN_NAMES = ["Batch number", "Production date", "Raw lbs in", "Finished lbs out", "Cost per finished lb"];
// The crew line: a wrapper around its own list, so the batch's `:scope > dl` stays its five figures. As a card,
// its two pairs carry on the figures' ruled list, and a value that does not fit beside its label drops under it,
// left-aligned and as wide as the row, so a long crew labor ($648,688.3247/lb at $999.99/hr) wraps only between
// words. Where the section is a table it is a line of its own across the batch, below the figures, with its labels
// shown, since the header names no column for it.
const CREW_LINE = [
  "-mt-2.5 [&>dl]:border-t-0",
  "[&>dl>div]:flex-wrap [&>dl>div]:gap-y-0.5 [&>dl>div>dt]:grow [&>dl>div>dt]:basis-auto [&>dl>div>dd]:max-w-full [&>dl>div>dd]:text-left",
  "batch-table:col-span-full batch-table:mt-0 batch-table:pb-1.5",
  "batch-table:[&>dl]:flex batch-table:[&>dl]:flex-wrap batch-table:[&>dl]:gap-x-6 batch-table:[&>dl]:border-y-0",
  "batch-table:[&>dl>div]:min-w-0 batch-table:[&>dl>div]:justify-start batch-table:[&>dl>div]:gap-2 batch-table:[&>dl>div]:border-0 batch-table:[&>dl>div]:py-0 batch-table:[&>dl>div]:text-sm",
  "batch-table:[&>dl>div>dt]:flex-none batch-table:[&>dl>div>dt]:grow-0 batch-table:[&>dl>div>dd]:min-w-0 batch-table:[&>dl>div>dd]:max-w-none batch-table:[&>dl>div>dd]:shrink batch-table:[&>dl>div>dd]:text-left batch-table:[&>dl>div>dd]:font-normal",
].join(" ");
// The reversed line, the Reverse button, and the messages sit in the last column, on the batch's first line.
const ACTIONS = "batch-table:col-start-6 batch-table:row-start-1 batch-table:justify-end";
// While a refusal or the "Batch reversed" panel has text, the actions area takes a row of its own across
// the batch, below the figures; its place in the page does not change.
const MESSAGE_ROW =
  "batch-table:status-has-message:col-span-full batch-table:status-has-message:col-start-1 batch-table:status-has-message:row-start-auto batch-table:status-has-message:justify-start batch-table:status-has-message:pb-2";

// "/lb" is one piece that may start a new line, so a figure too wide for its cell runs onto a second line
// instead of splitting after the "/" or past the cell. The text is the same; a text that does not end in
// "/lb" is returned as it is.
function perLb(text: string) {
  if (!text.endsWith("/lb")) return text;
  return (
    <>
      {text.slice(0, -"/lb".length)}
      <span className="inline-block">/lb</span>
    </>
  );
}

// The product's batches that match the search, last entered first: the first `search.rows`, 10 with no
// search. A save or a reversal renders the page again at its current address, search included, so a saved
// batch is listed first when no search is set or when it matches the search, and a reversed one shows its
// reason. Each batch is a card of labeled facts, so the list fits 320 px; where the section is a table it is
// a row of it.
// Every batch keeps its Reverse control in place, so a re-render of the list keeps the
// state of each; the control shows the button only while the batch is not reversed.
// `previews` holds what each batch that is not reversed would do, as the page read it.
export function RecentBatches({
  batches,
  total,
  productId,
  productCode,
  previews,
  search,
}: Batches & { productId: string; productCode: string; previews: Record<string, Preview>; search: ListSearch }) {
  const searching = isSearchSet(search);
  return (
    <section aria-labelledby={HEADING_ID} className="@container/batches desk:[grid-area:recent]">
      {/* The container cannot style itself, so this div carries the table's card edge. */}
      <div className="space-y-2 batch-table:space-y-0 batch-table:overflow-hidden batch-table:rounded-card batch-table:border batch-table:border-card-border batch-table:bg-surface">
        <h2 id={HEADING_ID} className="text-lg font-bold batch-table:px-4 batch-table:py-3">
          Recent batches
        </h2>
        <SearchForm
          name="Search batches"
          slug="batches"
          dateLabel="Produced on"
          path="/production"
          product={productCode}
          text={search.text}
          date={search.date}
          inset={INSET}
        />
        {total === 0 && !searching && <p className="batch-table:px-4 batch-table:pb-3">No batches for this product yet.</p>}
        {total > 0 && (
          <>
            {/* Where the section is a table the header line names the columns; each batch's own labels are hidden visually and stay in the page. */}
            <div
              aria-hidden="true"
              className={`hidden items-end border-t border-card-border bg-page py-2 text-xs font-semibold text-ink-secondary batch-table:grid ${TABLE_COLUMNS}`}
            >
              {COLUMN_NAMES.map((name, index) => (
                <span key={name} className={index >= 2 ? "text-right" : undefined}>
                  {name}
                </span>
              ))}
              <span />
            </div>
            <ul id={LIST_ID} className="space-y-3 batch-table:space-y-0">
              {batches.map((batch) => (
                <li
                  key={batch.id}
                  tabIndex={-1}
                  className={`flex flex-col gap-2.5 rounded-card border border-card-border bg-surface px-3.5 py-3 batch-table:grid batch-table:items-center batch-table:gap-y-0 batch-table:rounded-none batch-table:border-0 batch-table:border-t batch-table:py-1.5 batch-table:-outline-offset-2 ${TABLE_COLUMNS} ${FIGURE_CELLS}`}
                >
                  <Facts
                    rows={[
                      ["Batch number", batch.batchNumber],
                      ["Production date", formatDate(batch.productionDate)],
                      ["Raw lbs in", formatWeight(batch.rawLbsIn)],
                      ["Finished lbs out", formatWeight(batch.finishedLbsOut)],
                      ["Cost per finished lb", perLb(formatCostPerLb(batch.costPerFinishedLb))],
                    ]}
                  />
                  <div className={CREW_LINE}>
                    <Facts
                      rows={[
                        ["Crew", crewText(batch.crewSize, batch.crewHours)],
                        ["Crew labor", crewLaborText(batch)],
                      ]}
                    />
                  </div>
                  <div className={`flex flex-wrap items-start gap-x-2 ${ACTIONS} ${MESSAGE_ROW}`}>
                    {batch.reversedAt !== null && (
                      <p className="flex">
                        <StatusTag tone="nocost">Reversed</StatusTag>
                      </p>
                    )}
                    <ReverseControl
                      batchNumber={batch.batchNumber}
                      madeOn={formatDate(batch.productionDate)}
                      finishedLbs={formatWeight(batch.finishedLbsOut)}
                      productCode={productCode}
                      reversed={batch.reversedAt !== null}
                      preview={previews[batch.id] ?? null}
                      reverseAction={reverseBatch.bind(null, batch.id, productId)}
                    />
                  </div>
                  {batch.reversedAt !== null && (
                    <p className={`${REASON_LINE} batch-table:col-span-full`}>{batch.reversalReason ?? ""}</p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        <ListEnd
          noun="batches"
          slug="batches"
          listId={LIST_ID}
          path="/production"
          product={productCode}
          search={search}
          shown={batches.length}
          total={total}
          inset={INSET}
          collapsed={COLLAPSED}
        />
      </div>
    </section>
  );
}
