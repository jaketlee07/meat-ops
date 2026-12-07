import Link from "next/link";
import { formatDate, formatPricePerLb, formatWeight } from "../../lib/format";
import { isSearchSet, type ListSearch } from "../../lib/list-search";
import type { RecentSales as Sales, SaleSummary } from "../../lib/sales";
import { Facts } from "../facts";
import { ListEnd, SearchForm } from "../list-search";
import { REASON_LINE, StatusTag } from "../status-tag";
import { voidSale } from "./actions";
import { VoidDialog } from "./void-dialog";

const HEADING_ID = "recent-sales-heading";
const LIST_ID = "recent-sales-list";
// The search form and the lines under the list line up with the list's own text where the section is a table.
const INSET = "sale-table:px-4 sale-table:pb-3";
// While the lines under the list show nothing, this cancels the section's gap above them.
const COLLAPSED = "-mt-2 sale-table:mt-0";

// Where the section is a table (the `sale-table` variant: the section is the container named
// `sales` and at least 40rem wide at the current text size) it reads as one template for the header
// line and every sale: a first column that stacks the sale date over the sale number, four figure
// columns, and an actions column. Otherwise each sale is a card. The first column holds a sale number
// (about 139 px at 14 px text) and a date on one line each; the fixed columns hold a product code, a six-digit weight with three
// decimals, and a price; the customer takes what is left and may wrap.
const TABLE_COLUMNS =
  "sale-table:grid-cols-[9rem_minmax(0,1fr)_4rem_5.5rem_5.25rem_5rem] sale-table:gap-x-1.5 sale-table:px-4";
// The h3 is positioned so the link paints above the figures list, which spans its cell and comes later in
// the page, and so takes a pointer press; the page order and the Tab order do not change.
// The figures list sits on the five columns before the actions, the same "cells" way Production's does,
// through the row's own classes: it takes the row's two lines (the date on the first, the sale number
// under it on the second), each pair becomes a cell, its label stays in the page and is hidden visually,
// the first three values read left and the two figures read right. The date and the customer, product,
// and figures all sit on the first line; no part of the date breaks.
const FIGURE_CELLS = [
  "sale-table:[&>dl]:grid sale-table:[&>dl]:col-start-1 sale-table:[&>dl]:col-span-5 sale-table:[&>dl]:row-start-1 sale-table:[&>dl]:row-span-2 sale-table:[&>dl]:grid-cols-subgrid sale-table:[&>dl]:grid-rows-subgrid sale-table:[&>dl]:border-y-0",
  "sale-table:[&>dl>div]:contents sale-table:[&>dl>div>dt]:sr-only",
  "sale-table:[&>dl>div>dd]:row-start-1 sale-table:[&>dl>div>dd]:min-w-0 sale-table:[&>dl>div>dd]:max-w-none sale-table:[&>dl>div>dd]:shrink sale-table:[&>dl>div>dd]:text-sm sale-table:[&>dl>div>dd]:font-normal",
  "sale-table:[&>dl>div:nth-child(-n+3)>dd]:text-left",
  "sale-table:[&>dl>div:nth-child(1)>dd]:whitespace-nowrap sale-table:[&>dl>div:nth-child(1)>dd]:break-normal",
].join(" ");
const COLUMN_NAMES = ["Sale date", "Customer", "Product", "Lbs", "Price per lb"];
// The last column, across the sale's two lines, holds the Invoice link of a sale with a customer and
// then the Void button or the "Voided" tag. The 5rem column is too narrow for both side by side, so they
// stack, and a row with a customer is taller than a cash sale's.
const ACTIONS = "sale-table:col-start-6 sale-table:row-start-1 sale-table:row-span-2 sale-table:justify-end";
// The Void button is a quiet outlined button: ink on the surface with the field border, 44 px tall (the
// global button rule), and px-3. It lives in the dialog component, so its look is set here, from the row.
const QUIET_BUTTONS =
  "[&>div>button]:border-field-border [&>div>button]:px-3 [&>div>button]:text-sm [&>div>button]:text-ink";
// While a refusal has text, the actions area takes a row of its own across the sale, below the
// figures; its place in the page does not change.
const MESSAGE_ROW =
  "sale-table:status-has-message:col-span-full sale-table:status-has-message:col-start-1 sale-table:status-has-message:row-start-auto sale-table:status-has-message:row-span-1 sale-table:status-has-message:justify-start sale-table:status-has-message:pb-2";

// A sale with a customer has an invoice, voided or not; its link comes first in the actions column.
function InvoiceLink({ sale }: { sale: SaleSummary }) {
  if (sale.customerId === null) return null;
  return (
    <Link
      href={`/sales/${sale.id}/invoice`}
      className="inline-flex min-h-control min-w-control items-center rounded-control text-sm text-primary underline"
    >
      Invoice
    </Link>
  );
}

// The database's mark: a Void button on a sale that is not void, a "Voided" tag and the
// reason on one that is. Each follows the sale's Invoice link, when it has one.
function Status({ sale }: { sale: SaleSummary }) {
  if (sale.voidedAt !== null) {
    // The "Voided" tag sits in the actions column; the reason is its own quiet line, across the row below the figures.
    return (
      <>
        <div className={`flex flex-wrap items-center gap-x-1.5 ${ACTIONS}`}>
          <InvoiceLink sale={sale} />
          <p>
            <StatusTag tone="nocost">Voided</StatusTag>
          </p>
        </div>
        <p className={`${REASON_LINE} sale-table:col-span-full`}>{sale.voidReason ?? ""}</p>
      </>
    );
  }
  return (
    <div className={`flex flex-wrap items-start gap-x-1.5 ${QUIET_BUTTONS} ${ACTIONS} ${MESSAGE_ROW}`}>
      <InvoiceLink sale={sale} />
      <VoidDialog
        saleId={sale.id}
        saleNumber={sale.saleNumber}
        productCode={sale.productCode}
        lbs={formatWeight(sale.lbsSold)}
        customer={sale.customer}
        voidAction={voidSale.bind(null, sale.id)}
        listHeadingId={HEADING_ID}
      />
    </div>
  );
}

// The sales that match the search, newest sale date first and latest entered first within a date: the first
// `search.rows`, 10 with no search, void ones included. Each is a
// card of labeled facts, so the list fits a 320 px screen with no sideways
// scroll; where the section is a table it is a row of it. The page renders this
// again after a save or a void.
export function RecentSales({ sales, total, search }: Sales & { search: ListSearch }) {
  const searching = isSearchSet(search);
  return (
    <section aria-labelledby={HEADING_ID} className="@container/sales mt-8 desk:mt-0 desk:[grid-area:recent]">
      {/* The container cannot style itself, so this div carries the table's card edge. */}
      <div className="space-y-2 sale-table:space-y-0 sale-table:overflow-hidden sale-table:rounded-card sale-table:border sale-table:border-card-border sale-table:bg-surface">
        <h2 id={HEADING_ID} tabIndex={-1} className="text-lg font-bold sale-table:-outline-offset-2 sale-table:px-4 sale-table:py-3">
          Recent sales
        </h2>
        <SearchForm
          name="Search sales"
          slug="sales"
          dateLabel="Sold on"
          path="/sales"
          product={null}
          text={search.text}
          date={search.date}
          inset={INSET}
        />
        {total === 0 && !searching && <p className="sale-table:px-4 sale-table:pb-3">No sales yet.</p>}
        {total > 0 && (
          <>
            {/* Where the section is a table the header line names the columns; each sale's own labels are hidden visually and stay in the page. */}
            <div
              aria-hidden="true"
              className={`hidden items-end border-t border-card-border bg-page py-2 text-xs font-semibold text-ink-secondary sale-table:grid ${TABLE_COLUMNS}`}
            >
              {COLUMN_NAMES.map((name, index) => (
                <span key={name} className={index >= 3 ? "text-right" : undefined}>
                  {name}
                </span>
              ))}
              <span />
            </div>
            <ul id={LIST_ID} className="space-y-3 sale-table:space-y-0">
              {sales.map((sale) => (
                <li
                  key={sale.id}
                  tabIndex={-1}
                  className={`flex flex-col gap-2.5 rounded-card border border-card-border bg-surface px-3.5 py-3 sale-table:grid sale-table:items-center sale-table:gap-y-0 sale-table:rounded-none sale-table:border-0 sale-table:border-t sale-table:py-1.5 sale-table:-outline-offset-2 ${TABLE_COLUMNS} ${FIGURE_CELLS}`}
                >
                  <h3 className="text-base font-bold sale-table:relative sale-table:col-start-1 sale-table:row-start-2 sale-table:whitespace-nowrap sale-table:text-sm sale-table:font-medium">
                    <Link
                      href={`/trace?sale=${encodeURIComponent(sale.saleNumber)}`}
                      className="inline-flex min-h-control min-w-control items-center break-all rounded-control text-primary underline sale-table:break-normal"
                    >
                      {sale.saleNumber}
                    </Link>
                  </h3>
                  <Facts
                    rows={[
                      ["Sale date", formatDate(sale.saleDate)],
                      ["Customer", sale.customer ?? "No customer"],
                      ["Product", sale.productCode],
                      ["Lbs", formatWeight(sale.lbsSold)],
                      ["Price per lb", formatPricePerLb(sale.pricePerLb)],
                    ]}
                  />
                  <Status sale={sale} />
                </li>
              ))}
            </ul>
          </>
        )}
        <ListEnd
          noun="sales"
          slug="sales"
          listId={LIST_ID}
          path="/sales"
          product={null}
          search={search}
          shown={sales.length}
          total={total}
          inset={INSET}
          collapsed={COLLAPSED}
        />
      </div>
    </section>
  );
}
