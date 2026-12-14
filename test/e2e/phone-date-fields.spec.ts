import { expect, test, type Page } from "@playwright/test";
import { resetTestData } from "../db";
import { seedDraft, seedFixture, openReview } from "./invoices-page";
import { BATCH_URL, openForm as openProductionForm, seed502Fixture } from "./production-page";
import { openForm as openReceivingForm, RAW_TOM_URL } from "./receiving-page";
import { openReports } from "./reports-page";
import { fixtureWithPrice, openForm as openSalesForm } from "./sales-page";
import { OPERATOR_STATE } from "./states";
import { open as openTrace } from "./trace-page";

// Spec phone-date-fields: every date box drops the browser's own drawing and centers its date (AC-0005), which is
// what keeps iOS Safari from sizing it past its column; this suite runs Chromium, which draws the box the same either
// way, so it reads the computed style. A press on each box's drawn calendar icon still opens the browser's date
// picker (AC-0006). Each page and state the spec names, with the ids of its date boxes in page order. Operator
// session; data is reset before each test, then each test builds the state it reads with made-up data.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

const STATES: { name: string; open: (page: Page) => Promise<unknown>; dates: string[] }[] = [
  {
    name: "/production",
    open: async (page) => {
      await seed502Fixture();
      await openProductionForm(page);
    },
    dates: ["production-date"],
  },
  {
    name: "/production with a product chosen",
    open: async (page) => {
      await seed502Fixture();
      await openProductionForm(page, BATCH_URL);
    },
    dates: ["production-date", "batches-search-date"],
  },
  {
    name: "/sales",
    open: async (page) => {
      await fixtureWithPrice();
      await openSalesForm(page);
    },
    dates: ["sale-date", "sales-search-date"],
  },
  { name: "/trace", open: (page) => openTrace(page), dates: ["find-received"] },
  {
    name: "/receiving",
    open: async (page) => {
      await seed502Fixture();
      await openReceivingForm(page);
    },
    dates: ["received-date"],
  },
  {
    name: "/receiving with a product chosen",
    open: async (page) => {
      await seed502Fixture();
      await openReceivingForm(page, RAW_TOM_URL);
    },
    dates: ["received-date", "receipts-search-date"],
  },
  { name: "/reports", open: (page) => openReports(page), dates: ["report-from", "report-to"] },
  {
    name: "a draft's review",
    open: async (page) => {
      await seedFixture();
      await openReview(page, await seedDraft({ words: ["TKY DRUMS 40# CASE"] }));
    },
    dates: ["line-1-date"],
  },
];

for (const state of STATES) {
  test(`AC-0005: ${state.name}'s date boxes drop the browser's own drawing and center their dates`, async ({ page }) => {
    await state.open(page);
    const reads = await page.locator('input[type="date"]').evaluateAll((boxes) =>
      boxes.map((box) => {
        const css = getComputedStyle(box);
        return { id: box.id, appearance: css.appearance, alignContent: css.alignContent };
      }),
    );
    expect(reads).toEqual(state.dates.map((id) => ({ id, appearance: "none", alignContent: "center" })));
  });

  test(`AC-0006: at 1280 px, a press on each of ${state.name}'s calendar icons opens the date picker`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await state.open(page);
    const boxes = page.locator('input[type="date"]');
    await expect(boxes).toHaveCount(state.dates.length);
    for (let i = 0; i < state.dates.length; i += 1) {
      const box = boxes.nth(i);
      await expect(box).toHaveId(state.dates[i]!);
      await box.scrollIntoViewIfNeeded();
      const icon = await box.locator("xpath=..").locator("svg").boundingBox();
      expect(icon, `${state.dates[i]} has a drawn calendar icon`).not.toBeNull();
      await page.mouse.click(icon!.x + icon!.width / 2, icon!.y + icon!.height / 2);
      const open = () => box.evaluate((element) => element.matches(":open"));
      await expect.poll(open, { message: `${state.dates[i]}'s picker opens` }).toBe(true);
      await page.keyboard.press("Escape");
      await expect.poll(open, { message: `${state.dates[i]}'s picker closes` }).toBe(false);
    }
  });
}
