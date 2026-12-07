import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import {
  callAsOperator,
  PROD_502_ID,
  query,
  RAW_TOM_ID,
  receiveCall,
  resetTestData,
  voidReceiptCall,
  voidSaleCall,
} from "../db";
import { checkPageState } from "./a11y";
import { restoreDailySalesRead, revokeDailySalesRead, section, setLook, TEXT_SIZES, WIDTHS } from "./home-page";
import { box } from "./look-checks";
import { addFinished, cardFor, setListPrice } from "./menu-page";
import { REFUSED } from "./reports-page";
import { NON_OPERATOR_STATE, OPERATOR_STATE } from "./states";
import {
  lotNumberOf,
  openForm as openReceiving,
  RAW_TOM_URL,
  receiptItem,
  seedReceipt,
  voidButton,
  voidDialog as receiptDialog,
  NOT_VOIDED as RECEIPT_NOT_VOIDED,
  voidMessage,
} from "./receiving-page";
import {
  BATCH_URL,
  batchCount,
  checkDialog,
  fillBatch,
  fields as batchFields,
  openForm as openProduction,
  seed502Fixture,
  NOT_SAVED,
  batchItem,
  batchNumbersInEntryOrder,
  seedBatch,
} from "./production-page";
import {
  fixtureWithPrice,
  NOT_VOIDED as SALE_NOT_VOIDED,
  openForm as openSales,
  recentItem,
  saleNumbers,
  seedSale,
  voidButtonOf,
  voidDialog as saleDialog,
} from "./sales-page";

// The tests of the review-nits-2026-12 spec. Each task adds its own group.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

// Holds every server action request the page sends to `glob` until `release` is called, counting
// them. A released request goes on to the server, so the answer is the engine's own.
async function holdActions(page: Page, glob: string) {
  let open: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const state = { held: 0, release: () => open() };
  await page.route(glob, async (route) => {
    const request = route.request();
    if (request.method() === "POST" && "next-action" in request.headers()) {
      state.held += 1;
      await gate;
    }
    await route.continue();
  });
  return state;
}

// Chromium keeps a dialog open after the first Escape while a save waits and closes it on the second.
async function escapeTwice(page: Page) {
  for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
}

// Long enough for a second request, had the page sent one, to reach the hold.
const SETTLE_MS = 750;

test.describe("mid-save dialogs", () => {
  // ---- Sales void ----

  async function holdSaleVoid(page: Page) {
    await fixtureWithPrice();
    const id = await seedSale(100);
    const [number = ""] = await saleNumbers();
    await openSales(page);
    await voidButtonOf(page, number).click();
    const dialog = saleDialog(page);
    await dialog.getByLabel("Reason for the void").fill("keyed twice");
    const hold = await holdActions(page, "**/sales**");
    await dialog.getByRole("button", { name: "Void sale", exact: true }).click();
    await expect.poll(() => hold.held).toBe(1);
    return { id, number, dialog, hold };
  }

  test("AC-0002: two Escapes close the sale void dialog while the void waits, and pressing Void sale again sends no second request", async ({
    page,
  }) => {
    const { number, dialog, hold } = await holdSaleVoid(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
      await voidButtonOf(page, number).click();
      await expect(dialog).toBeVisible();
      await dialog.getByLabel("Reason for the void").fill("keyed twice");
      // The waiting button is aria-disabled, which Playwright does not count as enabled.
      await dialog.getByRole("button", { name: "Void sale", exact: true }).click({ force: true });
      await page.waitForTimeout(SETTLE_MS);
      expect(hold.held).toBe(1);
    } finally {
      hold.release();
    }
    await expect(recentItem(page, number).getByText("Voided", { exact: true })).toBeVisible();
  });

  test("AC-0033: after two Escapes, a void that answers done shows the sale voided and focuses Recent sales", async ({
    page,
  }) => {
    const { number, dialog, hold } = await holdSaleVoid(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
    } finally {
      hold.release();
    }
    const item = recentItem(page, number);
    await expect(item.getByText("Voided", { exact: true })).toBeVisible();
    await expect(voidButtonOf(page, number)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Recent sales" })).toBeFocused();
  });

  test("AC-0034: after two Escapes, a void the engine refuses shows the refusal under the sale and focuses it", async ({
    page,
  }) => {
    const { id, number, dialog, hold } = await holdSaleVoid(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
      // Another session voids the sale while the request waits, so the engine refuses it as already void.
      expect((await callAsOperator(voidSaleCall(id, "voided elsewhere"))).ok).toBe(true);
    } finally {
      hold.release();
    }
    const message = recentItem(page, number).getByRole("alert");
    await expect(message).toHaveText(new RegExp(`^${SALE_NOT_VOIDED} `));
    await expect(message).toBeFocused();
    await expect(dialog).toBeHidden();
  });

  // ---- Receiving void ----

  async function holdReceiptVoid(page: Page) {
    const id = await seedReceipt(1000, 1.68);
    const lotNumber = await lotNumberOf(id);
    await openReceiving(page, RAW_TOM_URL);
    const item = receiptItem(page, lotNumber);
    await voidButton(item).click();
    const dialog = receiptDialog(page);
    await dialog.getByLabel("Reason for the void").fill("keyed twice");
    const hold = await holdActions(page, "**/receiving**");
    await dialog.getByRole("button", { name: "Void receipt" }).click();
    await expect.poll(() => hold.held).toBe(1);
    return { id, item, dialog, hold };
  }

  test("AC-0003: two Escapes close the receipt void dialog while the void waits, and pressing Void receipt again sends no second request", async ({
    page,
  }) => {
    const { item, dialog, hold } = await holdReceiptVoid(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
      await voidButton(item).click();
      await expect(dialog).toBeVisible();
      await dialog.getByLabel("Reason for the void").fill("keyed twice");
      await dialog.getByRole("button", { name: "Void receipt" }).click({ force: true });
      await page.waitForTimeout(SETTLE_MS);
      expect(hold.held).toBe(1);
    } finally {
      hold.release();
    }
    await expect(item.getByText("Voided", { exact: true })).toBeVisible();
  });

  test("AC-0035: after two Escapes, a void that answers done shows the receipt voided and focuses Recent receipts", async ({
    page,
  }) => {
    const { item, dialog, hold } = await holdReceiptVoid(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
    } finally {
      hold.release();
    }
    await expect(item.getByText("Voided", { exact: true })).toBeVisible();
    await expect(voidButton(item)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Recent receipts" })).toBeFocused();
  });

  test("AC-0036: after two Escapes, a void the engine refuses shows the refusal under the receipt and focuses it", async ({
    page,
  }) => {
    const { id, item, dialog, hold } = await holdReceiptVoid(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
      // Another session voids the receipt while the request waits, so the engine refuses it as already void.
      expect((await callAsOperator(voidReceiptCall(id, "voided elsewhere"))).ok).toBe(true);
    } finally {
      hold.release();
    }
    const message = voidMessage(item);
    await expect(message).toHaveText(new RegExp(`^${RECEIPT_NOT_VOIDED} `));
    await expect(message).toBeFocused();
    await expect(dialog).toBeHidden();
  });

  // ---- Production's check step ----

  async function holdBatchSave(page: Page) {
    await seed502Fixture();
    const f = await openProduction(page, BATCH_URL);
    await fillBatch(f, { raw: "2000" });
    await f.save.click();
    const dialog = checkDialog(page);
    await expect(dialog).toBeVisible();
    const hold = await holdActions(page, "**/production**");
    await dialog.getByRole("button", { name: "Save batch" }).click();
    await expect.poll(() => hold.held).toBe(1);
    return { f, dialog, hold };
  }

  test("AC-0004: two Escapes close the check step while the save waits, and pressing Save and Save batch again sends no second request", async ({
    page,
  }) => {
    const { f, dialog, hold } = await holdBatchSave(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
      await f.save.click({ force: true });
      await page.waitForTimeout(SETTLE_MS);
      // Either the check step stayed shut because the save still waits, or it opened and Save batch
      // is pressed again; the annotation says which, and neither sends a second request.
      if (await checkDialog(page).isVisible()) {
        test.info().annotations.push({ type: "path", description: "check step opened; Save batch pressed again" });
        await checkDialog(page).getByRole("button", { name: "Save batch" }).click({ force: true });
        await page.waitForTimeout(SETTLE_MS);
      } else {
        test.info().annotations.push({ type: "path", description: "check step stayed shut" });
      }
      expect(hold.held).toBe(1);
    } finally {
      hold.release();
    }
    await expect(batchFields(page).result.getByRole("heading", { name: "Batch saved" })).toBeVisible();
    expect(await batchCount()).toBe(1);
  });

  test("AC-0037: after two Escapes, a save that answers saved shows the batch and focuses its heading", async ({
    page,
  }) => {
    const { f, dialog, hold } = await holdBatchSave(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
    } finally {
      hold.release();
    }
    const heading = f.result.getByRole("heading", { name: "Batch saved" });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    expect(await batchCount()).toBe(1);
  });

  test("AC-0038: after two Escapes, a save the engine refuses shows the message above Save and focuses it", async ({
    page,
  }) => {
    const { f, dialog, hold } = await holdBatchSave(page);
    try {
      await escapeTwice(page);
      await expect(dialog).toBeHidden();
      // The raw input goes inactive while the request waits, so the engine refuses the batch.
      await query("update products set active = false where id = $1", [RAW_TOM_ID]);
    } finally {
      hold.release();
    }
    await expect(f.message).toContainText(NOT_SAVED);
    await expect(f.message).toBeFocused();
    await expect(dialog).toBeHidden();
    expect(await batchCount()).toBe(0);
  });
});

// The ten pages the side menu links to, in its order; AC-0016 and AC-0017 both visit them.
const SIDE_PAGES: ReadonlyArray<readonly [string, string]> = [
  ["Today", "/"],
  ["Receiving", "/receiving"],
  ["Production", "/production"],
  ["Menu", "/menu"],
  ["Pricing", "/pricing"],
  ["Sales", "/sales"],
  ["Trace", "/trace"],
  ["Invoices", "/invoices"],
  ["Ask", "/ask"],
  ["Alerts", "/alerts"],
];

// ---- Layout ----

// What each text node under `root` shows: the pieces a line may end after (a space or a hyphen) that
// land on more than one line, and the right-most and left-most edge of any text.
async function textFit(root: Locator) {
  return root.evaluate((node) => {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const split: string[] = [];
    let left = Infinity;
    let right = -Infinity;
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const content = text.textContent ?? "";
      for (const piece of content.matchAll(/[^\s-]+-?|-/g)) {
        const range = document.createRange();
        range.setStart(text, piece.index);
        range.setEnd(text, piece.index + piece[0].length);
        const rects = [...range.getClientRects()];
        if (new Set(rects.map((rect) => Math.round(rect.top))).size > 1) split.push(piece[0]);
        for (const rect of rects) {
          left = Math.min(left, rect.left);
          right = Math.max(right, rect.right);
        }
      }
    }
    const edge = node.getBoundingClientRect();
    return { split, left, right, cardLeft: edge.left, cardRight: edge.right, overflow: node.scrollWidth - node.clientWidth };
  });
}

// The box around an element's own text (a Range over its contents), as the page shows it.
async function textBox(node: Locator) {
  return node.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rect = range.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
}

test.describe("layout", () => {
  const LONG_COST = 648688.3247;

  async function seedLongCostBatch() {
    await seed502Fixture();
    await seedBatch(2000);
    const [number = ""] = await batchNumbersInEntryOrder();
    await query("update production_batches set cost_per_finished_lb = $1 where batch_number = $2", [LONG_COST, number]);
    return number;
  }

  test("AC-0007: a Cost per finished lb of $648,688.3247/lb keeps /lb whole on one line and ends inside its cell or card, at each width and text size", async ({
    page,
  }) => {
    const number = await seedLongCostBatch();
    await openProduction(page, BATCH_URL);
    const item = batchItem(page, number);
    const figure = item.locator(":scope > dl > div").nth(4).locator("dd");
    for (const width of WIDTHS) {
      for (const px of TEXT_SIZES) {
        const what = `${width} px wide, ${px} px text`;
        await setLook(page, width, px);
        await expect(figure, what).toHaveText("$648,688.3247/lb");
        const found = await figure.evaluate((dd) => {
          const text = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT);
          const content = dd.textContent ?? "";
          const start = content.lastIndexOf("/lb");
          // Find the text node and offset that hold the start of "/lb".
          let seen = 0;
          const range = document.createRange();
          for (let node = text.nextNode(); node; node = text.nextNode()) {
            const length = node.textContent?.length ?? 0;
            if (start >= seen && start < seen + length) range.setStart(node, start - seen);
            if (start + 3 > seen && start + 3 <= seen + length) range.setEnd(node, start + 3 - seen);
            seen += length;
          }
          const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
          const whole = document.createRange();
          whole.selectNodeContents(dd);
          const edge = Math.max(...[...whole.getClientRects()].map((rect) => rect.right));
          const cell = dd.getBoundingClientRect();
          const card = dd.closest("li")!.getBoundingClientRect();
          return { lines: lines.size, edge, cellRight: cell.right, cardRight: card.right };
        });
        expect(found.lines, `"/lb" on one line, ${what}`).toBe(1);
        expect(found.edge, `the figure ends inside its cell, ${what}`).toBeLessThanOrEqual(found.cellRight + 0.5);
        expect(found.edge, `the figure ends inside its card, ${what}`).toBeLessThanOrEqual(found.cardRight + 0.5);
      }
    }
    await setLook(page, 390, 16);
    await checkPageState(page);
  });

  async function openStockCard(page: Page) {
    await seedReceipt(800, 1.68);
    await addFinished("503", "Boneless Breast", RAW_TOM_ID);
    await page.goto(RAW_TOM_URL);
    const card = page.getByRole("region", { name: "Stock and prices" });
    await expect(card.getByRole("heading", { name: "Suggested price per lb" })).toBeVisible();
    return card;
  }

  test("AC-0008: at 1280 px with 32 px text no word in the Stock and prices card breaks, each tile value has at most 12 characters, and nothing passes the card's edges", async ({
    page,
  }) => {
    const card = await openStockCard(page);
    await setLook(page, 1280, 32);
    const words = (await card.innerText()).split(/\s+/).filter((word) => word !== "");
    expect(words.length).toBeGreaterThan(10);
    for (const word of words) expect(word.length, `"${word}"`).toBeLessThanOrEqual(12);
    const tiles = await card.locator("dl").first().locator("dd").allTextContents();
    expect(tiles).toHaveLength(2);
    for (const value of tiles) expect(value.length, `"${value}"`).toBeLessThanOrEqual(12);
    await expect(card.locator("dl").last().locator("dt")).toHaveCount(2);
    const found = await textFit(card.first());
    expect(found.split, "words broken across lines").toEqual([]);
    expect(found.left).toBeGreaterThanOrEqual(found.cardLeft - 0.5);
    expect(found.right).toBeLessThanOrEqual(found.cardRight + 0.5);
    expect(found.overflow, "the card's sideways overflow").toBeLessThanOrEqual(0);
    await setLook(page, 390, 16);
    await checkPageState(page);
  });

  test("AC-0009: at 1280 px with 16 px text Suggested price per lb sits to the right of the On hand and Average cost tiles", async ({
    page,
  }) => {
    const card = await openStockCard(page);
    await setLook(page, 1280, 16);
    const heading = await box(card.getByRole("heading", { name: "Suggested price per lb" }));
    for (const label of ["On hand", "Average cost"]) {
      const tile = await box(card.getByText(label, { exact: true }).locator("xpath=.."));
      expect(tile.x + tile.width, `${label} ends before the heading`).toBeLessThanOrEqual(heading.x);
    }
  });

  test("AC-0010: at 390 px with 16 px text a Menu card's list price is weight 500 and 20 px, and No list price yet is weight 400 and 20 px", async ({
    page,
  }) => {
    await setListPrice(PROD_502_ID, 4.25);
    const rawId = RAW_TOM_ID;
    await addFinished("503", "Boneless Breast", rawId);
    await page.goto("/menu");
    await setLook(page, 390, 16);
    const read = (code: string) =>
      cardFor(page, code)
        .locator("p")
        .first()
        .evaluate((node) => {
          const css = getComputedStyle(node);
          return { text: node.textContent, weight: css.fontWeight, size: css.fontSize };
        });
    expect(await read("502")).toMatchObject({ weight: "500", size: "20px" });
    expect(await read("503")).toEqual({ text: "No list price yet", weight: "400", size: "20px" });
  });

  test("AC-0011: in Recent receipts as a table at 1280 px with 16 px text, a receipt with a three-line vendor has its lot number directly under its date, the same space below it as a one-line vendor's", async ({
    page,
  }) => {
    const vendors = [
      ["aaaaaaaa-0000-0000-0000-000000000001", "Lo"],
      ["aaaaaaaa-0000-0000-0000-000000000002", "Alpha Bravo Charlie Delta Echo"],
    ] as const;
    for (const [id, name] of vendors) await query("insert into vendors(id, name) values ($1, $2)", [id, name]);
    const lots: string[] = [];
    for (const [id] of vendors) {
      const outcome = await callAsOperator(receiveCall(RAW_TOM_ID, id, 500, 1.5, "2026-05-12"));
      expect(outcome.ok, outcome.error).toBe(true);
      lots.push(await lotNumberOf(String(outcome.rows?.[0]?.id)));
    }
    await page.goto(RAW_TOM_URL);
    await setLook(page, 1280, 16);
    const gaps: number[] = [];
    const lines: number[] = [];
    for (const lot of lots) {
      const item = receiptItem(page, lot);
      const lotCell = item.locator("dd").filter({ hasText: lot });
      const dateCell = item.locator("dt", { hasText: /^Received$/ }).locator("xpath=following-sibling::dd");
      const vendorCell = item.locator("dt", { hasText: /^Vendor$/ }).locator("xpath=following-sibling::dd");
      lines.push(
        await vendorCell.evaluate((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
        }),
      );
      // Where the text sits, not the box: a grid item stretches to its row, and the vendor spans both rows.
      const date = await textBox(dateCell);
      const lotBox = await textBox(lotCell);
      expect(Math.abs(lotBox.x - date.x), "the lot number is under its date").toBeLessThanOrEqual(1);
      gaps.push(lotBox.y - (date.y + date.height));
    }
    expect(lines[0]).toBe(1);
    expect(lines[1]).toBeGreaterThanOrEqual(3);
    test.info().annotations.push({ type: "gaps", description: gaps.map((gap) => gap.toFixed(2)).join(" and ") });
    expect(Math.abs(gaps[1]! - gaps[0]!), "the gap under the date").toBeLessThanOrEqual(1);
  });
});

test.describe("the parent mark", () => {
  const REPORTS_PERIOD = "/reports?from=2026-12-01&to=2026-12-06";

  // In each Primary navigation, the side menu's and the phone menu's, the one link with an
  // aria-current attribute goes to `href` and holds `value`; the top bar's Alerts link has none
  // unless `topBarUnmarked` is false (the Alerts page marks its own top bar link).
  async function expectMarked(page: Page, href: string, value: "page" | "true", topBarUnmarked = true) {
    const navs = page.locator('nav[aria-label="Primary"]');
    expect(await navs.count()).toBe(2);
    for (const nav of await navs.all()) {
      await expect(nav.locator("[aria-current]")).toHaveCount(1);
      await expect(nav.locator("[aria-current]")).toHaveAttribute("href", href);
      await expect(nav.locator("[aria-current]")).toHaveAttribute("aria-current", value);
    }
    if (topBarUnmarked) await expect(page.locator("#alerts-link")).not.toHaveAttribute("aria-current", /.*/);
  }

  async function seedInvoicePage(): Promise<string> {
    await fixtureWithPrice();
    return `/sales/${await seedSale(100)}/invoice`;
  }

  // The link's own look, read in the side menu at 1280 px or in the open phone menu at 390 px.
  async function markLook(page: Page, url: string, href: string, phone: boolean) {
    await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1280, height: 720 });
    await page.goto(url);
    if (phone) {
      await page.getByRole("button", { name: "Open menu" }).click();
      await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    }
    const nav = phone
      ? page.getByRole("dialog", { name: "Menu" }).locator('nav[aria-label="Primary"]')
      : page.locator('aside nav[aria-label="Primary"]');
    return nav.locator(`a[href="${href}"]`).evaluate((link) => {
      const style = getComputedStyle(link);
      return {
        background: style.backgroundColor,
        color: style.color,
        weight: style.fontWeight,
        shadow: style.boxShadow,
      };
    });
  }

  test("AC-0012: on the invoice page, the Sales link alone is marked, with the value true, in both menus", async ({
    page,
  }) => {
    await page.goto(await seedInvoicePage());
    await expect(page.getByRole("heading", { level: 1, name: "Invoice" }).first()).toBeAttached();
    await expectMarked(page, "/sales", "true");
  });

  test("AC-0013: while /reports shows a report or refuses the period, the Today link alone is marked, with the value true, in both menus", async ({
    page,
  }) => {
    await page.goto(REPORTS_PERIOD);
    await expect(page.getByRole("heading", { level: 1, name: "Reports" }).first()).toBeAttached();
    await expectMarked(page, "/", "true");
    await page.goto("/reports?from=2026-12-06&to=2026-12-01");
    await expect(page.getByRole("heading", { level: 1, name: "Reports" }).first()).toBeAttached();
    await expect(page.getByText(REFUSED, { exact: true })).toBeVisible();
    await expectMarked(page, "/", "true");
  });

  test("AC-0014: the marked link draws as the link to the page being shown, in the side menu at 1280 px and the phone menu at 390 px", async ({
    page,
  }) => {
    const invoice = await seedInvoicePage();
    for (const phone of [false, true]) {
      const what = phone ? "phone menu, 390 px" : "side menu, 1280 px";
      expect(await markLook(page, invoice, "/sales", phone), `Sales on the invoice page, ${what}`).toEqual(
        await markLook(page, "/sales", "/sales", phone),
      );
      expect(await markLook(page, REPORTS_PERIOD, "/", phone), `Today on /reports, ${what}`).toEqual(
        await markLook(page, "/", "/", phone),
      );
    }
  });

  test("AC-0015: widening from 1023 to 1024 px with the phone menu open closes it and focuses the side menu's marked link", async ({
    page,
  }) => {
    const invoice = await seedInvoicePage();
    for (const [url, name] of [
      [invoice, "Sales"],
      [REPORTS_PERIOD, "Today"],
    ] as const) {
      await page.setViewportSize({ width: 1023, height: 720 });
      await page.goto(url);
      await page.getByRole("button", { name: "Open menu" }).click();
      await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
      await page.setViewportSize({ width: 1024, height: 720 });
      await expect(page.locator("dialog[open]"), url).toHaveCount(0);
      await expect(page.locator('aside nav[aria-label="Primary"]').getByRole("link", { name, exact: true }), url).toBeFocused();
    }
  });

  for (const [label, href] of SIDE_PAGES) {
    test(`AC-0016: on ${href}, the ${label} link alone is marked page, in both menus`, async ({ page }) => {
      await page.goto(href);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
      await expectMarked(page, href, "page", false);
    });
  }
});

test.describe("titles and the installed name", () => {
  test.afterEach(async () => {
    await restoreDailySalesRead();
  });

  test("AC-0016, AC-0017: the side menu links exactly the pages these checks visit", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    const links = page.locator('aside nav[aria-label="Primary"] a');
    await expect(links).toHaveCount(SIDE_PAGES.length);
    const read = await links.evaluateAll((nodes) =>
      nodes.map((node) => [(node.textContent ?? "").trim(), node.getAttribute("href") ?? ""]),
    );
    expect(read).toEqual(SIDE_PAGES.map(([name, href]) => [name, href]));
  });


  // Runs `check` on every page AC-0017 names that loads by an address: each page the side menu
  // links to, /reports, the invoice page, /sign-in (signed out), and the not-allowed view (a signed-in
  // user who is not an operator). `what` names the page and `heading` is its heading.
  async function onEachPage(
    browser: Browser,
    page: Page,
    check: (page: Page, what: string, heading: string) => Promise<void>,
  ) {
    await fixtureWithPrice();
    const invoice = `/sales/${await seedSale(100)}/invoice`;
    const pages: Array<readonly [string, string]> = [
      ...SIDE_PAGES,
      ["Reports", "/reports?from=2026-12-01&to=2026-12-06"],
      ["Invoice", invoice],
    ];
    for (const [heading, url] of pages) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText(heading);
      await check(page, url, heading);
    }
    const others: Array<[string | { cookies: []; origins: [] }, string, string]> = [
      [{ cookies: [], origins: [] }, "/sign-in", "Sign in"],
      [NON_OPERATOR_STATE, "/receiving", "Not allowed"],
    ];
    for (const [state, url, heading] of others) {
      const context = await browser.newContext({ storageState: state });
      try {
        const other = await context.newPage();
        await other.goto(url);
        await expect(other.getByRole("heading", { level: 1 })).toHaveText(heading);
        await check(other, `${url} as ${heading}`, heading);
      } finally {
        await context.close();
      }
    }
  }

  const titleCount = (page: Page) => page.evaluate(() => document.querySelectorAll("title").length);

  test("AC-0017: each page's title is its heading, a hyphen, and Meat Ops, with one title element, on every page and after a menu link", async ({
    browser,
    page,
  }) => {
    await onEachPage(browser, page, async (on, what, heading) => {
      await expect(on, what).toHaveTitle(`${heading} - Meat Ops`);
      expect(await titleCount(on), `${what}: title elements`).toBe(1);
    });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/receiving");
    await page.locator('aside nav[aria-label="Primary"]').getByRole("link", { name: "Production", exact: true }).click();
    await expect(page).toHaveURL(/\/production$/);
    await expect(page).toHaveTitle("Production - Meat Ops");
    expect(await titleCount(page), "title elements after the menu link").toBe(1);
  });

  test("AC-0018: while Today shows its error view, the title is Today - Meat Ops with one title element", async ({
    page,
  }) => {
    await revokeDailySalesRead();
    try {
      await page.goto("/");
      await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
      await expect(page).toHaveTitle("Today - Meat Ops");
      expect(await titleCount(page)).toBe(1);
    } finally {
      await restoreDailySalesRead();
    }
  });

  test("AC-0040: the head of each of those pages holds one apple-mobile-web-app-title meta with the content Meat Ops and no other web-app meta", async ({
    browser,
    page,
  }) => {
    await onEachPage(browser, page, async (on, what) => {
      const metas = on.locator('head meta[name="apple-mobile-web-app-title"]');
      await expect(metas, what).toHaveCount(1);
      await expect(metas, what).toHaveAttribute("content", "Meat Ops");
      for (const name of ["mobile-web-app-capable", "apple-mobile-web-app-capable", "apple-mobile-web-app-status-bar-style"]) {
        await expect(on.locator(`head meta[name="${name}"]`), `${what}: no ${name} meta`).toHaveCount(0);
      }
    });
  });
});

test.describe("Today after a refused read", () => {
  test.afterEach(async () => {
    await restoreDailySalesRead();
  });

  test("AC-0020: with the daily sales read refused Today shows its error view, and Try again shows Today once the read is back", async ({
    page,
  }) => {
    await revokeDailySalesRead();
    try {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
      await expect(section(page, "Sales and stock value")).toHaveCount(0);
    } finally {
      await restoreDailySalesRead();
    }
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(section(page, "Sales and stock value")).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again", exact: true })).toHaveCount(0);
  });
});
