import { expect, test, type Locator, type Page } from "@playwright/test";
import { callAsOperator, RAW_TOM_ID, receiveCall, resetTestData, setLaborRateCall, VENDOR_ID } from "../db";
import { checkPageState } from "./a11y";
import { expectNoSidewaysScroll, setLook, TEXT_SIZES, WIDTHS } from "./home-page";
import { box, boxes, expectSpansRow } from "./look-checks";
import {
  BATCH_URL,
  batchCount,
  batchItem,
  batchNumbersInEntryOrder,
  CHECK_CONTROLS,
  checkDialog,
  CODE,
  FORM_AND_SEARCH,
  type Fields,
  openForm,
  saveThrough,
} from "./production-page";
import { factValue } from "./receiving-page";
import { OPERATOR_STATE } from "./states";

// The crew on the production page (docs/specs/labor-cost-per-batch): the crew
// fields, the check step's Crew row, the "Batch saved" panel's Crew and Crew
// labor lines, and each batch's crew line in Recent batches. Every batch is the
// reference batch's 2,000 raw lbs of 502, drawn from one lot at 1.68 (10,000 lbs,
// so three batches fit), saved on the app's today. Every rate and crew is made up.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
  const lot = await callAsOperator(receiveCall(RAW_TOM_ID, VENDOR_ID, 10000, 1.68, "2026-10-01"));
  expect(lot.ok, lot.error).toBe(true);
});

const PANEL_LINES = [
  "Batch number",
  "Product",
  "Production date",
  "Raw lbs in",
  "Finished lbs out",
  "Product shrink",
  "Raw cost",
  "Crew",
  "Crew labor",
  "Cost per finished lb",
];
const CHECK_ROWS = ["Product", "Raw lbs", "Production date", "Finished lbs", "Crew"];
const FIGURES = ["Batch number", "Production date", "Raw lbs in", "Finished lbs out", "Cost per finished lb"];

const LABOR_AT_20 = "$0.4000/lb at $20.00/hr";
const FEES_NO_RATE = "Per-lb fees used, no labor rate when saved";
const FEES_NO_CREW = "Per-lb fees used, no crew entered";

async function setRate(rate: number): Promise<void> {
  const outcome = await callAsOperator(setLaborRateCall(rate));
  expect(outcome.ok, outcome.error).toBe(true);
}

// Fills the reference batch with the crew given; blank leaves a crew field empty.
async function fillReference(f: Fields, size = "", hours = ""): Promise<void> {
  await f.code.fill(CODE);
  await f.raw.fill("2000");
  await f.finished.fill("");
  await f.crewSize.fill(size);
  await f.crewHours.fill(hours);
}

// Saves the reference batch through the check step and returns the new batch's number once
// Recent batches lists it.
async function saveReference(page: Page, f: Fields, size = "", hours = ""): Promise<string> {
  const before = await batchCount();
  await fillReference(f, size, hours);
  await saveThrough(page, f);
  await expect(f.result.getByRole("heading", { name: "Batch saved" })).toBeFocused();
  expect(await batchCount()).toBe(before + 1);
  const number = (await batchNumbersInEntryOrder()).at(-1)!;
  await expect(batchItem(page, number)).toHaveCount(1);
  return number;
}

// The crew line of one batch in Recent batches: the wrapper beside the figures that holds its own list.
function crewLine(item: Locator): Locator {
  return item.locator("xpath=./div[dl]");
}

// Every Crew and Crew labor value on the page outside a dialog: the panel's, then each listed batch's.
function crewValues(page: Page): Locator {
  return page
    .locator("main dt")
    .filter({ hasText: /^Crew( labor)?$/ })
    .locator("xpath=following-sibling::dd");
}

// Each value's text stays inside the element that holds it: the value does not overflow its own box, every
// line of it sits inside its pair's row and inside its card or list item, and no word is split across lines.
async function expectCrewFits(values: Locator, least: number, what: string): Promise<void> {
  const found = await values.evaluateAll((elements) =>
    elements.map((element) => {
      const row = element.closest("dl > div")!.getBoundingClientRect();
      const card = element.closest("li, [role=status]")!.getBoundingClientRect();
      const text = element.firstChild as Text;
      const whole = document.createRange();
      whole.selectNodeContents(element);
      const rects = [...whole.getClientRects()];
      const within = (outer: DOMRect) =>
        rects.length > 0 &&
        Math.min(...rects.map((rect) => rect.left)) >= outer.left - 0.5 &&
        Math.max(...rects.map((rect) => rect.right)) <= outer.right + 0.5;
      const split: string[] = [];
      let at = 0;
      for (const word of (text.textContent ?? "").split(" ")) {
        const range = document.createRange();
        range.setStart(text, at);
        range.setEnd(text, at + word.length);
        if (new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1) split.push(word);
        at += word.length + 1;
      }
      return {
        text: element.textContent ?? "",
        spill: element.scrollWidth - element.clientWidth,
        inRow: within(row),
        inCard: within(card),
        split,
      };
    }),
  );
  expect(found.length, `${what}: values found`).toBeGreaterThanOrEqual(least);
  expect(
    found.filter((one) => one.spill > 1 || !one.inRow || !one.inCard || one.split.length > 0),
    what,
  ).toEqual([]);
}

test.describe("the crew fields", () => {
  test("AC-0015, AC-0038: Tab reaches Crew size (optional) and Crew hours (optional) right after Notes and before Save", async ({
    page,
  }) => {
    const f = await openForm(page, BATCH_URL);
    await expect(f.crewSize).toHaveAttribute("id", "crew-size");
    await expect(f.crewHours).toHaveAttribute("id", "crew-hours");
    const stops = await checkPageState(page);
    expect(stops).toEqual(FORM_AND_SEARCH);
    const notes = stops.indexOf("textarea #notes");
    expect(stops.slice(notes, notes + 4)).toEqual(["textarea #notes", "input #crew-size", "input #crew-hours", "button Save"]);
  });

  test("AC-0016: each crew field's box is at least 44 px tall at 390 px and 1280 px", async ({ page }) => {
    const f = await openForm(page, BATCH_URL);
    for (const width of [390, 1280]) {
      await setLook(page, width, 16);
      for (const field of [f.crewSize, f.crewHours]) {
        expect((await box(field)).height, `${width} px`).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test("AC-0017: a crew size of 4 with blank crew hours shows its message under Crew hours, and no batch is saved", async ({
    page,
  }) => {
    const f = await openForm(page, BATCH_URL);
    await fillReference(f, "4", "");
    await f.save.click();
    const message = page.locator("#crew-hours-error");
    await expect(message).toHaveText("Enter the crew hours, or clear the crew size.");
    await expect(f.crewHours).toHaveAttribute("aria-invalid", "true");
    await expect(f.crewHours).toHaveAttribute("aria-describedby", "crew-hours-error");
    await expect(f.crewHours).toBeFocused();
    await expect(page.locator("#crew-size-error")).toHaveCount(0);
    await expect(checkDialog(page)).toHaveCount(0);
    expect(await batchCount()).toBe(0);
    await expect(page.getByText("No batches for this product yet.", { exact: true })).toBeVisible();
  });
});

test.describe("the crew on a saved batch", () => {
  test("AC-0018, AC-0019, AC-0020, AC-0021: a crew of 4 for 7.7 hours at 20.00 reads the same in the check step, the panel, and Recent batches", async ({
    page,
  }) => {
    await setRate(20);
    const f = await openForm(page, BATCH_URL);
    await fillReference(f, "4", "7.7");
    await f.save.click();
    const dialog = checkDialog(page);
    await expect(dialog).toBeVisible();
    expect(await dialog.locator("dt").allTextContents()).toEqual(CHECK_ROWS);
    await expect(factValue(dialog, "Crew")).toHaveText("4 people for 7.7 hours");
    await dialog.getByRole("button", { name: "Save batch" }).click();
    await expect(f.result.getByRole("heading", { name: "Batch saved" })).toBeFocused();

    const lines = f.result.locator("dl").first();
    expect(await lines.locator("dt").allTextContents()).toEqual(PANEL_LINES);
    await expect(factValue(f.result, "Crew")).toHaveText("4 people for 7.7 hours");
    await expect(factValue(f.result, "Crew labor")).toHaveText(LABOR_AT_20);
    await expect(factValue(f.result, "Cost per finished lb").first()).toHaveText("$3.0318/lb");

    const number = (await batchNumbersInEntryOrder())[0]!;
    const item = batchItem(page, number);
    await expect(item).toHaveCount(1);
    expect(await crewLine(item).locator("dt").allTextContents()).toEqual(["Crew", "Crew labor"]);
    await expect(factValue(crewLine(item), "Crew")).toHaveText("4 people for 7.7 hours");
    await expect(factValue(crewLine(item), "Crew labor")).toHaveText(LABOR_AT_20);
  });

  test("AC-0020, AC-0021: a crew of 1 for 1 hour saved with no rate, and a batch with no crew, read the same in the check step, the panel, and Recent batches, before and after a rate is set", async ({
    page,
  }) => {
    const f = await openForm(page, BATCH_URL);

    await fillReference(f, "1", "1");
    await f.save.click();
    await expect(factValue(checkDialog(page), "Crew")).toHaveText("1 person for 1 hour");
    await checkDialog(page).getByRole("button", { name: "Save batch" }).click();
    await expect(f.result.getByRole("heading", { name: "Batch saved" })).toBeFocused();
    await expect(factValue(f.result, "Crew")).toHaveText("1 person for 1 hour");
    await expect(factValue(f.result, "Crew labor")).toHaveText(FEES_NO_RATE);
    const crewed = (await batchNumbersInEntryOrder())[0]!;
    await expect(batchItem(page, crewed)).toHaveCount(1);

    await fillReference(f);
    await f.save.click();
    await expect(factValue(checkDialog(page), "Crew")).toHaveText("Not entered");
    await checkDialog(page).getByRole("button", { name: "Save batch" }).click();
    await expect(f.result.getByRole("heading", { name: "Batch saved" })).toBeFocused();
    await expect(factValue(f.result, "Crew")).toHaveText("Not entered");
    await expect(factValue(f.result, "Crew labor")).toHaveText(FEES_NO_CREW);
    const uncrewed = (await batchNumbersInEntryOrder())[1]!;
    await expect(batchItem(page, uncrewed)).toHaveCount(1);

    const listed = async () => ({
      crewed: [
        await factValue(crewLine(batchItem(page, crewed)), "Crew").textContent(),
        await factValue(crewLine(batchItem(page, crewed)), "Crew labor").textContent(),
      ],
      uncrewed: [
        await factValue(crewLine(batchItem(page, uncrewed)), "Crew").textContent(),
        await factValue(crewLine(batchItem(page, uncrewed)), "Crew labor").textContent(),
      ],
    });
    const expected = {
      crewed: ["1 person for 1 hour", FEES_NO_RATE],
      uncrewed: ["Not entered", FEES_NO_CREW],
    };
    expect(await listed()).toEqual(expected);
    await setRate(20);
    await page.reload();
    await expect(batchItem(page, crewed)).toHaveCount(1);
    expect(await listed()).toEqual(expected);
  });

  test("AC-0022: in Recent batches each batch shows Crew and then Crew labor below its five figures, on a line across the batch where the list is a table", async ({
    page,
  }) => {
    await setRate(20);
    const f = await openForm(page, BATCH_URL);
    const crewed = await saveReference(page, f, "4", "7.7");
    const uncrewed = await saveReference(page, f);
    const header = page.locator("section[aria-labelledby=recent-batches-heading] > div > div[aria-hidden=true]");

    await setLook(page, 1280, 16);
    await expect(header, "the list reads as a table").toBeVisible();
    expect((await header.locator("span").allTextContents()).filter((name) => name !== "")).toEqual(FIGURES);
    for (const number of [crewed, uncrewed]) {
      const item = batchItem(page, number);
      expect(await item.locator(":scope > dl dt").allTextContents()).toEqual(FIGURES);
      expect(await crewLine(item).locator("dt").allTextContents()).toEqual(["Crew", "Crew labor"]);
      await expectSpansRow(item, crewLine(item), "the crew line");
    }

    await setLook(page, 390, 16);
    await expect(header, "the list reads as cards").toBeHidden();
    for (const number of [crewed, uncrewed]) {
      const item = batchItem(page, number);
      const figures = await box(item.locator(":scope > dl"));
      const [crew, labor] = await boxes(crewLine(item).locator("dd"));
      expect(crew!.y, "Crew below the figures").toBeGreaterThanOrEqual(figures.y + figures.height - 1);
      expect(labor!.y, "Crew labor below Crew").toBeGreaterThanOrEqual(crew!.y + crew!.height - 1);
    }
  });

  test("AC-0023: with the long crew set, /production does not scroll sideways and every Crew and Crew labor text fits its element, at each width and text size", async ({
    page,
  }) => {
    await setRate(999.99);
    const f = await openForm(page, BATCH_URL);
    const number = await saveReference(page, f, "999", "999.99");
    await expect(factValue(f.result, "Crew")).toHaveText("999 people for 999.99 hours");
    await expect(factValue(f.result, "Crew labor")).toHaveText("$648,688.3247/lb at $999.99/hr");
    await expect(factValue(crewLine(batchItem(page, number)), "Crew labor")).toHaveText("$648,688.3247/lb at $999.99/hr");
    for (const width of WIDTHS) {
      for (const px of TEXT_SIZES) {
        await setLook(page, width, px);
        await expectNoSidewaysScroll(page);
        // Two in the panel and two in the one listed batch.
        await expectCrewFits(crewValues(page), 4, `${width} px wide, ${px} px text`);
      }
    }
  });

  test("AC-0024: checkPageState finds no violation with the check step showing a crew, with the panel showing each Crew labor text, and with Recent batches listing those three batches", async ({
    page,
  }) => {
    const f = await openForm(page, BATCH_URL);

    await fillReference(f, "4", "7.7");
    await f.save.click();
    await expect(factValue(checkDialog(page), "Crew")).toHaveText("4 people for 7.7 hours");
    expect(await checkPageState(page)).toEqual(CHECK_CONTROLS);
    await checkDialog(page).getByRole("button", { name: "Save batch" }).click();
    await expect(f.result.getByRole("heading", { name: "Batch saved" })).toBeFocused();
    await expect(factValue(f.result, "Crew labor")).toHaveText(FEES_NO_RATE);
    await checkPageState(page);

    await saveReference(page, f);
    await expect(factValue(f.result, "Crew labor")).toHaveText(FEES_NO_CREW);
    await checkPageState(page);

    await setRate(20);
    await saveReference(page, f, "4", "7.7");
    await expect(factValue(f.result, "Crew labor")).toHaveText(LABOR_AT_20);
    const numbers = await batchNumbersInEntryOrder();
    expect(numbers).toHaveLength(3);
    const listed = [];
    for (const number of numbers) listed.push(await factValue(crewLine(batchItem(page, number)), "Crew labor").textContent());
    expect(listed).toEqual([FEES_NO_RATE, FEES_NO_CREW, LABOR_AT_20]);
    await checkPageState(page);
  });
});
