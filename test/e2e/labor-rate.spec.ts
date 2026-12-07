import { expect, test, type Page } from "@playwright/test";
import { callAsOperator, query, resetTestData, setLaborRateCall } from "../db";
import { checkPageState } from "./a11y";
import { expectNoSidewaysScroll, setLook, TEXT_SIZES, WIDTHS } from "./home-page";
import { LABOR_RATE_CONTROLS, NAV_CONTROLS, opens, WHAT_IF_CONTROLS, WHAT_IF_HEADING } from "./pricing-page";
import { OPERATOR_STATE } from "./states";

// The Labor rate section on /pricing with no product chosen (docs/specs/labor-cost-per-batch).
// The seed's 502 has no cost, so the list shows its one card with a link and no button.
// Every rate is made up.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

const NO_RATE = "No labor rate set. Batches saved with a crew use each product's per-lb fees until one is set.";
const AT_20 = "$20.00/hr. Batches saved with a crew are costed at this rate.";
const LINK_502 = "a 502 Smoked Turkey Drums Tom";
const FIRST_REFUSAL = "Enter the labor rate per hour, like 18.50.";

function section(page: Page) {
  const region = page.getByRole("region", { name: "Labor rate" });
  return {
    region,
    sentence: region.locator("#labor-rate-now"),
    field: region.getByLabel("Labor rate per hour", { exact: true }),
    save: region.getByRole("button", { name: "Save rate", exact: true }),
    error: region.locator("#labor-rate-error"),
    saved: region.locator("#labor-rate-saved"),
    refused: region.locator("#labor-rate-refused"),
  };
}

async function storedRates(): Promise<string[]> {
  const rows = await query<{ rate: string }>("select rate_per_hour::text as rate from labor_rate");
  return rows.map((row) => row.rate);
}

async function setRate(rate: number): Promise<void> {
  const outcome = await callAsOperator(setLaborRateCall(rate));
  expect(outcome.ok, outcome.error).toBe(true);
}

test("AC-0025: with no rate set, a Labor rate section after the what-if says so, with its field and Save rate", async ({ page }) => {
  await opens(page);
  const headings = (await page.locator("main h2").allTextContents()).map((text) => text.trim());
  expect(headings.indexOf("Labor rate"), "right after the what-if").toBe(headings.indexOf(WHAT_IF_HEADING) + 1);
  const s = section(page);
  await expect(s.sentence).toHaveText(NO_RATE);
  await expect(s.field).toBeVisible();
  await expect(s.field).toHaveAttribute("id", "labor-rate");
  await expect(s.save).toBeVisible();
});

test("AC-0026: saving 20 shows Labor rate saved. and the section then reads $20.00/hr, as it does after a reload", async ({ page }) => {
  await opens(page);
  const s = section(page);
  await s.field.fill("20");
  await s.save.click();
  await expect(s.saved).toHaveText("Labor rate saved.");
  await expect(s.saved).toBeFocused();
  await expect(s.sentence).toHaveText(AT_20);
  expect(await storedRates()).toEqual(["20.00"]);
  await page.reload();
  await expect(section(page).sentence).toHaveText(AT_20);
});

test("AC-0027: a rate of 0 shows its message under the field, saves nothing, and leaves the section's text as it was", async ({ page }) => {
  await opens(page);
  const s = section(page);
  await s.field.fill("0");
  await s.save.click();
  await expect(s.error).toHaveText("Labor rate must be above 0.");
  await expect(s.field).toHaveAttribute("aria-invalid", "true");
  await expect(s.field).toHaveAttribute("aria-describedby", "labor-rate-error");
  await expect(s.field).toBeFocused();
  await expect(s.sentence).toHaveText(NO_RATE);
  await expect(s.saved).toHaveText("");
  expect(await storedRates()).toEqual([]);
});

test("AC-0029: Tab reaches today's stops in the same order, then Labor rate per hour, then Save rate", async ({ page }) => {
  await opens(page);
  const stops = await checkPageState(page);
  expect(stops).toEqual([...NAV_CONTROLS, LINK_502, ...WHAT_IF_CONTROLS]);
  expect(stops.slice(-2)).toEqual(LABOR_RATE_CONTROLS);
});

test("AC-0030: /pricing does not scroll sideways at each width and text size, with no rate set and with a rate set", async ({ page }) => {
  for (const rate of [null, 999.99]) {
    if (rate !== null) await setRate(rate);
    await opens(page);
    await expect(section(page).sentence).toHaveText(rate === null ? NO_RATE : /^\$999\.99\/hr\. /);
    for (const width of WIDTHS) {
      for (const px of TEXT_SIZES) {
        await setLook(page, width, px);
        await expectNoSidewaysScroll(page);
      }
    }
  }
});

test("AC-0036: checkPageState finds no violation with no rate set, with a rate set, and with the first refusal showing", async ({ page }) => {
  await opens(page);
  await expect(section(page).sentence).toHaveText(NO_RATE);
  await checkPageState(page);

  await setRate(20);
  await page.reload();
  await expect(section(page).sentence).toHaveText(AT_20);
  await checkPageState(page);

  const s = section(page);
  await s.field.fill("");
  await s.save.click();
  await expect(s.error).toHaveText(FIRST_REFUSAL);
  await checkPageState(page);
  await expect(s.error).toHaveText(FIRST_REFUSAL);
});
