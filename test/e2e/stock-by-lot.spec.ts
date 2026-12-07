import { expect, test, type Locator, type Page } from "@playwright/test";
import { query, RAW_CHK_ID, resetTestData, seedInvoiceFixture, VENDOR_ID } from "../db";
import { formatDate } from "../../src/lib/format";
import { checkPageState } from "./a11y";
import { appDate } from "./app-time";
import {
  expectNoSidewaysScroll,
  numberOf,
  openToday,
  produce,
  RAW_TOM_ID,
  receive,
  section,
  sell,
  setLook,
  stockShown,
  TEXT_SIZES,
  WIDTHS,
  worked,
} from "./home-page";
import { OPERATOR_STATE } from "./states";

// "Stock by lot" on Today (docs/specs/stock-by-batch). Data is built through the operations and dated from
// the app's today, as test/e2e/home.spec.ts builds it. Every name and figure is made up.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

const NOTE = "Oldest first, the order batches and sales use stock. It matches the cooler only after a count.";
const NOTHING = "No lot holds stock.";
const USED_NEXT = "Used next";
const DATE_FORM = /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/;

interface LineShown {
  tag: string;
  pairs: Array<[label: string, value: string]>;
}

interface GroupShown {
  heading: string;
  lines: LineShown[];
}

const stockByLot = (page: Page): Locator => section(page, "Stock by lot");

// Each group as its heading and the list that heading names: per line, the text beside the label-and-value
// pairs (the tag, or nothing) and each pair's label and value.
async function groupsShown(page: Page): Promise<GroupShown[]> {
  const region = stockByLot(page);
  const groups: GroupShown[] = [];
  for (const heading of (await region.getByRole("heading", { level: 3 }).allTextContents()).map((text) => text.trim())) {
    const items = region.getByRole("list", { name: heading, exact: true }).getByRole("listitem");
    const lines = await items.evaluateAll((elements) =>
      elements.map((item) => ({
        tag: [...item.children]
          .filter((child) => child.tagName !== "DL")
          .map((child) => (child.textContent ?? "").trim())
          .join(""),
        pairs: [...item.querySelectorAll("dl > div")].map(
          (pair) =>
            [(pair.querySelector("dt")?.textContent ?? "").trim(), (pair.querySelector("dd")?.textContent ?? "").trim()] as [
              string,
              string,
            ],
        ),
      })),
    );
    groups.push({ heading, lines });
  }
  return groups;
}

async function vendorName(): Promise<string> {
  const [row] = await query<{ name: string }>("select name from public.vendors where id = $1", [VENDOR_ID]);
  return String(row?.name);
}

// The products with a row in the view, as "code description", in the order "Stock on hand" lists them.
async function headingsInStockOrder(page: Page): Promise<string[]> {
  const codes = new Set((await query<{ code: string }>("select distinct code from public.v_stock_lots")).map((row) => row.code));
  return (await stockShown(page)).filter((row) => codes.has(row.code)).map((row) => `${row.code} ${row.description}`);
}

// AC-0003's stock: receipts of 1,000 lbs at $1.6800/lb and then 500 lbs at $1.8000/lb of RAW-TOM, and a
// batch of 502 from 400 raw lbs (308 finished lbs at $2.6318/lb). It returns the numbers the lines show.
async function ac0003Stock(): Promise<{ lots: [string, string]; batch: string }> {
  const first = await receive(RAW_TOM_ID, 1000, 1.68);
  const second = await receive(RAW_TOM_ID, 500, 1.8);
  const batch = await produce(400);
  return {
    lots: [await numberOf("lots", first), await numberOf("lots", second)],
    batch: await numberOf("production_batches", batch),
  };
}

// Each value element against the nearest ancestor that has a box of its own (a label-and-value pair is
// `display: contents` in the table look): one line box, no overflow, and inside that ancestor.
async function expectValuesWhole(page: Page, at: string): Promise<number> {
  const found = await stockByLot(page)
    .locator("dl > div")
    .evaluateAll((pairs) =>
      pairs
        .filter((pair) => (pair.querySelector("dt")?.textContent ?? "").trim() !== "Vendor")
        .map((pair) => {
          const value = pair.querySelector("dd")!;
          let holder = value.parentElement!;
          while (getComputedStyle(holder).display === "contents") holder = holder.parentElement!;
          const box = holder.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(value);
          const rects = [...range.getClientRects()];
          return {
            text: (value.textContent ?? "").trim(),
            lines: new Set(rects.map((rect) => Math.round(rect.top))).size,
            spill: value.scrollWidth - value.clientWidth,
            inside:
              rects.length > 0 &&
              Math.min(...rects.map((rect) => rect.left)) >= box.left - 0.5 &&
              Math.max(...rects.map((rect) => rect.right)) <= box.right + 0.5,
          };
        }),
    );
  expect(found.filter((one) => one.lines !== 1 || one.spill > 1 || !one.inside), `values at ${at}`).toEqual([]);
  return found.length;
}

test.describe("what the section lists", () => {
  test("AC-0015, AC-0018, AC-0032: AC-0003's stock shows the note and each line's labelled values as Today formats them", async ({
    page,
  }) => {
    const { lots, batch } = await ac0003Stock();
    const vendor = await vendorName();
    const today = formatDate(appDate());
    expect(today).toMatch(DATE_FORM);
    await openToday(page);

    await expect(stockByLot(page).getByText(NOTE, { exact: true })).toBeVisible();
    expect(await groupsShown(page)).toEqual([
      {
        heading: "502 Smoked Turkey Drums Tom",
        lines: [
          {
            tag: USED_NEXT,
            pairs: [
              ["Batch", batch],
              ["Produced", today],
              ["Lbs left", "308 lbs"],
              ["Cost per lb", "$2.6318/lb"],
              ["Value", "$810.59"],
            ],
          },
        ],
      },
      {
        heading: "RAW-TOM Turkey Drums TOM (raw)",
        lines: [
          {
            tag: USED_NEXT,
            pairs: [
              ["Lot", lots[0]],
              ["Vendor", vendor],
              ["Received", today],
              ["Lbs left", "600 lbs"],
              ["Cost per lb", "$1.6800/lb"],
              ["Value", "$1,008.00"],
            ],
          },
          {
            tag: "",
            pairs: [
              ["Lot", lots[1]],
              ["Vendor", vendor],
              ["Received", today],
              ["Lbs left", "500 lbs"],
              ["Cost per lb", "$1.8000/lb"],
              ["Value", "$900.00"],
            ],
          },
        ],
      },
    ]);
  });

  test("AC-0015: with only finished goods holding stock the note still shows", async ({ page }) => {
    await receive(RAW_TOM_ID, 100, 1.68);
    await produce(100);
    const [kinds] = await query<{ kinds: string }>("select string_agg(distinct kind, ',') as kinds from public.v_stock_lots");
    expect(kinds?.kinds).toBe("finished");
    await openToday(page);
    await expect(stockByLot(page).getByText(NOTE, { exact: true })).toBeVisible();
  });

  test("AC-0016: three products give three groups, headed by code and description, in Stock on hand's order", async ({
    page,
  }) => {
    await seedInvoiceFixture();
    await receive(RAW_CHK_ID, 500, 2.1);
    await receive(RAW_TOM_ID, 1000, 1.68);
    await produce(100);
    await openToday(page);
    const headings = (await groupsShown(page)).map((group) => group.heading);
    expect(headings).toHaveLength(3);
    expect(headings).toEqual(await headingsInStockOrder(page));
  });

  test("AC-0017: 25 lots of one product holding stock are all listed, in draw_rank order", async ({ page }) => {
    // Received dates out of entry order, so the draw order is not the order the lots were entered.
    for (let index = 0; index < 25; index += 1) await receive(RAW_TOM_ID, 10 + index, 1.68, (index * 7) % 25);
    const ranked = await query<{ number: string }>(
      "select number from public.v_stock_lots where product_id = $1 order by draw_rank",
      [RAW_TOM_ID],
    );
    expect(ranked).toHaveLength(25);
    await openToday(page);
    const [group] = await groupsShown(page);
    expect(group?.lines.map((line) => line.pairs[0]?.[1])).toEqual(ranked.map((row) => row.number));
  });

  test("AC-0019: in each group the first line, and no other, carries Used next", async ({ page }) => {
    await receive(RAW_TOM_ID, 1000, 1.68, 2);
    await receive(RAW_TOM_ID, 500, 1.8, 1);
    await produce(100, null, 1);
    await produce(100);
    await openToday(page);
    const groups = await groupsShown(page);
    expect(groups).toHaveLength(2);
    for (const group of groups) {
      expect(group.lines.length, `${group.heading} lines`).toBeGreaterThan(1);
      expect(
        group.lines.map((line) => line.tag),
        group.heading,
      ).toEqual([USED_NEXT, ...group.lines.slice(1).map(() => "")]);
    }
  });

  test("AC-0020: with no lot holding stock the section shows only No lot holds stock.", async ({ page }) => {
    const [held] = await query<{ n: number }>("select count(*)::int as n from public.v_stock_lots");
    expect(held?.n).toBe(0);
    await openToday(page);
    const text = await stockByLot(page).evaluate((region) => {
      const copy = region.cloneNode(true) as HTMLElement;
      copy.querySelector("h2")?.remove();
      return (copy.textContent ?? "").trim();
    });
    expect(text).toBe(NOTHING);
  });
});

test.describe("layout", () => {
  test("AC-0031, AC-0027: the section starts below Today's entries and Stock on hand, on Sales and stock value's edges", async ({
    page,
  }) => {
    await worked();
    await seedInvoiceFixture();
    await receive(RAW_CHK_ID, 500, 2.1);
    await openToday(page);
    for (const width of WIDTHS) {
      for (const px of TEXT_SIZES) {
        await setLook(page, width, px);
        const at = `${width} px at ${px} px text`;
        const lots = (await stockByLot(page).boundingBox())!;
        const sales = (await section(page, "Sales and stock value").boundingBox())!;
        for (const name of ["Today's entries", "Stock on hand"] as const) {
          const above = (await section(page, name).boundingBox())!;
          expect(lots.y, `Stock by lot below ${name} at ${at}`).toBeGreaterThanOrEqual(above.y + above.height - 1);
        }
        expect(Math.abs(lots.x - sales.x), `left edge at ${at}`).toBeLessThanOrEqual(1);
        expect(Math.abs(lots.x + lots.width - (sales.x + sales.width)), `right edge at ${at}`).toBeLessThanOrEqual(1);
      }
    }
  });

  test("AC-0021, AC-0022: long values stay whole on one line and the page does not scroll sideways", async ({ page }) => {
    await receive(RAW_TOM_ID, 1800000, 1.68);
    await receive(RAW_TOM_ID, "1234567.891", 1.68);
    await produce(1800000, "1386000.123");
    await sell("1000000.123", 3.5);
    await openToday(page);
    const values = (await groupsShown(page)).flatMap((group) => group.lines.flatMap((line) => line.pairs.map((pair) => pair[1])));
    expect(values).toEqual(expect.arrayContaining(["1,234,567.891 lbs", "$2,074,074.06", "386,000 lbs", "$1,015,874.80"]));
    for (const width of WIDTHS) {
      for (const px of TEXT_SIZES) {
        await setLook(page, width, px);
        const at = `${width} px at ${px} px text`;
        // One batch line of five values, one lot line of five values besides the vendor.
        expect(await expectValuesWhole(page, at), `values measured at ${at}`).toBe(10);
        await expectNoSidewaysScroll(page);
      }
    }
  });
});

// WCAG 1.4.12 (Text Spacing, AA): line height 1.5, letter spacing 0.12em, word spacing 0.16em, and paragraph
// spacing 2em, set over the page's own styles, as a reader's style sheet or extension would set them.
const TEXT_SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }`;

test.describe("text spacing", () => {
  test("WCAG 1.4.12: with text spacing raised, each value in the table look stays inside its own cell, no figure split", async ({
    page,
  }) => {
    await receive(RAW_TOM_ID, 1800000, 1.68);
    await receive(RAW_TOM_ID, "1234567.891", 1.68);
    await receive(RAW_TOM_ID, 500, 1.8);
    await produce(1800000, "1386000.123");
    await openToday(page);
    await setLook(page, 1280, 16);
    // The header line shows only in the table look, so this proves the case runs on the table.
    await expect(stockByLot(page).locator("h3 + div").first()).toBeVisible();
    await page.addStyleTag({ content: TEXT_SPACING });
    await setLook(page, 1280, 16);
    // Per value: its text, whether all of it lies inside the value's own cell, and any run of figures (digits
    // with their $, commas, and point) that a line break splits, which would misread as two numbers.
    const found = await stockByLot(page)
      .locator("dl dd")
      .evaluateAll((values) =>
        values.map((value) => {
          const box = value.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(value);
          const rects = [...range.getClientRects()];
          const text = value.firstChild;
          const split: string[] = [];
          if (text instanceof Text) {
            for (const figure of text.data.matchAll(/[$\d][$\d.,]*\d/g)) {
              const part = document.createRange();
              part.setStart(text, figure.index);
              part.setEnd(text, figure.index + figure[0].length);
              if (new Set([...part.getClientRects()].map((rect) => Math.round(rect.top))).size > 1) split.push(figure[0]);
            }
          }
          return {
            text: (value.textContent ?? "").trim(),
            inside:
              text instanceof Text &&
              rects.length > 0 &&
              Math.min(...rects.map((rect) => rect.left)) >= box.left - 0.5 &&
              Math.max(...rects.map((rect) => rect.right)) <= box.right + 0.5,
            split,
          };
        }),
      );
    // Two raw lines of six values (the first lot is used up) and one finished line of five.
    expect(found.length, "values measured").toBe(17);
    expect(found.filter((one) => !one.inside).map((one) => one.text), "values past their cell").toEqual([]);
    expect(found.flatMap((one) => one.split), "figures split across lines").toEqual([]);
  });
});

test.describe("page state", () => {
  test("AC-0023: / has no page-state violation with raw and finished lots of more than one product listed", async ({
    page,
  }) => {
    await seedInvoiceFixture();
    await receive(RAW_CHK_ID, 500, 2.1);
    await worked();
    await openToday(page);
    expect((await groupsShown(page)).length).toBe(3);
    expect((await checkPageState(page)).length, "Tab stops reached").toBeGreaterThan(0);
  });

  test("AC-0023: / has no page-state violation with the section reading No lot holds stock.", async ({ page }) => {
    await openToday(page);
    await expect(stockByLot(page).getByText(NOTHING, { exact: true })).toBeVisible();
    expect((await checkPageState(page)).length, "Tab stops reached").toBeGreaterThan(0);
  });
});
