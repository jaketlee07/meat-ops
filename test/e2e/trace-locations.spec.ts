import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  adjustCall,
  callAsOperator,
  idOf,
  insertLocation,
  moveCall,
  type OpCall,
  query,
  RAW_TOM_ID,
  receiveCall,
  resetTestData,
  saleFixture,
  VENDOR_ID,
  voidReceiptCall,
} from "../db";
import { checkPageState } from "./a11y";
import {
  box,
  boxes,
  expectCards,
  expectEitherFits,
  expectTable,
  expectWhiteCard,
  type RowList,
  withTextSize,
} from "./look-checks";
import { OPERATOR_STATE } from "./states";
import { batchNumberOf, open, TRACE_CONTROLS } from "./trace-page";

// Locations on Trace (docs/specs/trace-lot-location), end to end: a real browser over the production build and
// the local database. Locations are made up and written through pg; lots are placed only through move_lot.

test.use({ storageState: OPERATOR_STATE });

const GRANTED = ["locations", "v_lot_locations"] as const;

// Grants only where the read is missing: a GRANT makes PostgREST reload its schema cache.
async function restoreGrants(): Promise<void> {
  for (const relation of GRANTED) {
    const [row] = await query<{ granted: boolean }>(
      `select has_table_privilege('authenticated', 'public.${relation}', 'select') as granted`,
    );
    if (!row?.granted) await query(`grant select on public.${relation} to authenticated`);
  }
}

test.beforeEach(async () => {
  await resetTestData();
});
test.afterEach(async () => {
  await restoreGrants();
});

const STOCK_HEADING = "Finished stock on hand from this lot";
const PRODUCT = "502 Smoked Turkey Drums Tom";
const NO_LOCATION = "No location yet";
const SIX_FACTS = ["Raw product", "Vendor", "Received", "Weight received", "Cost per lb", "Raw on hand"];
const LONG_NAME = "Overflowblastfreezerholdingareabackdocks";

// The overrides of WCAG 1.4.12, as test/e2e/stock-by-lot.spec.ts sets them.
const TEXT_SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }`;

async function run(call: OpCall): Promise<string> {
  const outcome = await callAsOperator(call);
  if (!outcome.ok) throw new Error(`${call.fn}: ${outcome.error}`);
  return idOf(outcome);
}

// The sale fixture without its sale: lot B holds 1,000 lbs, and batch 1 (4,620 lbs) and batch 2 (770 lbs) are
// on hand from it.
async function seed() {
  const fx = await saleFixture();
  const finishedOf = async (batchId: string) =>
    String((await query<{ id: string }>("select id from finished_goods where batch_id = $1", [batchId]))[0]!.id);
  return {
    ...fx,
    batch1Finished: await finishedOf(fx.batch1Id),
    batch2Finished: await finishedOf(fx.batch2Id),
    batch1Number: await batchNumberOf(fx.batch1Id),
    batch2Number: await batchNumberOf(fx.batch2Id),
  };
}

// AC-0008's case: the 40-letter location holds lot B and batch 1's finished lot.
async function seedLongName() {
  const fx = await seed();
  const long = await insertLocation(LONG_NAME);
  await run(moveCall("raw", fx.lotBId, long));
  await run(moveCall("finished", fx.batch1Finished, long));
  return fx;
}

async function openLot(page: Page, number: string, width = 1280, height = 900): Promise<Locator> {
  await page.setViewportSize({ width, height });
  await open(page, `/trace?lot=${encodeURIComponent(number)}`);
  const section = page.getByRole("region", { name: number, exact: true });
  await expect(section.getByRole("heading", { level: 2, name: number })).toBeVisible();
  return section;
}

// The lot's own facts: the list that is the section's direct child.
function lotFacts(section: Locator): Locator {
  return section.locator(":scope > dl");
}

async function lotFactLabels(section: Locator): Promise<string[]> {
  return lotFacts(section).locator("dt").allTextContents();
}

async function lotFactValue(section: Locator, label: string): Promise<string> {
  const pair = lotFacts(section).locator(":scope > div").filter({ has: section.page().locator(`dt:text-is("${label}")`) });
  return (await pair.locator("dd").textContent()) ?? "";
}

function stockList(section: Locator, located: boolean): RowList {
  const heading = section.locator(`h3:text-is("${STOCK_HEADING}")`);
  const figures = located ? ["Product", "Made", "Lbs on hand", "Location"] : ["Product", "Made", "Lbs on hand"];
  return {
    items: heading.locator("+ ul > li"),
    header: heading.locator("~ div[aria-hidden='true']"),
    names: ["Batch number", ...figures],
    figures,
    numbered: true,
    numeric: ["Lbs on hand"],
  };
}

// Each item's h4 text, then the text of each of its facts (the row reader of test/e2e/trace.spec.ts).
function rowsOf(items: Locator): Promise<string[][]> {
  return items.evaluateAll((nodes) =>
    nodes.map((node) => [
      node.querySelector("h4")?.textContent ?? "",
      ...[...node.querySelectorAll("dd")].map((value) => value.textContent ?? ""),
    ]),
  );
}

// No "Location" label, no "No location yet", and none of the given location names inside the page's main area.
async function expectNoLocationText(page: Page, names: string[]): Promise<void> {
  const main = page.locator("main");
  await expect(main.getByText("Location", { exact: true })).toHaveCount(0);
  await expect(main.getByText(NO_LOCATION, { exact: true })).toHaveCount(0);
  for (const name of names) await expect(main.getByText(name)).toHaveCount(0);
}

// Each cell measured where it renders: whether its text overflows its box (`fits`), whether its text's own rects
// stay inside that box (`textInside`), the ancestors up to the lot's section whose box it runs past (`outside`; a
// `display: contents` ancestor has no box and is skipped, so the list item and the list's overflow-hidden wrapper
// are both compared), and each run of digits, commas, and points that breaks across lines (`split`).
async function measureValues(cells: Locator) {
  return cells.evaluateAll((nodes) =>
    nodes.map((cell) => {
      const own = cell.getBoundingClientRect();
      const within = (inner: DOMRect, outer: DOMRect) => inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5;
      const range = document.createRange();
      range.selectNodeContents(cell);
      const rects = [...range.getClientRects()];
      const outside: string[] = [];
      for (let up = cell.parentElement; up; up = up.parentElement) {
        if (getComputedStyle(up).display !== "contents" && !within(own, up.getBoundingClientRect())) {
          outside.push(up.tagName.toLowerCase());
        }
        if (up.matches("section[aria-labelledby='lot-trace-heading']")) break;
      }
      const split: string[] = [];
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node as Text;
        for (const figure of text.data.matchAll(/\d[\d.,]*\d|\d/g)) {
          const part = document.createRange();
          part.setStart(text, figure.index);
          part.setEnd(text, figure.index + figure[0].length);
          if (new Set([...part.getClientRects()].map((rect) => Math.round(rect.top))).size > 1) split.push(figure[0]);
        }
      }
      return {
        text: (cell.textContent ?? "").trim(),
        fits: cell.scrollWidth <= cell.clientWidth,
        textInside: rects.length > 0 && rects.every((rect) => within(rect, own)),
        outside,
        split,
      };
    }),
  );
}

// The Location values in the section, in page order: the lot's own, then each finished lot's.
function locationValues(section: Locator): Locator {
  return section.locator("dt:text-is('Location') + dd");
}

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll, "the page scrolls sideways").toBeLessThanOrEqual(client);
}

// AC-0018's places: Raw product, Received, and Cost per lb left to right on one row, and Vendor, Weight received,
// and Raw on hand left to right on the row below.
async function expectSixInPlace(section: Locator): Promise<void> {
  const pairs = await lotFacts(section).locator(":scope > div").all();
  const at = new Map<string, { x: number; y: number; height: number }>();
  for (const pair of pairs) at.set((await pair.locator("dt").textContent()) ?? "", await box(pair));
  const row = (labels: string[]) => labels.map((label) => at.get(label)!);
  const first = row(["Raw product", "Received", "Cost per lb"]);
  const second = row(["Vendor", "Weight received", "Raw on hand"]);
  for (const line of [first, second]) {
    expect(new Set(line.map((pair) => Math.round(pair.y))).size, "one top edge").toBe(1);
    expect(line[0]!.x < line[1]!.x && line[1]!.x < line[2]!.x, "left to right").toBe(true);
  }
  expect(second[0]!.y, "the second row below the first").toBeGreaterThanOrEqual(first[0]!.y + first[0]!.height - 1);
  second.forEach((pair, index) => expect(Math.abs(pair.x - first[index]!.x), `column ${index}`).toBeLessThanOrEqual(1));
}

test.describe("with no location loaded", () => {
  test("AC-0001: lot B's trace shows no location text, and at 600 px its finished stock is the four-column table", async ({
    page,
  }) => {
    const fx = await seed();
    const section = await openLot(page, fx.lotBNumber, 600, 900);
    await expectNoLocationText(page, []);
    expect(await lotFactLabels(section)).toEqual(SIX_FACTS);
    await expectTable(stockList(section, false), 2);
  });
});

test.describe("the raw lot", () => {
  test("AC-0002: lot B's facts end with Location, its latest move's location", async ({ page }) => {
    const fx = await seed();
    const coolerA = await insertLocation("Cooler A");
    const freezer = await insertLocation("Freezer");
    await run(moveCall("raw", fx.lotBId, coolerA));
    await run(moveCall("raw", fx.lotBId, freezer));
    const section = await openLot(page, fx.lotBNumber);
    expect(await lotFactLabels(section)).toEqual([...SIX_FACTS, "Location"]);
    expect(await lotFactValue(section, "Location")).toBe("Freezer");
  });

  test("AC-0003: with a location loaded, an unmoved lot with lbs left reads No location yet", async ({ page }) => {
    const fx = await seed();
    await insertLocation("Cooler A");
    const section = await openLot(page, fx.lotBNumber);
    expect(await lotFactLabels(section)).toEqual([...SIX_FACTS, "Location"]);
    expect(await lotFactValue(section, "Location")).toBe(NO_LOCATION);
  });

  test("AC-0004: a moved lot with no lbs left, emptied or voided, shows no Location fact", async ({ page }) => {
    const coolerA = await insertLocation("Cooler A");
    const emptied = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.9, "2026-10-09"));
    await run(moveCall("raw", emptied, coolerA));
    await run(adjustCall(emptied, 0));
    const voided = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 200, 1.9, "2026-10-10"));
    await run(moveCall("raw", voided, coolerA));
    await run(voidReceiptCall(voided));
    for (const id of [emptied, voided]) {
      const [lot] = await query<{ lot_number: string; remaining_lbs: string }>(
        "select lot_number, remaining_lbs from lots where id = $1",
        [id],
      );
      expect(Number(lot!.remaining_lbs)).toBe(0);
      const [row] = await query<{ location: string }>("select location from v_lot_locations where stock_id = $1", [id]);
      expect(row?.location, "the view still names its location").toBe("Cooler A");
      const section = await openLot(page, lot!.lot_number);
      expect(await lotFactLabels(section)).toEqual(SIX_FACTS);
    }
  });
});

test.describe("finished stock on hand", () => {
  test("AC-0005: each finished lot shows its Location after Lbs on hand, or No location yet", async ({ page }) => {
    const fx = await seed();
    const coolerA = await insertLocation("Cooler A");
    await run(moveCall("finished", fx.batch1Finished, coolerA));
    const section = await openLot(page, fx.lotBNumber);
    const list = stockList(section, true);
    expect(await rowsOf(list.items)).toEqual([
      [fx.batch1Number, PRODUCT, "Oct 6, 2026", "4,620 lbs", "Cooler A"],
      [fx.batch2Number, PRODUCT, "Oct 7, 2026", "770 lbs", NO_LOCATION],
    ]);
    for (const item of await list.items.all()) {
      expect(await item.locator("dt").allTextContents()).toEqual(["Product", "Made", "Lbs on hand", "Location"]);
    }
  });

  test("AC-0006: at 1280 px the finished stock is the five-column table", async ({ page }) => {
    const fx = await seed();
    const coolerA = await insertLocation("Cooler A");
    await run(moveCall("finished", fx.batch1Finished, coolerA));
    const section = await openLot(page, fx.lotBNumber, 1280, 900);
    await expectTable(stockList(section, true), 2);
  });
});

test.describe("other results", () => {
  test("AC-0007: a sale's trace and the raw lot finder show no location text", async ({ page }) => {
    await saleFixture({ sale: true });
    const coolerA = await insertLocation("Cooler A");
    const lots = await query<{ id: string }>("select id from lots where remaining_lbs > 0 and voided_at is null");
    const finished = await query<{ id: string }>("select id from finished_goods where lbs_remaining > 0");
    expect(lots.length + finished.length, "stock to place").toBeGreaterThan(0);
    for (const { id } of lots) await run(moveCall("raw", id, coolerA));
    for (const { id } of finished) await run(moveCall("finished", id, coolerA));

    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, "/trace?sale=S-5000");
    await expect(page.getByRole("region", { name: "S-5000", exact: true })).toBeVisible();
    await expectNoLocationText(page, ["Cooler A"]);

    await open(page, "/trace?raw=RAW-TOM");
    await expect(page.locator("main [data-result-focus]")).toBeVisible();
    await expect(page.locator("main ul > li").first()).toBeVisible();
    await expectNoLocationText(page, ["Cooler A"]);
  });
});

test.describe("layout and page state", () => {
  for (const width of [390, 1024, 1280]) {
    for (const px of [16, 20]) {
      test(`AC-0008, AC-0009: at ${width} px and ${px} px text a 40-letter location shows whole and the page does not scroll sideways`, async ({
        page,
      }) => {
        const fx = await seedLongName();
        const section = await openLot(page, fx.lotBNumber, width, 900);
        await withTextSize(page, width, 900, px);
        const measured = await measureValues(locationValues(section));
        // Lot B, batch 1's finished lot, and batch 2's, which has none.
        expect(measured.map((one) => one.text)).toEqual([LONG_NAME, LONG_NAME, NO_LOCATION]);
        expect(measured.filter((one) => !one.fits || !one.textInside || one.outside.length > 0)).toEqual([]);
        await expectNoSidewaysScroll(page);
      });
    }
  }

  test("AC-0018: at 1280 px the lot facts run in three columns, with or without Location", async ({ page }) => {
    // AC-0008's case: seven pairs in three columns, every value whole inside the card.
    const fx = await seedLongName();
    let section = await openLot(page, fx.lotBNumber, 1280, 900);
    expect(await lotFactLabels(section)).toEqual([...SIX_FACTS, "Location"]);
    const pairs = await boxes(lotFacts(section).locator(":scope > div"));
    expect(new Set(pairs.map((pair) => Math.round(pair.x))).size, "three columns").toBe(3);
    // Each value against its own box, the card (the facts list), and the section.
    const values = await measureValues(lotFacts(section).locator("dd"));
    expect(values).toHaveLength(7);
    expect(values.filter((one) => !one.fits || !one.textInside || one.outside.length > 0)).toEqual([]);
    // The seventh pair leaves the six where the six-pair form puts them.
    await expectSixInPlace(section);

    // With no row in locations: the six-pair form.
    await resetTestData();
    const plain = await seed();
    section = await openLot(page, plain.lotBNumber, 1280, 900);
    expect(await lotFactLabels(section)).toEqual(SIX_FACTS);
    await expectSixInPlace(section);

    // With a location loaded and lot B emptied: no Location fact, the same places.
    await insertLocation("Cooler A");
    await run(adjustCall(plain.lotBId, 0));
    section = await openLot(page, plain.lotBNumber, 1280, 900);
    expect(await lotFactLabels(section)).toEqual(SIX_FACTS);
    await expectSixInPlace(section);
  });

  test("AC-0010, AC-0011: with text spacing raised, at 1280 px and at the narrowest table, each value stays in its cell and no figure splits", async ({
    page,
  }) => {
    const fx = await seedLongName();
    const section = await openLot(page, fx.lotBNumber, 1280, 900);
    await page.addStyleTag({ content: TEXT_SPACING });
    const list = stockList(section, true);
    await expect(list.header).toBeVisible();
    // The narrowest whole-pixel viewport width at which the header line shows, walking down to 320 px.
    let narrowest = 1280;
    while (narrowest > 320) {
      await page.setViewportSize({ width: narrowest - 1, height: 900 });
      if (!(await list.header.isVisible())) break;
      narrowest -= 1;
    }
    expect(narrowest, "the table turns off above 320 px").toBeGreaterThan(320);
    expect(narrowest, "the table shows below 1280 px").toBeLessThan(1280);
    for (const width of [1280, narrowest]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(list.header, `the table at ${width} px`).toBeVisible();
      const found = await measureValues(list.items.locator(":scope > h4, :scope > dl dd"));
      // Two items, each a batch number and four values.
      expect(found, `cells at ${width} px`).toHaveLength(10);
      expect(
        found.filter((one) => !one.fits || !one.textInside || one.outside.length > 0).map((one) => one.text),
        `cells past their box, their row, or the list at ${width} px`,
      ).toEqual([]);
      expect(found.flatMap((one) => one.split), `figures split at ${width} px`).toEqual([]);
    }
  });

  for (const width of [390, 600]) {
    test(`at ${width} px with a location loaded, each finished lot is a card with its labels beside its values`, async ({
      page,
    }) => {
      const fx = await seedLongName();
      const section = await openLot(page, fx.lotBNumber, width, 900);
      await expectCards(stockList(section, true), 2);
    });
  }

  test("at 1024 px with 20 px text and a location loaded, no figure runs past its cell and a card keeps its labels beside its values", async ({
    page,
  }) => {
    const fx = await seedLongName();
    const section = await openLot(page, fx.lotBNumber, 1024, 900);
    await withTextSize(page, 1024, 900, 20);
    await expectEitherFits(stockList(section, true), 2);
  });

  test("with a location loaded and no finished stock on hand, the empty list keeps its white card at 600 px", async ({
    page,
  }) => {
    const coolerA = await insertLocation("Cooler A");
    const lotId = await run(receiveCall(RAW_TOM_ID, VENDOR_ID, 100, 1.9, "2026-10-09"));
    await run(moveCall("raw", lotId, coolerA));
    const [lot] = await query<{ lot_number: string }>("select lot_number from lots where id = $1", [lotId]);
    const section = await openLot(page, lot!.lot_number, 600, 900);
    expect(await lotFactValue(section, "Location")).toBe("Cooler A");
    const heading = section.locator(`h3:text-is("${STOCK_HEADING}")`);
    await expect(section.getByText("No finished stock from this lot is on hand.", { exact: true })).toBeVisible();
    await expectWhiteCard(heading.locator(".."), "the empty finished stock list");
  });

  test("AC-0012: lot B's trace with its Location fact and located finished stock passes the page-state checks", async ({
    page,
  }) => {
    const fx = await seed();
    const coolerA = await insertLocation("Cooler A");
    await run(moveCall("raw", fx.lotBId, coolerA));
    await run(moveCall("finished", fx.batch1Finished, coolerA));
    const section = await openLot(page, fx.lotBNumber);
    expect(await lotFactValue(section, "Location")).toBe("Cooler A");
    const links = (await section.locator("a").allTextContents()).map((text) => `a ${text.trim()}`);
    expect(await checkPageState(page)).toEqual([...TRACE_CONTROLS, ...links]);
  });
});

test.describe("reads", () => {
  for (const relation of GRANTED) {
    for (const loaded of [false, true]) {
      test(`AC-0013: with select on ${relation} refused and ${loaded ? "a location" : "no location"} loaded, lot B's trace shows Trace's error view`, async ({
        page,
      }) => {
        const fx = await seed();
        if (loaded) await run(moveCall("raw", fx.lotBId, await insertLocation("Cooler A")));
        await query(`revoke select on public.${relation} from authenticated`);
        try {
          await page.setViewportSize({ width: 1280, height: 900 });
          await page.goto(`/trace?lot=${encodeURIComponent(fx.lotBNumber)}`);
          await expect(page.getByRole("heading", { level: 1, name: "Trace" })).toBeVisible();
          await expect(page.getByText("Couldn't load this page.", { exact: true })).toBeVisible();
          await expect(page.getByRole("region", { name: fx.lotBNumber, exact: true })).toHaveCount(0);
          await expect(page.locator("main dl")).toHaveCount(0);
        } finally {
          await query(`grant select on public.${relation} to authenticated`);
        }
      });
    }
  }
});
