import Link from "next/link";
import { redirect } from "next/navigation";
import { formatDate, formatMoney, formatPricePerLb, formatTerms, formatWeight } from "../../../../lib/format";
import { isOperator } from "../../../../lib/rpc";
import { readSaleInvoice, type BusinessDetails, type SaleInvoice } from "../../../../lib/sale-invoice";
import { createSessionClient } from "../../../_server/session";
import { readLiveClaims } from "../../../_server/claims";
import { Facts } from "../../../facts";
import { NotAllowed } from "../../../not-allowed";
import { PageShell } from "../../../page-header";
import { PrintButton } from "../../../print-button";

const LINK = "inline-flex min-h-control min-w-control items-center rounded-control text-primary underline";

// One sale's invoice, read fresh from v_sale_invoice each time it opens. The page
// settles in order: no session, not an operator, no invoice for this address, no
// business details, then the invoice. A failed read throws to the Sales error view.
export default async function SaleInvoicePage({ params }: { params: Promise<{ saleId: string }> }) {
  const supabase = await createSessionClient();
  if (!(await readLiveClaims(supabase)).claims) redirect("/sign-in");

  if (!(await isOperator(supabase))) return <NotAllowed />;

  const { saleId } = await params;
  const result = await readSaleInvoice(supabase, saleId);

  return (
    <PageShell title="Invoice" current="sales" currentIsSection fullWidth>
      {result.kind === "no-invoice" && (
        <>
          <p>There&apos;s no invoice for this sale.</p>
          <p>
            <Link href="/sales" className={LINK}>
              Sales
            </Link>
          </p>
        </>
      )}
      {result.kind === "no-business-details" && <p>Business details aren&apos;t set, so this invoice can&apos;t be printed yet.</p>}
      {result.kind === "invoice" && <Invoice invoice={result.invoice} business={result.business} />}
    </PageShell>
  );
}

// The data-invoice mark is what the print rule in globals.css looks for: on a page
// that holds it, print leaves out the app shell around the invoice. The Print button
// comes first so it shows when the page opens; print leaves it out too. Free text
// breaks inside a long word so it never widens the card.
function Invoice({ invoice, business }: { invoice: SaleInvoice; business: BusinessDetails }) {
  // A sale holds one product at one price, so its one line's amount is its total.
  const amount = formatMoney(invoice.total);
  const voided = invoice.voidedAt !== null;
  return (
    <div data-invoice className="max-w-2xl space-y-4">
      <PrintButton />
      {voided && (
        <p id="invoice-void" className="w-fit rounded-control border-2 border-error px-3 py-1 text-2xl font-bold text-error">
          Void
        </p>
      )}
      <article
        aria-labelledby="invoice-title"
        aria-describedby={voided ? "invoice-void" : undefined}
        className="space-y-5 rounded-card border border-card-border bg-surface p-4 desk:p-6"
      >
        <h2 id="invoice-title" className="text-title font-bold">
          Invoice
        </h2>
        <address className="not-italic">
          <p className="min-w-0 break-words text-lg font-bold">{business.businessName}</p>
          <p className="min-w-0 break-words whitespace-pre-line">{business.address}</p>
          <p className="min-w-0 break-words">{business.phone}</p>
        </address>
        <section aria-labelledby="bill-to">
          <h3 id="bill-to" className="text-sm font-medium text-ink-secondary">
            Bill to
          </h3>
          <p className="min-w-0 break-words text-lg font-bold">{invoice.customer}</p>
        </section>
        <Facts
          rows={[
            ["Invoice number", invoice.saleNumber],
            ["Invoice date", formatDate(invoice.saleDate)],
            ["Terms", formatTerms(invoice.paymentTermsDays)],
            ["Due date", formatDate(invoice.dueDate)],
          ]}
        />
        <section aria-labelledby="invoice-line" className="space-y-1">
          <h3 id="invoice-line" className="min-w-0 break-words text-base font-bold">
            {invoice.productCode} {invoice.product}
          </h3>
          <Facts
            rows={[
              ["Lbs", formatWeight(invoice.lbsSold)],
              ["Price per lb", formatPricePerLb(invoice.pricePerLb)],
              ["Amount", amount],
            ]}
          />
        </section>
        <p className="flex justify-between gap-4 border-t-2 border-ink pt-3 text-lg font-bold">
          <span>Total</span>
          <span className="tabular-nums">{amount}</span>
        </p>
      </article>
    </div>
  );
}
