import { expect, test, type Locator, type Page } from "@playwright/test";
import { insertLocation, query, RAW_TOM_ID, resetTestData, seedInvoiceFixture } from "../db";
import { checkPageState } from "./a11y";
import { expectNoSidewaysScroll, openToday, section, setLook, TEXT_SIZES, WIDTHS } from "./home-page";
import * as invoices from "./invoices-page";
import * as production from "./production-page";
import * as receiving from "./receiving-page";
import { OPERATOR_STATE } from "./states";

// A lot's location picked as it is entered (docs/specs/lot-location-at-entry): the optional Location select on
// Receiving, Production, and the invoice review. Every location, name, and figure is made up.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

const LOCATION_LABEL = "Location (optional)";
const NO_LOCATION_YET = "No location yet";
const LONG_LOCATION = "Overflowblastfreezerholdingareabackdocks";
const RELOAD = "That location doesn't exist. Reload to see the latest locations.";
// A well-formed id that no location has, and a value that is not an id at all (AC-0021).
const FORGED_VALUES = ["9f1c2a9e-0b7d-4c2e-9a51-3d8e7f40b2c6", "not-an-id"];
// Inserted out of order and in mixed case, so the list's order is the select's own (AC-0013).
const NAMES_AS_INSERTED = ["freezer", "Cooler A", "back dock"];
const NAMES_IN_ORDER = ["back dock", "Cooler A", "freezer"];
const RAW_GROUP = "RAW-TOM Turkey Drums TOM (raw)";

// Tab's stops with the Location select put just before `before`.
const withSelect = (stops: readonly string[], select: string, before: string): string[] => {
  const at = stops.indexOf(before);
  expect(at, `${before} is a stop`).toBeGreaterThan(-1);
  return [...stops.slice(0, at), select, ...stops.slice(at)];
};

async function optionTexts(select: Locator): Promise<string[]> {
  return (await select.locator("option").allTextContents()).map((text) => text.trim());
}

// The value of the option named `label` is set to `value` in the page, then that option is chosen, so the form
// holds and posts a value the page's location list does not (AC-0021).
async function chooseForged(select: Locator, label: string, value: string): Promise<void> {
  await select
    .locator("option")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .evaluate((option, forged) => {
      (option as HTMLOptionElement).value = forged;
    }, value);
  await select.selectOption({ label });
  await expect(select).toHaveValue(value);
}

async function moveCount(): Promise<number> {
  const [row] = await query<{ n: number }>("select count(*)::int as n from public.lot_moves");
  return Number(row?.n);
}

// Where each lot is now, by its kind and id.
async function placed(): Promise<Array<{ kind: string; stock_id: string; location: string }>> {
  return query("select kind, stock_id::text as stock_id, location from public.v_lot_locations order by kind, stock_id");
}

// The labels of the first facts list in `scope`, in order.
async function factLabels(scope: Locator): Promise<string[]> {
  return (await scope.locator("dl").first().locator("dt").allTextContents()).map((text) => text.trim());
}

interface Measured {
  text: string;
  lines: number;
  spill: number;
  inside: boolean;
  outside: string[];
}

// The element against its own box (how many line boxes its text takes, how far it overflows, whether its text lies
// inside it) and against each ancestor up to the page's main area or the dialog (`outside` lists those its box runs
// past, so none can cut it off; a `display: contents` ancestor has no box and is skipped), then against the viewport,
// since a modal dialog sits in the top layer, where running past the edge cuts it off without a sideways scroll.
async function measure(element: Locator): Promise<Measured> {
  return element.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const within = (outer: DOMRect) => box.left >= outer.left - 0.5 && box.right <= outer.right + 0.5;
    const outside: string[] = [];
    for (let up = node.parentElement; up; up = up.parentElement) {
      if (getComputedStyle(up).display !== "contents" && !within(up.getBoundingClientRect())) {
        outside.push(up.tagName.toLowerCase());
      }
      if (up.matches("main, dialog, [role='dialog']")) break;
    }
    if (box.left < -0.5 || box.right > document.documentElement.clientWidth + 0.5) outside.push("viewport");
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
    return {
      text: (node.textContent ?? "").trim(),
      lines: new Set(rects.map((rect) => Math.round(rect.top))).size,
      spill: node.scrollWidth - node.clientWidth,
      inside:
        rects.length > 0 &&
        Math.min(...rects.map((rect) => rect.left)) >= box.left - 0.5 &&
        Math.max(...rects.map((rect) => rect.right)) <= box.right + 0.5,
      outside,
    };
  });
}

// AC-0025: at each width and text size, the long name shows whole inside its element, and at 390 px it wraps.
async function expectLongNameWraps(page: Page, value: Locator, what: string): Promise<void> {
  for (const width of WIDTHS) {
    for (const px of TEXT_SIZES) {
      await setLook(page, width, px);
      const at = `${what} at ${width} px with ${px} px text`;
      const found = await measure(value);
      expect(found.text, at).toBe(LONG_LOCATION);
      expect(found.spill, at).toBeLessThanOrEqual(1);
      expect(found.inside, at).toBe(true);
      expect(found.outside, at).toEqual([]);
      if (width === 390) expect(found.lines, at).toBeGreaterThan(1);
      await expectNoSidewaysScroll(page);
    }
  }
}

// AC-0024: at each width and text size, the select's box lies inside the form's.
async function expectSelectInsideForm(page: Page, select: Locator, form: Locator, what: string): Promise<void> {
  for (const width of WIDTHS) {
    for (const px of TEXT_SIZES) {
      await setLook(page, width, px);
      const at = `${what} at ${width} px with ${px} px text`;
      const [inner, outer] = [await select.boundingBox(), await form.boundingBox()];
      expect(inner && outer, at).toBeTruthy();
      expect(inner!.x, at).toBeGreaterThanOrEqual(outer!.x - 0.5);
      expect(inner!.x + inner!.width, at).toBeLessThanOrEqual(outer!.x + outer!.width + 0.5);
      await expectNoSidewaysScroll(page);
    }
  }
}

// ---- Receiving ----

test.describe("Receiving", () => {
  const select = (page: Page) => page.locator("select#location");
  const form = (page: Page) => page.getByRole("form", { name: receiving.RECEIVING_FORM });

  async function fillAll(f: receiving.Fields, weight = "500"): Promise<void> {
    await receiving.fillReceipt(f, { weight, cost: "1.68" });
    await f.notes.fill("kept note");
  }

  test("AC-0012: with no location, the New receipt form's Tab stops are the base's and no Location field shows", async ({
    page,
  }) => {
    await receiving.openForm(page);
    await expect(page.getByLabel(LOCATION_LABEL)).toHaveCount(0);
    expect(await checkPageState(page)).toEqual(receiving.FORM_CONTROLS);
  });

  test("AC-0013, AC-0014, AC-0023: the Location select lists No location yet, then the locations by name, and Tab reaches it after Notes", async ({
    page,
  }) => {
    for (const name of NAMES_AS_INSERTED) await insertLocation(name);
    await receiving.openForm(page);
    await expect(page.getByLabel(LOCATION_LABEL, { exact: true })).toHaveCount(1);
    await expect(page.getByLabel(LOCATION_LABEL, { exact: true })).toHaveId("location");
    expect(await optionTexts(select(page))).toEqual([NO_LOCATION_YET, ...NAMES_IN_ORDER]);
    await expect(select(page)).toHaveValue("");
    expect(await checkPageState(page)).toEqual(withSelect(receiving.FORM_CONTROLS, "select #location", "button Save"));
  });

  test("AC-0015, AC-0016, AC-0017, AC-0019, AC-0023: a receipt saved at Cooler A is at Cooler A on Today, its result names it, and the select goes back", async ({
    page,
  }) => {
    const cooler = await insertLocation("Cooler A");
    const f = await receiving.openForm(page);
    await fillAll(f);
    await select(page).selectOption({ label: "Cooler A" });
    await f.save.click();

    await expect(f.result.getByRole("heading", { name: "Receipt saved" })).toBeVisible();
    expect((await factLabels(f.result)).slice(-2)).toEqual(["Cost per lb", "Location"]);
    await expect(receiving.factValue(f.result, "Location")).toHaveText("Cooler A");
    await expect(select(page)).toHaveValue("");
    await expect(select(page).locator("option:checked")).toHaveText(NO_LOCATION_YET);
    const [lot] = await query<{ id: string; lot_number: string }>("select id::text as id, lot_number from lots");
    expect(await placed()).toEqual([{ kind: "raw", stock_id: lot!.id, location: "Cooler A" }]);
    const [move] = await query<{ to_location_id: string }>("select to_location_id::text from lot_moves");
    expect(move?.to_location_id).toBe(cooler);
    await checkPageState(page);

    await openToday(page);
    const stockByLot = section(page, "Stock by lot");
    const line = stockByLot
      .getByRole("list", { name: RAW_GROUP, exact: true })
      .getByRole("listitem")
      .filter({ has: page.locator("dd", { hasText: new RegExp(`^${lot!.lot_number}$`) }) });
    await expect(receiving.factValue(line, "Location")).toHaveText("Cooler A");
    await expect(
      stockByLot
        .getByRole("heading", { level: 3, name: RAW_GROUP, exact: true })
        .locator("xpath=following-sibling::p[1]"),
    ).toHaveText("Cooler A: 500 lbs");
  });

  test("AC-0018, AC-0031: with a location loaded, a receipt saved with No location yet is saved and writes no move", async ({
    page,
  }) => {
    await insertLocation("Cooler A");
    const f = await receiving.openForm(page);
    await fillAll(f);
    await f.save.click();
    await expect(f.result.getByRole("heading", { name: "Receipt saved" })).toBeVisible();
    expect(await factLabels(f.result)).not.toContain("Location");
    expect(await receiving.lotCount()).toBe(1);
    expect(await moveCount()).toBe(0);
  });

  test("AC-0020: a save refused by the form's rules or by the database keeps the chosen location", async ({ page }) => {
    const cooler = await insertLocation("Cooler A");
    const f = await receiving.openForm(page);
    await fillAll(f, "");
    await select(page).selectOption({ label: "Cooler A" });
    await f.save.click();
    await expect(page.locator("#weight-error")).toBeVisible();
    await expect(select(page)).toHaveValue(cooler);

    await f.weight.fill("500");
    await query("update products set active = false where id = $1", [RAW_TOM_ID]);
    await f.save.click();
    await expect(f.message).toHaveText(`${receiving.NOT_SAVED} This product is no longer active.`);
    await expect(select(page)).toHaveValue(cooler);
    expect(await receiving.lotCount()).toBe(0);
  });

  test("AC-0021, AC-0032: a location value the list does not hold is refused, writes nothing, and every field keeps its value", async ({
    page,
  }) => {
    await insertLocation("Cooler A");
    for (const forged of FORGED_VALUES) {
      const f = await receiving.openForm(page);
      await fillAll(f);
      await chooseForged(select(page), "Cooler A", forged);
      const typed = await receiving.readValues(f);
      await f.save.click();
      await expect(f.message).toHaveText(`${receiving.NOT_SAVED} ${RELOAD}`);
      expect(await receiving.readValues(f), forged).toEqual(typed);
      await expect(select(page)).toHaveValue(forged);
      expect(await receiving.lotCount(), forged).toBe(0);
      expect(await moveCount(), forged).toBe(0);
    }
  });

  test("AC-0024, AC-0025: the 40-letter location stays inside the form, and Receipt saved shows it whole", async ({
    page,
  }) => {
    await insertLocation(LONG_LOCATION);
    const f = await receiving.openForm(page);
    await expectSelectInsideForm(page, select(page), form(page), "Location select");
    await fillAll(f);
    await select(page).selectOption({ label: LONG_LOCATION });
    await expectSelectInsideForm(page, select(page), form(page), "Location select with the long name chosen");
    await setLook(page, 1280, 16);
    await f.save.click();
    await expect(f.result.getByRole("heading", { name: "Receipt saved" })).toBeVisible();
    await expectLongNameWraps(page, receiving.factValue(f.result, "Location"), "Receipt saved's Location");
  });
});

// ---- Production ----

test.describe("Production", () => {
  const select = (page: Page) => page.locator("select#location");
  const form = (page: Page) => page.getByRole("form", { name: "New batch" });

  async function fillAll(f: production.Fields, raw = "2000"): Promise<void> {
    await production.fillBatch(f, { raw, notes: "kept note" });
    await f.crewSize.fill("3");
    await f.crewHours.fill("6");
  }

  async function readAll(page: Page, f: production.Fields): Promise<Record<string, string>> {
    return {
      ...(await production.readValues(f)),
      crewSize: await f.crewSize.inputValue(),
      crewHours: await f.crewHours.inputValue(),
      location: await select(page).inputValue(),
    };
  }

  async function openCheck(page: Page, f: production.Fields): Promise<Locator> {
    await f.save.click();
    const dialog = production.checkDialog(page);
    await expect(dialog).toBeVisible();
    return dialog;
  }

  test("AC-0012, AC-0033: with no location, the batch form's Tab stops are the base's, and the check step has no Location row", async ({
    page,
  }) => {
    await production.seed502Fixture();
    await production.openForm(page);
    await expect(page.getByLabel(LOCATION_LABEL)).toHaveCount(0);
    expect(await checkPageState(page)).toEqual(production.FORM_CONTROLS);
    const f = production.fields(page);
    await fillAll(f);
    const dialog = await openCheck(page, f);
    expect(await factLabels(dialog)).not.toContain("Location");
  });

  test("AC-0013, AC-0014: the Location select lists No location yet, then the locations by name, and Tab reaches it after Crew hours", async ({
    page,
  }) => {
    for (const name of NAMES_AS_INSERTED) await insertLocation(name);
    await production.openForm(page);
    await expect(page.getByLabel(LOCATION_LABEL, { exact: true })).toHaveCount(1);
    await expect(page.getByLabel(LOCATION_LABEL, { exact: true })).toHaveId("location");
    expect(await optionTexts(select(page))).toEqual([NO_LOCATION_YET, ...NAMES_IN_ORDER]);
    await expect(select(page)).toHaveValue("");
    expect(await checkPageState(page)).toEqual(withSelect(production.FORM_CONTROLS, "select #location", "button Save"));
    expect(withSelect(production.FORM_CONTROLS, "select #location", "button Save").at(-3)).toBe("input #crew-hours");
  });

  test("AC-0034, AC-0023: the check step lists Location after Crew, with the chosen name or No location yet", async ({
    page,
  }) => {
    await production.seed502Fixture();
    await insertLocation("Cooler A");
    const f = await production.openForm(page);
    await fillAll(f);
    let dialog = await openCheck(page, f);
    expect((await factLabels(dialog)).slice(-2)).toEqual(["Crew", "Location"]);
    await expect(receiving.factValue(dialog, "Location")).toHaveText(NO_LOCATION_YET);
    await dialog.getByRole("button", { name: "Go back" }).click();
    await expect(dialog).toHaveCount(0);

    await select(page).selectOption({ label: "Cooler A" });
    dialog = await openCheck(page, f);
    await expect(receiving.factValue(dialog, "Location")).toHaveText("Cooler A");
    expect(await checkPageState(page)).toEqual(production.CHECK_CONTROLS);
  });

  test("AC-0015, AC-0017, AC-0019, AC-0023: a batch saved at Cooler A puts its finished lot there, its result names it, and the select goes back", async ({
    page,
  }) => {
    await production.seed502Fixture();
    await insertLocation("Cooler A");
    const f = await production.openForm(page, production.BATCH_URL);
    await fillAll(f);
    await select(page).selectOption({ label: "Cooler A" });
    await production.saveThrough(page, f);

    await expect(f.result.getByRole("heading", { name: "Batch saved" })).toBeVisible();
    expect((await factLabels(f.result)).slice(-2)).toEqual(["Cost per finished lb", "Location"]);
    await expect(receiving.factValue(f.result, "Location")).toHaveText("Cooler A");
    await expect(select(page)).toHaveValue("");
    await expect(select(page).locator("option:checked")).toHaveText(NO_LOCATION_YET);
    const [finished] = await query<{ id: string }>("select id::text as id from finished_goods");
    expect(await placed()).toEqual([{ kind: "finished", stock_id: finished!.id, location: "Cooler A" }]);
    await checkPageState(page);
  });

  test("AC-0018, AC-0031: with a location loaded, a batch saved with No location yet is saved and writes no move", async ({
    page,
  }) => {
    await production.seed502Fixture();
    await insertLocation("Cooler A");
    const f = await production.openForm(page, production.BATCH_URL);
    await fillAll(f);
    await production.saveThrough(page, f);
    await expect(f.result.getByRole("heading", { name: "Batch saved" })).toBeVisible();
    expect(await factLabels(f.result)).not.toContain("Location");
    expect(await production.batchCount()).toBe(1);
    expect(await moveCount()).toBe(0);
  });

  test("AC-0020: a save refused by the form's rules or by the database keeps the chosen location", async ({ page }) => {
    await production.seed502Fixture();
    const cooler = await insertLocation("Cooler A");
    const f = await production.openForm(page, production.BATCH_URL);
    await fillAll(f, "");
    await select(page).selectOption({ label: "Cooler A" });
    await f.save.click();
    await expect(page.locator("#raw-lbs-error")).toBeVisible();
    await expect(select(page)).toHaveValue(cooler);

    await f.raw.fill("9000");
    await production.saveThrough(page, f);
    await expect(f.message).toHaveText(new RegExp(`^${production.NOT_SAVED} Only 8,000 lbs of raw on hand`));
    await expect(select(page)).toHaveValue(cooler);
    expect(await production.batchCount()).toBe(0);
  });

  test("AC-0021, AC-0032: a location value the list does not hold is refused, writes nothing, and every field keeps its value", async ({
    page,
  }) => {
    await production.seed502Fixture();
    await insertLocation("Cooler A");
    for (const forged of FORGED_VALUES) {
      const f = await production.openForm(page, production.BATCH_URL);
      await fillAll(f);
      await chooseForged(select(page), "Cooler A", forged);
      const typed = await readAll(page, f);
      await production.saveThrough(page, f);
      await expect(f.message).toHaveText(`${production.NOT_SAVED} ${RELOAD}`);
      expect(await readAll(page, f), forged).toEqual(typed);
      expect(await production.batchCount(), forged).toBe(0);
      expect(await moveCount(), forged).toBe(0);
    }
  });

  test("AC-0024, AC-0025: the 40-letter location stays inside the form, and the check step and the batch result show it whole", async ({
    page,
  }) => {
    await production.seed502Fixture();
    await insertLocation(LONG_LOCATION);
    const f = await production.openForm(page, production.BATCH_URL);
    await expectSelectInsideForm(page, select(page), form(page), "Location select");
    await fillAll(f);
    await select(page).selectOption({ label: LONG_LOCATION });
    await expectSelectInsideForm(page, select(page), form(page), "Location select with the long name chosen");
    await setLook(page, 1280, 16);
    const dialog = await openCheck(page, f);
    await expectLongNameWraps(page, receiving.factValue(dialog, "Location"), "the check step's Location row");
    await setLook(page, 1280, 16);
    await dialog.getByRole("button", { name: "Save batch" }).click();
    await expect(f.result.getByRole("heading", { name: "Batch saved" })).toBeVisible();
    await expectLongNameWraps(page, receiving.factValue(f.result, "Location"), "the batch result's Location");
  });
});

// ---- The invoice review ----

test.describe("invoice review", () => {
  const select = (page: Page) => page.locator("select#draft-location");
  const form = (page: Page) => page.getByRole("form", { name: "Lines" });

  // A waiting draft of three RAW-TOM lines, each 5,000 lbs at 1.68 received 2026-10-01.
  async function threeLineDraft(): Promise<string> {
    await seedInvoiceFixture();
    return invoices.seedDraft({ words: ["TKY DRUMS ONE", "TKY DRUMS TWO", "TKY DRUMS THREE"] });
  }

  // Lines 1 and 3 ticked, line 2 not.
  async function openTwoTicked(page: Page, id: string): Promise<invoices.Review> {
    const r = await invoices.openReview(page, id);
    await r.line(2).tick.uncheck();
    return r;
  }

  const savedLotIds = async (): Promise<string[]> =>
    (await query<{ id: string }>("select id::text as id from lots order by id")).map((row) => row.id);

  test("AC-0012: with no location, the review's Tab stops are the base's and no Location field shows", async ({
    page,
  }) => {
    const id = await threeLineDraft();
    await invoices.openReview(page, id);
    await expect(page.getByLabel(LOCATION_LABEL)).toHaveCount(0);
    expect(await checkPageState(page)).toEqual(invoices.reviewControls(3));
  });

  test("AC-0013, AC-0014, AC-0023: the Location select lists No location yet, then the locations by name, and Tab reaches it after the last line", async ({
    page,
  }) => {
    const id = await threeLineDraft();
    for (const name of NAMES_AS_INSERTED) await insertLocation(name);
    await invoices.openReview(page, id);
    await expect(page.getByLabel(LOCATION_LABEL, { exact: true })).toHaveCount(1);
    await expect(page.getByLabel(LOCATION_LABEL, { exact: true })).toHaveId("draft-location");
    expect(await optionTexts(select(page))).toEqual([NO_LOCATION_YET, ...NAMES_IN_ORDER]);
    await expect(select(page)).toHaveValue("");
    const stops = withSelect(invoices.reviewControls(3), "select #draft-location", "button Save receipts");
    expect(stops[stops.indexOf("select #draft-location") - 1]).toBe("input #line-3-date");
    expect(await checkPageState(page)).toEqual(stops);
  });

  test("AC-0015, AC-0017, AC-0023: receipts saved at Cooler A put each ticked line's lot there, and Saved receipts names it once, before the lot cards", async ({
    page,
  }) => {
    const id = await threeLineDraft();
    await insertLocation("Cooler A");
    const r = await openTwoTicked(page, id);
    await select(page).selectOption({ label: "Cooler A" });
    await r.save.click();

    await expect(r.result).toHaveText("Saved 2 receipts.");
    const location = r.details.locator("dt").filter({ hasText: /^Location$/ });
    await expect(location).toHaveCount(1);
    await expect(r.details.locator("li dt").filter({ hasText: /^Location$/ })).toHaveCount(0);
    await expect(receiving.factValue(r.details, "Location")).toHaveText("Cooler A");
    const before = await location.evaluate((node) => {
      const list = node.closest("section")!.querySelector("ul")!;
      return Boolean(node.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(before, "the Location fact comes before the lot cards").toBe(true);
    const lots = await savedLotIds();
    expect(lots).toHaveLength(2);
    expect(await placed()).toEqual(lots.map((lot) => ({ kind: "raw", stock_id: lot, location: "Cooler A" })));
    await checkPageState(page);
  });

  test("AC-0018, AC-0031: with a location loaded, receipts saved with No location yet are saved and write no move", async ({
    page,
  }) => {
    const id = await threeLineDraft();
    await insertLocation("Cooler A");
    const r = await openTwoTicked(page, id);
    await r.save.click();
    await expect(r.result).toHaveText("Saved 2 receipts.");
    await expect(r.details.locator("dt").filter({ hasText: /^Location$/ })).toHaveCount(0);
    expect(await invoices.lotCount()).toBe(2);
    expect(await moveCount()).toBe(0);
  });

  test("AC-0020: a save refused by the review's rules or by the database keeps the chosen location", async ({ page }) => {
    const id = await threeLineDraft();
    const cooler = await insertLocation("Cooler A");
    const r = await invoices.openReview(page, id);
    for (const n of [1, 2, 3]) await r.line(n).tick.uncheck();
    await select(page).selectOption({ label: "Cooler A" });
    await r.save.click();
    await expect(r.message).toHaveText("Tick at least one line to save.");
    await expect(select(page)).toHaveValue(cooler);

    for (const n of [1, 3]) await r.line(n).tick.check();
    await query("update products set active = false where id = $1", [RAW_TOM_ID]);
    await r.save.click();
    await expect(r.message).toHaveText(`${invoices.NOT_SAVED} Line 1: This product is no longer active.`);
    await expect(select(page)).toHaveValue(cooler);
    expect(await invoices.lotCount()).toBe(0);
  });

  test("AC-0021, AC-0032: a location value the list does not hold is refused, writes nothing, and every field keeps its value", async ({
    page,
  }) => {
    const id = await threeLineDraft();
    await insertLocation("Cooler A");
    for (const forged of FORGED_VALUES) {
      const r = await openTwoTicked(page, id);
      await chooseForged(select(page), "Cooler A", forged);
      const typed = await invoices.reviewValues(r, 3);
      await r.save.click();
      await expect(r.message).toHaveText(`${invoices.NOT_SAVED} ${RELOAD}`);
      expect(await invoices.reviewValues(r, 3), forged).toEqual(typed);
      await expect(select(page)).toHaveValue(forged);
      expect(await invoices.lotCount(), forged).toBe(0);
      expect(await moveCount(), forged).toBe(0);
      expect(await invoices.draftStatus(id), forged).toBe("pending");
    }
  });

  test("AC-0024, AC-0025: the 40-letter location stays inside the form, and Saved receipts shows it whole", async ({
    page,
  }) => {
    const id = await threeLineDraft();
    await insertLocation(LONG_LOCATION);
    const r = await openTwoTicked(page, id);
    await expectSelectInsideForm(page, select(page), form(page), "Location select");
    await select(page).selectOption({ label: LONG_LOCATION });
    await expectSelectInsideForm(page, select(page), form(page), "Location select with the long name chosen");
    await setLook(page, 1280, 16);
    await r.save.click();
    await expect(r.result).toHaveText("Saved 2 receipts.");
    await expectLongNameWraps(page, receiving.factValue(r.details, "Location"), "Saved receipts' Location");
  });
});
