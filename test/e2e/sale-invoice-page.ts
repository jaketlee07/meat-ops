import { expect, type Locator, type Page } from "@playwright/test";
import {
  callAsOperator,
  CUSTOMER_ID,
  idOf,
  PROD_502_ID,
  produceCall,
  query,
  RAW_TOM_ID,
  receiveCall,
  VENDOR_ID,
  voidSaleCall,
  type OpCall,
} from "../db";

// The invoice page's suite helpers. Every name, address, phone number, and figure
// here is made up. Sales go through the operations; figures a test compares come
// from SQL or are literal text, never JavaScript arithmetic.

export const NO_INVOICE = "There's no invoice for this sale.";
export const NO_DETAILS = "Business details aren't set, so this invoice can't be printed yet.";
export const PRINT = "Print or save as PDF";

// The record test/db.ts resets business_details to.
export const BUSINESS = {
  name: "Prairie Smokehouse",
  address: "1200 Test Road\nSpringfield, IL 62701",
  phone: "555-0142",
};

// Phone and desktop widths for the print checks (AC-0028, AC-0042, AC-0043).
export const WIDTHS = [
  { width: 390, height: 844 },
  { width: 1280, height: 720 },
] as const;

async function run(call: OpCall): Promise<string> {
  const outcome = await callAsOperator(call);
  expect(outcome.ok, `${call.fn}: ${outcome.error}`).toBe(true);
  return idOf(outcome);
}

// 1,000 lbs of RAW-TOM at $1.68, then a batch of 502 from all of it (770 finished lbs).
export async function stockFinished(): Promise<void> {
  await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 1000, 1.68, "2026-06-01"));
  await run(produceCall(PROD_502_ID, 1000, null, "2026-06-02"));
}

export async function recordSale(opts: {
  lbs: number | string;
  price: number | string;
  date: string;
  customerId?: string | null;
  saleNumber?: string;
}): Promise<string> {
  return run({
    fn: "record_sale",
    args: {
      p_finished_product_id: PROD_502_ID,
      p_lbs: opts.lbs,
      p_price_per_lb: opts.price,
      p_customer_id: opts.customerId === undefined ? CUSTOMER_ID : opts.customerId,
      p_sale_date: opts.date,
      p_sale_number: opts.saleNumber ?? null,
    },
  });
}

export async function voidSale(saleId: string): Promise<void> {
  await run(voidSaleCall(saleId));
}

// A customer of the test's own, on the given terms and with the given notes.
export async function addCustomer(name: string, termsDays: number, notes: string | null = null): Promise<string> {
  const [row] = await query<{ id: string }>(
    `insert into customers(name, payment_terms_days, notes) values ($1, $2, $3) returning id::text as id`,
    [name, termsDays, notes],
  );
  return row!.id;
}

export function invoiceUrl(saleId: string): string {
  return `/sales/${saleId}/invoice`;
}

export async function openInvoice(page: Page, saleId: string): Promise<void> {
  await page.goto(invoiceUrl(saleId));
  await expect(page.getByRole("heading", { level: 1, name: "Invoice" }).first()).toBeAttached();
}

export function invoice(page: Page): Locator {
  return page.getByRole("article", { name: "Invoice" });
}

export function printButton(page: Page): Locator {
  return page.getByRole("button", { name: PRINT, exact: true });
}

export async function removeBusinessDetails(): Promise<void> {
  await query("delete from business_details");
}

// The text of each child of <main> after the shell's title-and-banner block, in order.
export function mainContent(page: Page): Promise<string[]> {
  return page
    .locator("main")
    .evaluate((main) => Array.from(main.children).slice(1).map((child) => (child as HTMLElement).innerText.trim()));
}

// A locator's rendered text under screen media and then under print media. The
// page is left on screen media.
export async function screenAndPrintText(page: Page, target: Locator): Promise<{ screen: string; print: string }> {
  await page.emulateMedia({ media: "screen" });
  const screen = await target.innerText();
  await page.emulateMedia({ media: "print" });
  try {
    return { screen, print: await target.innerText() };
  } finally {
    await page.emulateMedia({ media: "screen" });
  }
}

// What the app would show for the sale's cost and margin, read from its sale lines
// and formatted as the app formats each figure (AC-0024).
export async function costFigures(saleId: string): Promise<{
  costPerLb: number;
  totalCost: number;
  marginDollars: number;
  marginFraction: number;
}> {
  const [row] = await query<{ cost: string; total_cost: string; margin: string; fraction: string }>(
    `select min(cost_per_lb)::text as cost,
            sum(lbs_sold * cost_per_lb)::text as total_cost,
            sum(lbs_sold * (price_per_lb - cost_per_lb))::text as margin,
            (sum(lbs_sold * (price_per_lb - cost_per_lb)) / sum(lbs_sold * price_per_lb))::text as fraction
     from sale_items where sale_id = $1`,
    [saleId],
  );
  return {
    costPerLb: Number(row!.cost),
    totalCost: Number(row!.total_cost),
    marginDollars: Number(row!.margin),
    marginFraction: Number(row!.fraction),
  };
}

// The invoice page's two reads, taken away and given back (AC-0041). A GRANT makes
// PostgREST reload its schema cache, so each grant runs only when the read is missing.
export type InvoiceRead = "v_sale_invoice" | "business_details";

export async function revokeRead(relation: InvoiceRead): Promise<void> {
  await query(`revoke select on public.${relation} from authenticated`);
}

export async function restoreReads(): Promise<void> {
  for (const relation of ["v_sale_invoice", "business_details"] as const) {
    const [row] = await query<{ granted: boolean }>(
      `select has_table_privilege('authenticated', 'public.${relation}', 'select') as granted`,
    );
    if (!row?.granted) await query(`grant select on public.${relation} to authenticated`);
  }
}
