import { expect, test, type Locator, type Page } from "@playwright/test";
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
import { setLook, TEXT_SIZES, WIDTHS } from "./home-page";
import { box } from "./look-checks";
import { addFinished, cardFor, setListPrice } from "./menu-page";
import { OPERATOR_STATE } from "./states";
import {
  lotNumberOf,
  openForm as openReceiving,
  RAW_TOM_URL,
  receiptItem,
  seedReceipt,
  voidButton,
  voidDialog as receiptDialog,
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
  holdActionRequests as holdSalesRequests,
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
    const hold = await holdSalesRequests(page);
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
    await expect(message).toHaveText(/^The receipt wasn't voided\. /);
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
      if (await checkDialog(page).isVisible()) {
        await checkDialog(page).getByRole("button", { name: "Save batch" }).click({ force: true });
      }
      await page.waitForTimeout(SETTLE_MS);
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
      const date = await box(dateCell);
      const lotBox = await box(lotCell);
      expect(Math.abs(lotBox.x - date.x), "the lot number is under its date").toBeLessThanOrEqual(1);
      gaps.push(lotBox.y - (date.y + date.height));
    }
    expect(lines[0]).toBe(1);
    expect(lines[1]).toBeGreaterThanOrEqual(3);
    expect(Math.abs(gaps[1]! - gaps[0]!), "the gap under the date").toBeLessThanOrEqual(1);
  });
});
