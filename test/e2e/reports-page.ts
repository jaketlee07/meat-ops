import { expect, type Locator, type Page } from "@playwright/test";
import { callAsOperator, idOf, query, receiveCall, type OpCall } from "../db";

// What the Reports specs share: finding the page's parts, seeding receipts through the operations
// (products and vendors are master data and go in with SQL), and withdrawing the report's grant.
// Every name and figure is made up.

export const REPORT_HEADING = "Cost paid by raw product";
export const REFUSED = "Enter a From date on or before the To date, like 2026-12-01.";
export const NO_RECEIPTS = "No receipts in this period.";
export const NO_ROWS = "No raw products to show.";
export const PRINT = "Print or save as PDF";
export const FROM = "2026-12-01";
export const TO = "2026-12-06";
export const PERIOD_URL = `/reports?from=${FROM}&to=${TO}`;

export async function openReports(page: Page, url = PERIOD_URL): Promise<void> {
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
}

export function reportSection(page: Page): Locator {
  return page.getByRole("region", { name: REPORT_HEADING, exact: true });
}

export function periodForm(page: Page): Locator {
  return page.getByRole("form", { name: "Report period", exact: true });
}

export function printButton(page: Page): Locator {
  return page.getByRole("button", { name: PRINT, exact: true });
}

// The section's first line, the period.
export function periodLine(page: Page): Locator {
  return reportSection(page).locator(":scope > p").first();
}

// The entry a product's code heads.
export function entry(page: Page, code: string): Locator {
  return reportSection(page).getByRole("article", { name: new RegExp(`^${code} `) });
}

// Each entry's heading, in the order shown.
export async function entryHeadings(page: Page): Promise<string[]> {
  return (await reportSection(page).getByRole("article").getByRole("heading", { level: 3 }).allInnerTexts()).map(
    (text) => text.trim(),
  );
}

export async function addRaw(code: string, description = `Test raw ${code}`): Promise<string> {
  const [row] = await query<{ id: string }>(
    `insert into public.products(code, description, kind) values ($1, $2, 'raw') returning id`,
    [code, description],
  );
  return row!.id;
}

export async function addVendor(name: string): Promise<string> {
  const [row] = await query<{ id: string }>(`insert into public.vendors(name) values ($1) returning id`, [name]);
  return row!.id;
}

async function run(call: OpCall): Promise<string> {
  const outcome = await callAsOperator(call);
  expect(outcome.ok, `${call.fn}: ${outcome.error}`).toBe(true);
  return idOf(outcome);
}

export function receive(product: string, vendor: string, lbs: number | string, cost: number | string, date: string) {
  return run(receiveCall(product, vendor, lbs, cost, date));
}

// receive_lot refuses an inactive product, so a product goes inactive after its receipts.
export async function deactivate(productId: string): Promise<void> {
  await query(`update public.products set active = false where id = $1`, [productId]);
}

// The function's rows for the period, read as the operator.
export async function reportRows(from = FROM, to = TO): Promise<Record<string, unknown>[]> {
  const outcome = await callAsOperator({ fn: "raw_cost_report", args: { p_from: from, p_to: to } });
  expect(outcome.ok, outcome.error).toBe(true);
  return outcome.rows ?? [];
}

// AC-0032 withdraws the operator's call of the report. Restore it in a finally and in afterEach.
export async function revokeReport(): Promise<void> {
  await query("revoke execute on function public.raw_cost_report(date, date) from authenticated");
}

// Grants only when the call is missing: a GRANT makes PostgREST reload its schema cache.
export async function restoreReport(): Promise<void> {
  const [row] = await query<{ granted: boolean }>(
    "select has_function_privilege('authenticated', 'public.raw_cost_report(date, date)', 'EXECUTE') as granted",
  );
  if (!row?.granted) await query("grant execute on function public.raw_cost_report(date, date) to authenticated");
}
