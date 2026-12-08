import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { appToday } from "../../lib/app-today";
import { formatCostPerLb, formatDate, formatWeight } from "../../lib/format";
import { getRawCostReport, reportPeriod, type PaidAt, type Period, type RawCostLine } from "../../lib/reports";
import { isOperator } from "../../lib/rpc";
import { createSessionClient } from "../_server/session";
import { readLiveClaims } from "../_server/claims";
import { DATE_BOX, IconBox, LABEL } from "../form-parts";
import { NotAllowed } from "../not-allowed";
import { PageShell } from "../page-header";
import { PrintButton } from "../print-button";

const REFUSED_PERIOD = "Enter a From date on or before the To date, like 2026-12-01.";
const REFUSED_ID = "report-period-error";

const BUTTON = "min-w-24 rounded-control border border-field-border bg-surface px-4 text-base font-bold text-ink";

type SearchParams = Record<string, string | string[] | undefined>;

// What the business paid for each raw product over a period, read fresh from raw_cost_report each
// time it opens. The page settles who is asking as Today does, then the period from the address and
// the app's today. A refused period reads no report. The report read is a bare call, so a failed
// read reaches the page's own error view. The menu marks Today, which links here, and the shell
// still shows the urgent banner, since this page lists no alerts.
export default async function ReportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const supabase = await createSessionClient();
  if (!(await readLiveClaims(supabase)).claims) redirect("/sign-in");

  if (!(await isOperator(supabase))) return <NotAllowed />;

  const address = await searchParams;
  const { period, fields } = reportPeriod({ from: address.from, to: address.to }, appToday(new Date()));
  const report = period === null ? null : { period, lines: await getRawCostReport(supabase, period) };

  return (
    <PageShell title="Reports" current="today" currentIsSection banner>
      <PeriodForm fields={fields} refused={report === null} />
      {report === null ? (
        <p id={REFUSED_ID} role="alert" className="mt-4 break-words font-medium text-error">
          {REFUSED_PERIOD}
        </p>
      ) : (
        <Report period={report.period} lines={report.lines} />
      )}
    </PageShell>
  );
}

// A plain GET form: submitting it loads /reports with the two dates in the address. It is left out
// of the printout. While the period is refused, both dates point at the refusal message.
function PeriodForm({ fields, refused }: { fields: Period; refused: boolean }) {
  const invalid = refused ? { "aria-invalid": true, "aria-describedby": REFUSED_ID } : {};
  return (
    <form method="get" action="/reports" aria-label="Report period" className="flex flex-wrap items-end gap-3 print:hidden">
      <div className="min-w-40 grow basis-44">
        <label htmlFor="report-from" className={LABEL}>
          From
        </label>
        <IconBox icon="calendar">
          <input id="report-from" name="from" type="date" defaultValue={fields.from} className={DATE_BOX} {...invalid} />
        </IconBox>
      </div>
      <div className="min-w-40 grow basis-44">
        <label htmlFor="report-to" className={LABEL}>
          To
        </label>
        <IconBox icon="calendar">
          <input id="report-to" name="to" type="date" defaultValue={fields.to} className={DATE_BOX} {...invalid} />
        </IconBox>
      </div>
      <button type="submit" className={BUTTON}>
        Show report
      </button>
    </form>
  );
}

// The data-report mark is what the print rule in globals.css looks for: on a page that holds it,
// print leaves out the app shell around the report.
function Report({ period, lines }: { period: Period; lines: RawCostLine[] }) {
  return (
    <div data-report className="mt-6 space-y-4">
      <PrintButton />
      <section aria-labelledby="report-heading" className="space-y-3">
        <h2 id="report-heading" className="text-xl font-semibold">
          Cost paid by raw product
        </h2>
        <p className="text-ink-secondary">
          {formatDate(period.from)} to {formatDate(period.to)}
        </p>
        {lines.length === 0 ? (
          <p>No raw products to show.</p>
        ) : (
          lines.map((line) => <Entry key={line.productId} line={line} />)
        )}
      </section>
    </div>
  );
}

const ROW = "flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5";
const VALUES = "ml-auto flex min-w-0 max-w-full flex-col items-end text-right font-medium tabular-nums";
const NOTE = "min-w-0 max-w-full break-words text-note font-normal text-ink-secondary";

// One raw product. Each lbs figure, cost, and date sits in an element of its own that keeps it on
// one line; a vendor name breaks inside a long word so it never widens the card. A printed entry
// stays on one sheet.
function Entry({ line }: { line: RawCostLine }) {
  const headingId = `report-${line.productId}`;
  const figures = line.figures;
  return (
    <article
      aria-labelledby={headingId}
      className="rounded-card border border-card-border bg-surface p-4 print:break-inside-avoid"
    >
      <h3 id={headingId} className="min-w-0 break-words text-base font-bold">
        {line.code} {line.description}
      </h3>
      {figures === null ? (
        <p className="mt-2 text-ink-secondary">No receipts in this period.</p>
      ) : (
        <dl className="mt-1 divide-y divide-card-border">
          <Fact label="Receipts">
            <span className="whitespace-nowrap">{String(figures.receipts)}</span>
          </Fact>
          <Fact label="Lbs received">
            <span className="whitespace-nowrap">{formatWeight(figures.lbsReceived)}</span>
          </Fact>
          <Fact label="Average paid">
            <span className="whitespace-nowrap">{formatCostPerLb(figures.averagePaid)}</span>
          </Fact>
          <Fact label="Lowest paid">
            <Paid paid={figures.lowest} />
          </Fact>
          <Fact label="Highest paid">
            <Paid paid={figures.highest} />
          </Fact>
        </dl>
      )}
    </article>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={ROW}>
      <dt className="text-ink-secondary">{label}</dt>
      <dd className={VALUES}>{children}</dd>
    </div>
  );
}

// A cost, then the vendor and received date of the latest receipt at that cost.
function Paid({ paid }: { paid: PaidAt }) {
  return (
    <>
      <span className="whitespace-nowrap">{formatCostPerLb(paid.cost)}</span>
      <span className={NOTE}>
        {paid.vendor}, <span className="whitespace-nowrap">{formatDate(paid.received)}</span>
      </span>
    </>
  );
}
