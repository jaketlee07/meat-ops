import { expect, test, type Locator, type Page, type Request } from "@playwright/test";
import { formatPricePerLb } from "../../src/lib/format";
import {
  callAsOperator,
  getOperatorId,
  PROD_502_ID,
  produceCall,
  query,
  RAW_CHK_ID,
  receiveCall,
  resetTestData,
  seedInvoiceFixture,
  VENDOR_ID,
  idOf,
  voidReceiptCall,
} from "../db";
import { checkPageState } from "./a11y";
import { setLook, TEXT_SIZES, WIDTHS } from "./home-page";
import { box, expectTablesFit } from "./look-checks";
import { replayText, type SentAction } from "./pricing-page";
import {
  ADJUST_SIGNED_OUT,
  ADJUST_WARNING,
  ADJUSTMENT_UNKNOWN,
  adjustButton,
  adjustDialog,
  adjustMessage,
  adjustmentCount,
  adjustmentRows,
  adjustPanel,
  adjustThrough,
  beforeAfter,
  correctButton,
  dropActionRequests,
  factValue,
  FORM_AND_SEARCH,
  holdStockLock,
  lotNumberOf,
  NOT_ADJUSTED,
  NOT_ALLOWED,
  NOT_LOADED,
  openAdjustment,
  openForm,
  RAW_TOM_URL,
  receiptItem,
  seedReceipt,
  voidButton,
} from "./receiving-page";
import { NON_OPERATOR_STATE, OPERATOR_STATE } from "./states";

// Adjust on /receiving, end to end: a real browser over the production build and
// the local database. Fixtures go through the operations; raw tables are read
// through pg to show what was or was not written.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

// What Tab reaches inside an open dialog, in order: the four radio buttons are one stop.
const DIALOG_CONTROLS = ["button Cancel", "input lbs", "input reason", "textarea note", "button Save adjustment"];
const REASONS = ["Count", "Waste", "Spoilage", "Other"];

const op = async (call: Parameters<typeof callAsOperator>[0]) => {
  const outcome = await callAsOperator(call);
  expect(outcome.ok, outcome.error).toBe(true);
  return outcome;
};

// The spec's worked example: RAW-TOM lots A (100 lbs at $2.0000/lb) and B (100 lbs at $3.0000/lb).
async function workedExample() {
  const lotA = await seedReceipt(100, 2, "2026-05-12");
  const lotB = await seedReceipt(100, 3, "2026-05-13");
  return { lotA, lotB, numberA: await lotNumberOf(lotA), numberB: await lotNumberOf(lotB) };
}

// One 100 lb RAW-TOM lot that a batch drew 40 lbs from, so its limit is 60 lbs.
async function drawnLot() {
  const id = await seedReceipt(100, 2, "2026-05-10");
  await op(produceCall(PROD_502_ID, 40, null, "2026-05-20"));
  return { id, lotNumber: await lotNumberOf(id) };
}

// An in-use receipt (a batch drew from it), an untouched one, and a void one, entered in that order,
// so the list shows them void, untouched, in use.
async function threeStates() {
  const inUse = await drawnLot();
  const untouched = await seedReceipt(100, 3, "2026-05-12");
  const voided = await seedReceipt(100, 3, "2026-05-13");
  await op(voidReceiptCall(voided, "entered twice"));
  return {
    inUse: inUse.lotNumber,
    untouched: await lotNumberOf(untouched),
    voided: await lotNumberOf(voided),
  };
}

// The action requests the page sends from now on, counted.
function countPosts(page: Page): { readonly count: number } {
  const posts = { count: 0 };
  page.on("request", (request) => {
    if (request.method() === "POST" && "next-action" in request.headers()) posts.count += 1;
  });
  return posts;
}

async function remainingOf(id: string): Promise<string> {
  const [row] = await query<{ remaining: string }>("select remaining_lbs::text as remaining from lots where id = $1", [id]);
  return row?.remaining ?? "missing";
}

// 502's suggested price per lb as v_product_pricing gives it, formatted as Receiving formats a price.
async function price502(): Promise<string> {
  const [row] = await query<{ price: number | null }>(
    "select final_price_per_lb::float8 as price from v_product_pricing where product_id = $1",
    [PROD_502_ID],
  );
  expect(row?.price, "502 has a suggested price").not.toBeNull();
  return formatPricePerLb(row!.price!);
}

function recentReceipts(page: Page): Locator {
  return page.getByRole("region", { name: "Recent receipts" });
}

function stockCard(page: Page): Locator {
  return page.getByRole("region", { name: "Stock and prices" });
}

function lotTable(panel: Locator, title: string): Locator {
  return panel.getByRole("table").filter({ has: panel.page().getByRole("columnheader", { name: title, exact: true }) });
}

test.describe("the list", () => {
  test("AC-0001, AC-0002: Adjust on every receipt but a void one, one Tab stop after each Correct", async ({ page }) => {
    const lots = await threeStates();
    await openForm(page, RAW_TOM_URL);

    for (const lot of [lots.untouched, lots.inUse]) {
      const button = adjustButton(receiptItem(page, lot));
      await expect(button).toHaveCount(1);
      await expect(button).toHaveText("Adjust");
      await expect(button).toHaveAccessibleName(`Adjust lot ${lot}`);
    }
    await expect(adjustButton(receiptItem(page, lots.voided))).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Adjust lot / })).toHaveCount(2);

    expect(await checkPageState(page)).toEqual([
      ...FORM_AND_SEARCH,
      "button Void",
      "button Correct",
      "button Adjust",
      "button Correct",
      "button Adjust",
    ]);
  });

  test("AC-0031, AC-0037, AC-0038: a lot written off to 0 lbs still shows Adjust, and a Count of 25 on it leaves 25 lbs with its own reason and note in the panel", async ({
    page,
  }) => {
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);

    await adjustThrough(page, item, numberB, { lbs: "0", reason: "Waste" });
    await expect(adjustPanel(item).getByRole("heading", { name: "Lot adjusted" })).toBeVisible();
    await expect(factValue(item, "Remaining")).toHaveText("0 lbs");
    await expect(adjustButton(item)).toBeVisible();
    await page.reload();
    await expect(adjustButton(receiptItem(page, numberB))).toBeVisible();

    await adjustThrough(page, receiptItem(page, numberB), numberB, { lbs: "25", reason: "Count", note: "recount after trim" });
    const second = adjustPanel(receiptItem(page, numberB));
    await expect(second.getByRole("heading", { name: "Lot adjusted" })).toBeVisible();
    // The lot already holds the Waste write-off, so the panel must read the newest row.
    await expect(second.locator("p")).toHaveText([`Lot ${numberB}`, "Reason: Count", "Note: recount after trim"]);
    await expect(factValue(receiptItem(page, numberB), "Remaining")).toHaveText("25 lbs");
    expect(await remainingOf(lotB)).toBe("25.000");
  });
});

test.describe("the dialog", () => {
  test("AC-0010 to AC-0019, AC-0060: Adjust opens a named dialog, Cancel focused, empty fields, the remaining weight, four reasons, and the warning last", async ({
    page,
  }) => {
    const { numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);

    await adjustButton(item).click();
    const dialog = adjustDialog(page, numberB);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();

    const lbs = dialog.getByLabel("Lbs left now");
    const group = dialog.getByRole("radiogroup", { name: "Reason" });
    const note = dialog.getByLabel("Note (optional)");
    const save = dialog.getByRole("button", { name: "Save adjustment" });
    await expect(lbs).toHaveValue("");
    await expect(note).toHaveValue("");
    const radios = group.getByRole("radio");
    await expect(radios).toHaveCount(4);
    for (const [index, name] of REASONS.entries()) {
      await expect(radios.nth(index)).toHaveAccessibleName(name);
      await expect(radios.nth(index)).not.toBeChecked();
    }

    // The remaining weight shows under the lbs field, above the reasons, and describes the field.
    const remaining = dialog.getByText("Remaining now: 100 lbs", { exact: true });
    await expect(remaining).toBeVisible();
    const remainingBox = await box(remaining);
    expect(remainingBox.y, "under the lbs field").toBeGreaterThanOrEqual((await box(lbs)).y + (await box(lbs)).height - 1);
    expect(remainingBox.y + remainingBox.height, "above the reasons").toBeLessThanOrEqual((await box(group)).y + 1);
    await expect(lbs).toHaveAccessibleDescription("Remaining now: 100 lbs");

    // Each radio button's own box is a full control.
    for (const radio of await radios.all()) {
      const found = await box(radio);
      expect(found.width, "radio width").toBeGreaterThanOrEqual(44);
      expect(found.height, "radio height").toBeGreaterThanOrEqual(44);
    }

    // The three field labels in the one label style.
    const styles = await dialog.evaluate((node) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--color-ink-secondary)";
      document.body.append(probe);
      const ink = getComputedStyle(probe).color;
      probe.remove();
      const named = [...node.querySelectorAll("label, legend")].filter((el) =>
        ["Lbs left now", "Reason", "Note (optional)"].includes(el.firstChild?.textContent?.trim() ?? ""),
      );
      return named.map((el) => {
        const css = getComputedStyle(el);
        return { text: el.firstChild?.textContent?.trim(), size: css.fontSize, weight: css.fontWeight, ink: css.color === ink };
      });
    });
    expect(styles).toEqual([
      { text: "Lbs left now", size: "14px", weight: "500", ink: true },
      { text: "Reason", size: "14px", weight: "500", ink: true },
      { text: "Note (optional)", size: "14px", weight: "500", ink: true },
    ]);

    // The warning describes the dialog and is the last text before the button.
    await expect(dialog).toHaveAccessibleDescription(ADJUST_WARNING);
    const texts = await dialog.evaluate((node) => {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const seen: string[] = [];
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(text);
        if ((text.textContent ?? "").trim() !== "" && range.getClientRects().length > 0) seen.push(text.textContent!.trim());
      }
      return seen;
    });
    expect(texts.at(-1)).toBe("Save adjustment");
    expect(texts.at(-2)).toBe(ADJUST_WARNING);
    const warning = await box(dialog.getByText(ADJUST_WARNING, { exact: true }));
    expect(warning.y + warning.height, "the warning ends above the button").toBeLessThanOrEqual((await box(save)).y);

    expect(await checkPageState(page)).toEqual(DIALOG_CONTROLS);
  });

  test("AC-0012, AC-0020: Cancel and Escape close the dialog, record nothing, return focus to Adjust, and the next opening is empty", async ({
    page,
  }) => {
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);
    const posts = countPosts(page);

    const dialog = await openAdjustment(page, item, numberB, { lbs: "40", reason: "Waste", note: "typed by mistake" });
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(adjustButton(item)).toBeFocused();

    await adjustButton(item).click();
    await expect(dialog.getByLabel("Lbs left now")).toHaveValue("");
    await expect(dialog.getByLabel("Note (optional)")).toHaveValue("");
    for (const radio of await dialog.getByRole("radio").all()) await expect(radio).not.toBeChecked();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(adjustButton(item)).toBeFocused();

    expect(posts.count).toBe(0);
    expect(await adjustmentCount()).toBe(0);
    expect(await remainingOf(lotB)).toBe("100.000");
  });
});

test.describe("an adjustment the page refuses", () => {
  test("AC-0014, AC-0026, AC-0027, AC-0028, AC-0060: each field's message under it, focus on the first, nothing recorded", async ({
    page,
  }) => {
    const { numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);
    const posts = countPosts(page);

    const dialog = await openAdjustment(page, item, numberB, { note: "a".repeat(501) });
    const save = dialog.getByRole("button", { name: "Save adjustment" });
    const lbs = dialog.getByLabel("Lbs left now");
    const group = dialog.getByRole("radiogroup", { name: "Reason" });
    const note = dialog.getByLabel("Note (optional)");

    await save.click();
    await expect(dialog).toBeVisible();
    await expect(lbs).toBeFocused();
    await expect(lbs).toHaveAttribute("aria-invalid", "true");
    await expect(lbs).toHaveAccessibleDescription("Enter the lbs left, like 480 or 32.5. Remaining now: 100 lbs");
    await expect(group).toHaveAttribute("aria-invalid", "true");
    await expect(group).toHaveAccessibleDescription("Choose a reason.");
    await expect(note).toHaveAttribute("aria-invalid", "true");
    await expect(note).toHaveAccessibleDescription("Keep the note to 500 characters or fewer.");
    // Each message sits under its own field: the lbs box, the last radio button, the note box.
    for (const [field, message] of [
      [lbs, "Enter the lbs left, like 480 or 32.5."],
      [group.getByRole("radio").last(), "Choose a reason."],
      [note, "Keep the note to 500 characters or fewer."],
    ] as const) {
      const shown = dialog.getByText(message, { exact: true });
      await expect(shown).toBeVisible();
      const above = await box(field);
      expect((await box(shown)).y, `${message} under its field`).toBeGreaterThanOrEqual(above.y + above.height - 1);
    }
    expect(await checkPageState(page)).toEqual(DIALOG_CONTROLS);

    // Fixed in order, focus moves to the first field that still has a message.
    await lbs.fill("40");
    await save.click();
    await expect(dialog.getByRole("radio", { name: "Count" })).toBeFocused();
    await expect(lbs).not.toHaveAttribute("aria-invalid");
    await expect(lbs).toHaveAccessibleDescription("Remaining now: 100 lbs");
    await dialog.getByRole("radio", { name: "Waste" }).check();
    await save.click();
    await expect(note).toBeFocused();
    await expect(group).not.toHaveAttribute("aria-invalid");

    expect(posts.count).toBe(0);
    expect(await adjustmentCount()).toBe(0);
  });
});

test.describe("adjusting", () => {
  test("AC-0029 to AC-0034, AC-0036, AC-0060, AC-0061: the row written, the panel's lines and figures, and the list after", async ({
    page,
  }) => {
    const { lotA, lotB, numberB } = await workedExample();
    const before = await price502();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);

    await adjustThrough(page, item, numberB, { lbs: "40", reason: "Waste", note: "trim bin" });
    const panel = adjustPanel(item);
    const heading = panel.getByRole("heading", { name: "Lot adjusted" });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(panel).toHaveAccessibleName(`Adjustment of lot ${numberB}`);
    await expect(adjustDialog(page, numberB)).toBeHidden();

    expect(await adjustmentRows()).toEqual([{ lot_id: lotB, old_lbs: "100.000", new_lbs: "40.000", reason: "waste", note: "trim bin" }]);
    expect(await remainingOf(lotA)).toBe("100.000");
    const after = await price502();

    await expect(panel.locator("p")).toHaveText([`Lot ${numberB}`, "Reason: Waste", "Note: trim bin"]);
    await expect(beforeAfter(lotTable(panel, "Lot"), /^Remaining/)).toHaveText(["100 lbs", "40 lbs"]);
    const stock = lotTable(panel, "Stock");
    await expect(beforeAfter(stock, /^On hand/)).toHaveText(["200 lbs", "140 lbs"]);
    await expect(beforeAfter(stock, /^Average cost/)).toHaveText(["$2.5000/lb", "$2.2857/lb"]);
    const prices = lotTable(panel, "Suggested price");
    await expect(prices.getByRole("row")).toHaveCount(2);
    await expect(beforeAfter(prices, /^502 Smoked Turkey Drums Tom/)).toHaveText([before, after]);

    // The list after the save, and after a reload.
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      const row = receiptItem(page, numberB);
      await expect(factValue(row, "Remaining")).toHaveText("40 lbs");
      await expect(factValue(stockCard(page), "On hand")).toHaveText("140 lbs");
      await expect(row.getByText("In use", { exact: true })).toBeVisible();
      await expect(voidButton(row)).toHaveCount(0);
      if (!reload) {
        await checkPageState(page);
        for (const width of [390, 1280]) {
          await setLook(page, width, 16);
          await expectTablesFit(`the panel at ${width} px`, row, 3, 8);
        }
        await setLook(page, 1280, 16);
      }
    }
  });

  test("AC-0025, AC-0032: a note is recorded trimmed, an empty one as no note, and the panel then shows no Note line", async ({
    page,
  }) => {
    const { lotA, lotB, numberA, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);

    await adjustThrough(page, receiptItem(page, numberB), numberB, { lbs: "90", reason: "Spoilage", note: "  trim bin \n" });
    await expect(adjustPanel(receiptItem(page, numberB)).getByRole("heading", { name: "Lot adjusted" })).toBeVisible();
    await adjustThrough(page, receiptItem(page, numberA), numberA, { lbs: "95", reason: "Count", note: "   " });
    const panelA = adjustPanel(receiptItem(page, numberA));
    await expect(panelA.getByRole("heading", { name: "Lot adjusted" })).toBeVisible();

    expect(await adjustmentRows()).toEqual([
      { lot_id: lotB, old_lbs: "100.000", new_lbs: "90.000", reason: "spoilage", note: "trim bin" },
      { lot_id: lotA, old_lbs: "100.000", new_lbs: "95.000", reason: "count", note: null },
    ]);
    await expect(panelA.locator("p")).toHaveText([`Lot ${numberA}`, "Reason: Count"]);
    await expect(panelA.getByText(/^Note:/)).toHaveCount(0);
  });

  test("AC-0035: on a raw product that makes nothing, the panel says so and shows no price table", async ({ page }) => {
    await seedInvoiceFixture();
    const id = idOf(await op(receiveCall(RAW_CHK_ID, VENDOR_ID, 100, 2.1, "2026-05-12")));
    const lotNumber = await lotNumberOf(id);
    await openForm(page, "/receiving?product=RAW-CHK");
    const item = receiptItem(page, lotNumber);

    await adjustThrough(page, item, lotNumber, { lbs: "60", reason: "Other" });
    const panel = adjustPanel(item);
    await expect(panel.getByRole("heading", { name: "Lot adjusted" })).toBeVisible();
    await expect(panel.getByText("No finished products are made from this raw product.", { exact: true })).toBeVisible();
    await expect(lotTable(panel, "Suggested price")).toHaveCount(0);
    await expect(beforeAfter(lotTable(panel, "Lot"), /^Remaining/)).toHaveText(["100 lbs", "60 lbs"]);
  });
});

test.describe("an adjustment the database refuses", () => {
  test("AC-0040, AC-0041: lbs left above the limit keeps the dialog open with the limit under the field", async ({ page }) => {
    const { id, lotNumber } = await drawnLot();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, lotNumber);

    const dialog = await adjustThrough(page, item, lotNumber, { lbs: "150", reason: "Count" });
    const lbs = dialog.getByLabel("Lbs left now");
    const message = "Lbs left must be from 0 to 60 lbs for this lot.";
    await expect(dialog.getByText(message, { exact: true })).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(lbs).toBeFocused();
    await expect(lbs).toHaveAttribute("aria-invalid", "true");
    await expect(lbs).toHaveAccessibleDescription(`${message} Remaining now: 60 lbs`);
    await expect(lbs).toHaveValue("150");
    expect(await adjustmentCount()).toBe(0);
    expect(await remainingOf(id)).toBe("60.000");
  });

  test("AC-0042, AC-0060, AC-0063: a lot voided after the list loaded closes the dialog and says so in the list", async ({
    page,
  }) => {
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);
    await expect(adjustButton(item)).toBeVisible();
    await op(voidReceiptCall(lotB, "entered twice"));

    await adjustThrough(page, item, numberB, {});
    const message = adjustMessage(item);
    await expect(message).toHaveText(`${NOT_ADJUSTED} This receipt is void. Reload to see the latest stock.`);
    await expect(message).toBeFocused();
    await expect(adjustDialog(page, numberB)).toBeHidden();
    expect(await adjustmentCount()).toBe(0);
    expect(await checkPageState(page)).toEqual([
      ...FORM_AND_SEARCH,
      "button Void",
      "button Correct",
      "button Adjust",
      "button Void",
      "button Correct",
      "button Adjust",
    ]);
  });

  test("AC-0062, AC-0063: a refusal the page does not name, here the statement timeout of a held lock, closes the dialog and gives the database's reason", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);

    const lock = await holdStockLock();
    try {
      await adjustThrough(page, item, numberB, {});
      const message = adjustMessage(item);
      await expect(message).toContainText(NOT_ADJUSTED, { timeout: 25_000 });
      const text = (await message.textContent()) ?? "";
      expect(text.startsWith(`${NOT_ADJUSTED} `)).toBe(true);
      expect(text).toMatch(/statement timeout\. Reload to see the latest stock\.$/);
      await expect(message).toBeFocused();
      await expect(adjustDialog(page, numberB)).toBeHidden();
    } finally {
      await lock.release();
    }
    expect(await adjustmentCount()).toBe(0);
    expect(await remainingOf(lotB)).toBe("100.000");
  });
});

test.describe("an adjustment that ends in the list", () => {
  test("AC-0043, AC-0063: with the session ended, the dialog closes and says the user is signed out", async ({ page }) => {
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);

    await page.context().clearCookies();
    await adjustThrough(page, item, numberB, {});

    const message = adjustMessage(item);
    await expect(message).toHaveText(ADJUST_SIGNED_OUT);
    await expect(message).toBeFocused();
    await expect(adjustDialog(page, numberB)).toBeHidden();
    expect(await adjustmentCount()).toBe(0);
    expect(await remainingOf(lotB)).toBe("100.000");
  });

  test("AC-0063: with the account taken off the operators after the page loads, the dialog closes and says the account isn't allowed", async ({
    page,
  }) => {
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);
    const operator = await getOperatorId();

    await query("delete from private.operators where user_id = $1", [operator]);
    try {
      await adjustThrough(page, item, numberB, {});
      const message = adjustMessage(item);
      await expect(message).toHaveText(`${NOT_ADJUSTED} ${NOT_ALLOWED}`);
      await expect(message).toBeFocused();
      await expect(adjustDialog(page, numberB)).toBeHidden();
    } finally {
      await query("insert into private.operators(user_id) values ($1) on conflict (user_id) do nothing", [operator]);
    }
    expect(await adjustmentCount()).toBe(0);
    expect(await remainingOf(lotB)).toBe("100.000");
  });

  test("AC-0063: with the read of lots withdrawn after the page loads, the dialog closes and says to try again", async ({
    page,
  }) => {
    const { numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);

    await query("revoke select on public.lots from authenticated");
    try {
      await adjustThrough(page, item, numberB, {});
      const message = adjustMessage(item);
      await expect(message).toHaveText(`${NOT_ADJUSTED} Try again in a moment.`);
      await expect(message).toBeFocused();
      await expect(adjustDialog(page, numberB)).toBeHidden();
    } finally {
      await query("grant select on public.lots to authenticated");
    }
    expect(await adjustmentCount()).toBe(0);
  });

  test("AC-0044, AC-0063: a dropped connection says the lot may not have been adjusted, and the list stays", async ({ page }) => {
    const { numberA, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);
    const dropped = await dropActionRequests(page);

    await adjustThrough(page, item, numberB, {});

    const message = adjustMessage(item);
    await expect(message).toHaveText(ADJUSTMENT_UNKNOWN);
    await expect(message).toBeFocused();
    expect(dropped.count).toBe(1);
    await expect(adjustDialog(page, numberB)).toBeHidden();
    for (const lot of [numberA, numberB]) {
      const row = receiptItem(page, lot);
      await expect(voidButton(row)).toBeVisible();
      await expect(correctButton(row)).toBeVisible();
      await expect(adjustButton(row)).toBeVisible();
    }
    expect(await adjustmentCount()).toBe(0);
  });

  test("AC-0049, AC-0060: a read that fails after the write still shows the heading, the lot number, and that the figures couldn't load", async ({
    page,
  }) => {
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);

    // The read after the write reads the new adjustment row; the reads before it do not.
    await query("revoke select on public.lot_adjustments from authenticated");
    try {
      await adjustThrough(page, item, numberB, {});
      const panel = adjustPanel(item);
      const heading = panel.getByRole("heading", { name: "Lot adjusted" });
      await expect(heading).toBeVisible();
      await expect(heading).toBeFocused();
      await expect(panel.getByText(`Lot ${numberB}`, { exact: true })).toBeVisible();
      await expect(panel.getByText(NOT_LOADED, { exact: true })).toBeVisible();
      await expect(panel.getByRole("table")).toHaveCount(0);
      await checkPageState(page);
    } finally {
      await query("grant select on public.lot_adjustments to authenticated");
    }
    expect(await adjustmentCount()).toBe(1);
    expect(await remainingOf(lotB)).toBe("40.000");
  });
});

test.describe("while a save waits", () => {
  test("AC-0053, AC-0054, AC-0055: Cancel and Save are marked disabled, Cancel and one Escape keep the dialog, and a second press sends nothing", async ({
    page,
  }) => {
    const { numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, numberB);
    const dialog = await openAdjustment(page, item, numberB, { lbs: "40", reason: "Waste" });
    const save = dialog.getByRole("button", { name: "Save adjustment" });
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    const posts = countPosts(page);

    const lock = await holdStockLock();
    try {
      await save.click();
      await lock.waiting("adjust_lot");
      await expect(dialog.getByText("Saving…", { exact: true })).toBeVisible();
      for (const button of [save, cancel]) {
        await expect(button).toHaveAttribute("aria-disabled", "true");
        await expect(button).not.toHaveAttribute("disabled");
      }
      await page.keyboard.press("Escape");
      // Two frames pass first, so a close the Escape set off has landed before the dialog is read.
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      await expect(dialog).toBeVisible();
      // Playwright treats aria-disabled as disabled, so each press is forced as a finger would make it.
      await cancel.click({ force: true });
      await expect(dialog).toBeVisible();
      await save.click({ force: true });
      await save.press("Enter");
    } finally {
      await lock.release();
    }

    await expect(adjustPanel(item).getByRole("heading", { name: "Lot adjusted" })).toBeVisible();
    expect(posts.count).toBe(1);
    expect(await adjustmentCount()).toBe(1);
  });

  test("AC-0056: the browser closes the dialog on a second Escape in a row while the save waits, and the range refusal opens it again with the typed fields", async ({
    page,
  }) => {
    const { lotNumber } = await drawnLot();
    await openForm(page, RAW_TOM_URL);
    const item = receiptItem(page, lotNumber);
    const dialog = await openAdjustment(page, item, lotNumber, { lbs: "150", reason: "Spoilage", note: "bin 4" });

    const lock = await holdStockLock();
    try {
      await dialog.getByRole("button", { name: "Save adjustment" }).click();
      await lock.waiting("adjust_lot");
      // In Chromium a second Escape with nothing between closes the dialog mid-save. No read goes
      // between them: in the probes, a Playwright read between the first two left the dialog open after the second.
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    } finally {
      await lock.release();
    }

    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Lbs left must be from 0 to 60 lbs for this lot.", { exact: true })).toBeVisible();
    await expect(dialog.getByLabel("Lbs left now")).toHaveValue("150");
    await expect(dialog.getByRole("radio", { name: "Spoilage" })).toBeChecked();
    await expect(dialog.getByLabel("Note (optional)")).toHaveValue("bin 4");
    expect(await adjustmentCount()).toBe(0);
  });
});

test.describe("a replayed or hand-made adjust request", () => {
  // Captures the request a real adjustment sends and stops it before the server sees it.
  async function captured(page: Page, lotNumber: string): Promise<SentAction> {
    let request: Request | undefined;
    await page.route("**/receiving**", async (route) => {
      const sent = route.request();
      if (sent.method() === "POST" && "next-action" in sent.headers()) {
        request = sent;
        await route.abort();
      } else {
        await route.continue();
      }
    });
    await adjustThrough(page, receiptItem(page, lotNumber), lotNumber, { note: "trim bin" });
    await expect.poll(() => request).toBeDefined();
    if (!request) throw new Error("no adjust request was captured");
    expect(await adjustmentCount(), "adjustments after the captured request was stopped").toBe(0);
    const headers = await request.allHeaders();
    for (const name of ["cookie", "content-length", "host"]) delete headers[name];
    return { url: request.url(), headers, body: request.postDataBuffer() ?? Buffer.alloc(0) };
  }

  test("AC-0050, AC-0051: with no session or a non-operator's, it adjusts nothing and says why", async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const sent = await captured(page, numberB);

    const replays = [
      { who: "no session", storageState: undefined, message: ADJUST_SIGNED_OUT },
      { who: "a non-operator's session", storageState: NON_OPERATOR_STATE, message: `${NOT_ADJUSTED} ${NOT_ALLOWED}` },
    ];
    for (const { who, storageState, message } of replays) {
      expect(await replayText(playwright, baseURL, sent, storageState), `response for ${who}`).toContain(message);
      expect(await adjustmentCount(), `adjustments after ${who}`).toBe(0);
      expect(await remainingOf(lotB), `the lot after ${who}`).toBe("100.000");
    }

    // Control: the request as captured, from the operator's session, does adjust the lot.
    await replayText(playwright, baseURL, sent, OPERATOR_STATE);
    expect(await adjustmentCount()).toBe(1);
    expect(await remainingOf(lotB)).toBe("40.000");
  });

  test("AC-0052: a hand-made request from an operator answers with a state and writes nothing", async ({
    page,
    playwright,
    baseURL,
  }) => {
    const { lotB, numberB } = await workedExample();
    await openForm(page, RAW_TOM_URL);
    const sent = await captured(page, numberB);

    // The body is the action's arguments as JSON: the bound lot id, then the fields.
    const args = JSON.parse(sent.body.toString("utf8")) as unknown[];
    expect(args).toEqual([lotB, { lbs: "40", reason: "waste", note: "trim bin" }]);
    const withArgs = (changed: unknown[]): SentAction => ({ ...sent, body: Buffer.from(JSON.stringify(changed), "utf8") });

    const cases = [
      { what: "a 501-character note", args: [lotB, { lbs: "40", reason: "waste", note: "a".repeat(501) }], says: ["Keep the note to 500 characters or fewer."] },
      { what: "a number for the lbs", args: [lotB, { lbs: 40, reason: "waste", note: "" }], says: ["Enter the lbs left, like 480 or 32.5."] },
      { what: "no fields", args: [lotB], says: ["Enter the lbs left, like 480 or 32.5.", "Choose a reason."] },
      {
        what: "a lot id that names no lot",
        args: ["00000000-0000-0000-0000-000000000000", { lbs: "40", reason: "waste", note: "" }],
        says: [`${NOT_ADJUSTED} Try again in a moment.`],
      },
    ];
    for (const { what, args: changed, says } of cases) {
      const replay = await playwright.request.newContext({ baseURL, storageState: OPERATOR_STATE });
      try {
        const response = await replay.post(sent.url, { headers: sent.headers, data: withArgs(changed).body });
        expect(response.status(), `${what}: status`).toBe(200);
        const text = await response.text();
        for (const message of says) expect(text, `${what}: ${message}`).toContain(message);
      } finally {
        await replay.dispose();
      }
      expect(await adjustmentCount(), `adjustments after ${what}`).toBe(0);
      expect(await remainingOf(lotB), `the lot after ${what}`).toBe("100.000");
    }
  });
});

// ---- Where Adjust sits, how it looks, and that it fits (T4) ----

const SIZES = [
  ...WIDTHS.flatMap((width) => TEXT_SIZES.map((px) => ({ width, px }))),
  { width: 1280, px: 32 },
];

test.describe("the button's place and look", () => {
  test("AC-0003, AC-0004, AC-0005: Adjust under Correct in the table, after it in the cards, the date's line level with Correct", async ({
    page,
  }) => {
    const lots = await threeStates();
    await openForm(page, RAW_TOM_URL);

    for (const width of [1280, 390, 1024]) {
      await setLook(page, width, 16);
      for (const lot of [lots.untouched, lots.inUse]) {
        const item = receiptItem(page, lot);
        const correct = await box(correctButton(item));
        const adjust = await box(adjustButton(item));
        const at = `${lot} at ${width} px`;
        if (width === 1280) {
          await expect(recentReceipts(page).locator("div[aria-hidden='true']").first(), "the table shows").toBeVisible();
          expect(adjust.y, `${at}: Adjust under Correct`).toBeGreaterThanOrEqual(correct.y + correct.height);
          expect(Math.abs(adjust.x + adjust.width - (correct.x + correct.width)), `${at}: right edges`).toBeLessThanOrEqual(1);
          const date = await factValue(item, "Received").evaluate((node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            const rect = range.getBoundingClientRect();
            return (rect.top + rect.bottom) / 2;
          });
          expect(date, `${at}: the date's line at or below Correct's top`).toBeGreaterThanOrEqual(correct.y);
          expect(date, `${at}: the date's line at or above Correct's bottom`).toBeLessThanOrEqual(correct.y + correct.height);
        } else {
          const beside = Math.abs(adjust.y - correct.y) <= 1 && adjust.x >= correct.x + correct.width;
          const under = adjust.y >= correct.y + correct.height;
          expect(beside || under, `${at}: Adjust after Correct`).toBe(true);
        }
      }
    }
  });

  test("AC-0006, AC-0007, AC-0008, AC-0009: at each size, each Adjust is a full control with its label inside, inside its receipt, styled as Correct", async ({
    page,
  }) => {
    const lots = await threeStates();
    await openForm(page, RAW_TOM_URL);
    const section = recentReceipts(page);

    for (const { width, px } of SIZES) {
      await setLook(page, width, px);
      const outer = await box(section);
      for (const lot of [lots.untouched, lots.inUse]) {
        const item = receiptItem(page, lot);
        const button = adjustButton(item);
        const at = `${lot} at ${width} px, ${px} px text`;
        const found = await box(button);
        expect(found.width, `${at}: width`).toBeGreaterThanOrEqual(44);
        expect(found.height, `${at}: height`).toBeGreaterThanOrEqual(44);
        const overflow = await button.evaluate((node) => ({
          x: node.scrollWidth - node.clientWidth,
          y: node.scrollHeight - node.clientHeight,
        }));
        expect(overflow.x, `${at}: label inside, across`).toBeLessThanOrEqual(1);
        expect(overflow.y, `${at}: label inside, down`).toBeLessThanOrEqual(1);
        for (const [name, container] of [
          ["its receipt", await box(item)],
          ["Recent receipts", outer],
        ] as const) {
          expect(found.x, `${at}: left inside ${name}`).toBeGreaterThanOrEqual(container.x);
          expect(found.y, `${at}: top inside ${name}`).toBeGreaterThanOrEqual(container.y);
          expect(found.x + found.width, `${at}: right inside ${name}`).toBeLessThanOrEqual(container.x + container.width);
          expect(found.y + found.height, `${at}: bottom inside ${name}`).toBeLessThanOrEqual(container.y + container.height);
        }
        const style = (target: Locator) =>
          target.evaluate((node) => {
            const css = getComputedStyle(node);
            return {
              fontSize: css.fontSize,
              fontWeight: css.fontWeight,
              color: css.color,
              background: css.backgroundColor,
              border: css.borderTopColor,
              height: css.height,
              paddingLeft: css.paddingLeft,
              paddingRight: css.paddingRight,
            };
          });
        expect(await style(button), `${at}: styled as Correct`).toEqual(await style(correctButton(item)));
      }
    }
  });
});
