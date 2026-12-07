import { expect, test, type Locator, type Page } from "@playwright/test";
import { Pool } from "pg";
import { adjustCall, callAsOperator, insertLocation, moveCall, query, resetTestData } from "../db";
import { resolveStackEnv } from "../env";
import { NON_OPERATOR_EMAIL } from "../users";
import { checkPageState } from "./a11y";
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
  TEXT_SIZES,
  WIDTHS,
} from "./home-page";
import { holdStockLock } from "./receiving-page";
import { OPERATOR_STATE, signInThroughForm } from "./states";

// Lot locations on Today's "Stock by lot" (docs/specs/lot-locations). Stock is built through the operations
// and dated from the app's today; every location, name, and figure is made up.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

const RAW_GROUP = "RAW-TOM Turkey Drums TOM (raw)";
const FINISHED_GROUP = "502 Smoked Turkey Drums Tom";
const LONG_LOCATION = "Overflowblastfreezerholdingareabackdocks";
const SIGNED_OUT = "You're signed out. Sign in again to save this move.";
const NOT_ALLOWED = "The move wasn't saved. This account isn't allowed to use Meat Ops.";
const NO_ANSWER = "The move may have been saved. Reload this page to check it.";

const stockByLot = (page: Page): Locator => section(page, "Stock by lot");
const statusLine = (page: Page): Locator => page.locator("#stock-by-lot-status");
const needsList = (page: Page): Locator => stockByLot(page).getByRole("list", { name: "Needs a location", exact: true });
const group = (page: Page, heading: string): Locator => stockByLot(page).getByRole("list", { name: heading, exact: true });
const moveDialog = (page: Page, title: string): Locator => page.getByRole("dialog", { name: title, exact: true });

async function move(kind: "raw" | "finished", stockId: string, locationId: string): Promise<void> {
  const outcome = await callAsOperator(moveCall(kind, stockId, locationId));
  expect(outcome.ok, outcome.error).toBe(true);
}

async function moveCount(): Promise<number> {
  const [row] = await query<{ n: number }>("select count(*)::int as n from public.lot_moves");
  return Number(row?.n);
}

// The action requests the page sends from now on, counted.
function countPosts(page: Page): { readonly count: number } {
  const posts = { count: 0 };
  page.on("request", (request) => {
    if (request.method() === "POST" && "next-action" in request.headers()) posts.count += 1;
  });
  return posts;
}

interface Stock {
  cooler: string;
  freezer: string;
  lotA: string;
  lotB: string;
  numberA: string;
  numberB: string;
  batch: string;
}

// AC-0030's stock: RAW-TOM lots of 600 lbs at Cooler A (lot A) and 500 lbs with no location (lot B), and a
// batch of 502 from an earlier 400-lb lot (308 finished lbs, no location). Freezer is also set up.
async function ac0030Stock(): Promise<Stock> {
  const cooler = await insertLocation("Cooler A");
  const freezer = await insertLocation("Freezer");
  await receive(RAW_TOM_ID, 400, 1.6);
  const batchId = await produce(400);
  const lotA = await receive(RAW_TOM_ID, 600, 1.68);
  const lotB = await receive(RAW_TOM_ID, 500, 1.8);
  await move("raw", lotA, cooler);
  return {
    cooler,
    freezer,
    lotA,
    lotB,
    numberA: await numberOf("lots", lotA),
    numberB: await numberOf("lots", lotB),
    batch: await numberOf("production_batches", batchId),
  };
}

// The line in a product group that shows `number`, and its Location value.
function lineOf(page: Page, heading: string, number: string): Locator {
  return group(page, heading)
    .getByRole("listitem")
    .filter({ has: page.locator("dd", { hasText: new RegExp(`^${number}$`) }) });
}
async function locationOf(page: Page, heading: string, number: string): Promise<string> {
  const pair = lineOf(page, heading, number).locator("dl > div").filter({ has: page.locator("dt", { hasText: /^Location$/ }) });
  return ((await pair.locator("dd").textContent()) ?? "").trim();
}

// The line under a group's heading that lists its lbs by location.
const totalsOf = (page: Page, heading: string): Locator =>
  stockByLot(page).getByRole("heading", { level: 3, name: heading, exact: true }).locator("xpath=following-sibling::p[1]");

async function openMove(page: Page, button: Locator, title: string): Promise<Locator> {
  await button.click();
  const dialog = moveDialog(page, title);
  await expect(dialog).toBeVisible();
  return dialog;
}

// Holds a lock on a table Today reads and a move does not, so the page's refresh after a move
// waits while the move's own result has already arrived. `sales` is read beside the stock;
// `alerts` is written by Today's first step, so the refresh reads the stock only after the hold.
// The local stack ends the wait itself after 8 seconds (statement_timeout and lock_timeout on
// the API roles) and Today then shows its error page, so the steps inside a hold stay well under that.
async function holdTodayRefresh(
  table: "public.sales" | "public.alerts" = "public.sales",
): Promise<{ waiting(): Promise<void>; release(): Promise<void> }> {
  const pool = new Pool({ connectionString: resolveStackEnv().dbUrl, max: 1 });
  const client = await pool.connect();
  await client.query("begin");
  await client.query(`lock table ${table} in access exclusive mode`);
  const pid = Number((await client.query("select pg_backend_pid() as pid")).rows[0].pid);
  let open = true;
  return {
    async waiting() {
      await expect
        .poll(
          async () =>
            (await query("select 1 from pg_stat_activity where wait_event_type = 'Lock' and $1 = any(pg_blocking_pids(pid))", [pid]))
              .length,
          { timeout: 10_000 },
        )
        .toBeGreaterThan(0);
    },
    async release() {
      if (!open) return;
      open = false;
      await client.query("rollback").catch(() => undefined);
      client.release();
      await pool.end();
    },
  };
}

async function moveThrough(page: Page, button: Locator, title: string, location: string): Promise<void> {
  const dialog = await openMove(page, button, title);
  await dialog.getByLabel("Location").selectOption({ label: location });
  await dialog.getByRole("button", { name: "Move", exact: true }).click();
}

test.describe("before any location is set up", () => {
  test("AC-0028: lots of two products show no location, totals line, Needs a location list, or Move button", async ({
    page,
  }) => {
    await receive(RAW_TOM_ID, 400, 1.6);
    await produce(200);
    await openToday(page);
    const region = stockByLot(page);
    await expect(region.getByRole("heading", { level: 3 })).toHaveText([FINISHED_GROUP, RAW_GROUP]);
    await expect(region.locator("dt", { hasText: /^Location$/ })).toHaveCount(0);
    await expect(region.getByText("No location yet")).toHaveCount(0);
    await expect(region.locator("h3 + p")).toHaveCount(0);
    await expect(region.getByRole("heading", { name: "Needs a location" })).toHaveCount(0);
    await expect(region.getByRole("button", { name: /^Move/ })).toHaveCount(0);
  });
});

test.describe("where each lot sits", () => {
  test("AC-0029, AC-0030, AC-0031, AC-0032: each line's location, each group's totals, the Needs a location list, and the Move buttons", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);

    expect(await locationOf(page, RAW_GROUP, stock.numberA)).toBe("Cooler A");
    expect(await locationOf(page, RAW_GROUP, stock.numberB)).toBe("No location yet");
    expect(await locationOf(page, FINISHED_GROUP, stock.batch)).toBe("No location yet");

    await expect(totalsOf(page, RAW_GROUP)).toHaveText("Cooler A: 600 lbs, No location yet: 500 lbs");
    await expect(totalsOf(page, FINISHED_GROUP)).toHaveText("No location yet: 308 lbs");

    // After the note and before the first product group, in the order the lines run in the groups.
    const order = await stockByLot(page)
      .locator("p, h3")
      .evaluateAll((nodes) => nodes.map((node) => (node.textContent ?? "").trim()));
    const note = order.findIndex((text) => text.startsWith("Oldest first"));
    expect(order.indexOf("Needs a location")).toBe(note + 1);
    expect(order.indexOf(FINISHED_GROUP)).toBeGreaterThan(order.indexOf("Needs a location"));
    const items = needsList(page).getByRole("listitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText(`${FINISHED_GROUP}Batch ${stock.batch}308 lbs`);
    await expect(items.nth(1)).toContainText(`${RAW_GROUP}Lot ${stock.numberB}500 lbs`);

    // Each line and each item has its own Move button.
    await expect(lineOf(page, RAW_GROUP, stock.numberA).getByRole("button", { name: `Move lot ${stock.numberA}`, exact: true })).toBeVisible();
    await expect(lineOf(page, RAW_GROUP, stock.numberB).getByRole("button", { name: `Move lot ${stock.numberB}`, exact: true })).toBeVisible();
    await expect(
      lineOf(page, FINISHED_GROUP, stock.batch).getByRole("button", { name: `Move batch ${stock.batch}`, exact: true }),
    ).toBeVisible();
    await expect(items.nth(0).getByRole("button", { name: `Move batch ${stock.batch}`, exact: true })).toBeVisible();
    await expect(items.nth(1).getByRole("button", { name: `Move lot ${stock.numberB}`, exact: true })).toBeVisible();
  });

  test("AC-0030: a group's totals run in name order ignoring letter case", async ({ page }) => {
    // Set up, moved to, and holding lbs in orders that each differ from name order ignoring case, as
    // name order with case counting does: Cooler A, Dock, annex, bay 3. Only one order of the four
    // random location ids in 24 matches it.
    const holdings: [name: string, lbs: number][] = [
      ["Cooler A", 400],
      ["bay 3", 700],
      ["Dock", 500],
      ["annex", 300],
    ];
    for (const [name, lbs] of holdings) {
      const place = await insertLocation(name);
      await move("raw", await receive(RAW_TOM_ID, lbs, 1.68), place);
    }
    await openToday(page);
    await expect(totalsOf(page, RAW_GROUP)).toHaveText("annex: 300 lbs, bay 3: 700 lbs, Cooler A: 400 lbs, Dock: 500 lbs");
  });

  test("AC-0031: with every line placed, neither the list nor its heading shows", async ({ page }) => {
    const cooler = await insertLocation("Cooler A");
    const lot = await receive(RAW_TOM_ID, 600, 1.68);
    await move("raw", lot, cooler);
    await openToday(page);
    await expect(totalsOf(page, RAW_GROUP)).toHaveText("Cooler A: 600 lbs");
    await expect(stockByLot(page).getByRole("heading", { name: "Needs a location" })).toHaveCount(0);
    await expect(needsList(page)).toHaveCount(0);
  });
});

test.describe("the Move dialog", () => {
  test("AC-0033: the title, the last recorded location, the other locations in name order, and Cancel then Move with focus on Cancel", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await insertLocation("bay 3");
    await openToday(page);

    const dialog = await openMove(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`);
    await expect(dialog.getByText("It has no location yet.", { exact: true })).toBeVisible();
    await expect(dialog.getByLabel("Location").locator("option")).toHaveText(["Choose a location", "bay 3", "Cooler A", "Freezer"]);
    await expect(dialog.getByRole("button")).toHaveText(["Cancel", "Move"]);
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.keyboard.press("Escape");

    const again = await openMove(page, lineOf(page, RAW_GROUP, stock.numberA).getByRole("button"), `Move lot ${stock.numberA}`);
    await expect(again.getByText("Last recorded at Cooler A.", { exact: true })).toBeVisible();
    await expect(again.getByLabel("Location").locator("option")).toHaveText(["Choose a location", "bay 3", "Freezer"]);
    await expect(again.getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.keyboard.press("Escape");

    const batch = await openMove(page, lineOf(page, FINISHED_GROUP, stock.batch).getByRole("button"), `Move batch ${stock.batch}`);
    await expect(batch.getByText("It has no location yet.", { exact: true })).toBeVisible();
  });

  test("AC-0033: with no other location loaded, the dialog says so and Cancel is its only button", async ({ page }) => {
    const cooler = await insertLocation("Cooler A");
    const lot = await receive(RAW_TOM_ID, 600, 1.68);
    const number = await numberOf("lots", lot);
    await move("raw", lot, cooler);
    await openToday(page);

    const dialog = await openMove(page, lineOf(page, RAW_GROUP, number).getByRole("button"), `Move lot ${number}`);
    await expect(dialog.getByText("Last recorded at Cooler A.", { exact: true })).toBeVisible();
    await expect(dialog.getByText("No other location is set up.", { exact: true })).toBeVisible();
    await expect(dialog.getByLabel("Location")).toHaveCount(0);
    await expect(dialog.getByRole("button")).toHaveText(["Cancel"]);
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  });

  test("AC-0034: Cancel and Escape close the dialog, write nothing, and return focus to the button that opened it", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const posts = countPosts(page);
    const before = await moveCount();

    const fromLine = lineOf(page, RAW_GROUP, stock.numberB).getByRole("button");
    const dialog = await openMove(page, fromLine, `Move lot ${stock.numberB}`);
    await dialog.getByLabel("Location").selectOption({ label: "Freezer" });
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(fromLine).toBeFocused();

    const fromList = needsList(page).getByRole("button", { name: `Move lot ${stock.numberB}` });
    await openMove(page, fromList, `Move lot ${stock.numberB}`);
    await expect(dialog.getByLabel("Location")).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(fromList).toBeFocused();

    expect(posts.count).toBe(0);
    expect(await moveCount()).toBe(before);
  });

  test("AC-0035: Move with no location chosen keeps the dialog open with Choose a location. under the select", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const before = await moveCount();

    const dialog = await openMove(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`);
    await dialog.getByRole("button", { name: "Move", exact: true }).click();
    await expect(dialog).toBeVisible();
    const select = dialog.getByLabel("Location");
    await expect(select).toHaveAttribute("aria-invalid", "true");
    await expect(select).toHaveAccessibleDescription("Choose a location.");
    await expect(select).toBeFocused();
    // A second press with the error already showing sends focus back to the select.
    await dialog.getByRole("button", { name: "Move", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(select).toBeFocused();
    expect(await moveCount()).toBe(before);
  });
});

test.describe("a move", () => {
  test("AC-0036: a move closes the dialog, the status line under the heading says so with focus, and the section shows the new location", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);

    await moveThrough(page, needsList(page).getByRole("button", { name: `Move lot ${stock.numberB}` }), `Move lot ${stock.numberB}`, "Cooler A");
    await expect(moveDialog(page, `Move lot ${stock.numberB}`)).toBeHidden();
    await expect(statusLine(page)).toHaveText(`Lot ${stock.numberB} moved to Cooler A.`);
    await expect(statusLine(page)).toBeFocused();
    await expect(stockByLot(page).locator("h2 + #stock-by-lot-status")).toHaveCount(1);
    await expect(totalsOf(page, RAW_GROUP)).toHaveText("Cooler A: 1,100 lbs");
    expect(await locationOf(page, RAW_GROUP, stock.numberB)).toBe("Cooler A");
    await expect(needsList(page).getByRole("listitem")).toHaveCount(1);
    await expect(needsList(page).getByRole("button", { name: `Move lot ${stock.numberB}` })).toHaveCount(0);

    await moveThrough(page, lineOf(page, RAW_GROUP, stock.numberA).getByRole("button"), `Move lot ${stock.numberA}`, "Freezer");
    await expect(statusLine(page)).toHaveText(`Lot ${stock.numberA} moved to Freezer.`);
    await expect(statusLine(page)).toBeFocused();
    await expect(totalsOf(page, RAW_GROUP)).toHaveText("Cooler A: 500 lbs, Freezer: 600 lbs");
    expect(await locationOf(page, RAW_GROUP, stock.numberA)).toBe("Freezer");

    await moveThrough(page, lineOf(page, FINISHED_GROUP, stock.batch).getByRole("button"), `Move batch ${stock.batch}`, "Freezer");
    await expect(statusLine(page)).toHaveText(`Batch ${stock.batch} moved to Freezer.`);
    await expect(needsList(page)).toHaveCount(0);
    expect(await moveCount()).toBe(4);
  });

  test("AC-0037: a move another session already made is refused, and the status line says why with focus", async ({ page }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    await move("raw", stock.lotB, stock.freezer);
    const before = await moveCount();

    await moveThrough(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`, "Freezer");
    await expect(moveDialog(page, `Move lot ${stock.numberB}`)).toBeHidden();
    await expect(statusLine(page)).toHaveText(
      `The move wasn't saved. Lot ${stock.numberB} is already recorded at Freezer. Reload to see the latest stock.`,
    );
    await expect(statusLine(page)).toBeFocused();
    expect(await moveCount()).toBe(before);
  });

  test("AC-0039: pressing Move twice while the first waits sends one request and writes one move", async ({ page }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const posts = countPosts(page);
    const before = await moveCount();

    const dialog = await openMove(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`);
    await dialog.getByLabel("Location").selectOption({ label: "Freezer" });
    const confirm = dialog.getByRole("button", { name: "Move", exact: true });
    const lock = await holdStockLock();
    try {
      await confirm.click();
      await lock.waiting("move_lot");
      await expect(dialog.getByText("Saving…", { exact: true })).toBeVisible();
      await expect(confirm).toHaveAttribute("aria-disabled", "true");
      // Playwright treats aria-disabled as disabled, so the click is forced as a finger would press it.
      await confirm.click({ force: true });
      await confirm.press("Enter");
    } finally {
      await lock.release();
    }

    await expect(statusLine(page)).toHaveText(`Lot ${stock.numberB} moved to Freezer.`);
    expect(posts.count).toBe(1);
    expect(await moveCount()).toBe(before + 1);
  });
});

test.describe("a dialog opened while Today still refreshes after a move", () => {
  test("AC-0034: it shows no Saving… and no disabled button, and Escape and Cancel each close it and return focus to its button", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const refresh = await holdTodayRefresh();
    try {
      await moveThrough(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`, "Freezer");
      await expect(statusLine(page)).toHaveText(`Lot ${stock.numberB} moved to Freezer.`);
      await refresh.waiting();
      const next = lineOf(page, RAW_GROUP, stock.numberA).getByRole("button");
      const nextDialog = await openMove(page, next, `Move lot ${stock.numberA}`);
      await expect(nextDialog.getByText("Saving…", { exact: true })).toHaveCount(0);
      await expect(nextDialog.getByRole("button", { name: "Cancel" })).not.toHaveAttribute("aria-disabled");
      await expect(nextDialog.getByRole("button", { name: "Move", exact: true })).not.toHaveAttribute("aria-disabled");
      await page.keyboard.press("Escape");
      await expect(nextDialog).toBeHidden();
      await expect(next).toBeFocused();

      await openMove(page, next, `Move lot ${stock.numberA}`);
      await nextDialog.getByRole("button", { name: "Cancel" }).click();
      await expect(nextDialog).toBeHidden();
      await expect(next).toBeFocused();
    } finally {
      await refresh.release();
    }
  });

  test("AC-0036: its Move is taken: Saving… shows, and the move's status line follows once the refresh lands", async ({ page }) => {
    const stock = await ac0030Stock();
    const before = await moveCount();
    await openToday(page);
    const refresh = await holdTodayRefresh();
    try {
      await moveThrough(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`, "Freezer");
      await expect(statusLine(page)).toHaveText(`Lot ${stock.numberB} moved to Freezer.`);
      await refresh.waiting();
      const nextDialog = await openMove(page, lineOf(page, RAW_GROUP, stock.numberA).getByRole("button"), `Move lot ${stock.numberA}`);
      await nextDialog.getByLabel("Location").selectOption({ label: "Freezer" });
      await nextDialog.getByRole("button", { name: "Move", exact: true }).click();
      await expect(nextDialog.getByText("Saving…", { exact: true })).toBeVisible();
    } finally {
      await refresh.release();
    }
    await expect(statusLine(page)).toHaveText(`Lot ${stock.numberA} moved to Freezer.`);
    await expect(statusLine(page)).toBeFocused();
    expect(await moveCount(), "lot B's move and lot A's").toBe(before + 2);
  });

  test("AC-0034: when the refresh removes the button that opened it, Escape sends focus to that lot's other Move button", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const fromNeeds = needsList(page).getByRole("button", { name: `Move lot ${stock.numberB}` });
    const refresh = await holdTodayRefresh();
    let dialog: Locator;
    try {
      await moveThrough(page, fromNeeds, `Move lot ${stock.numberB}`, "Freezer");
      await expect(statusLine(page)).toHaveText(`Lot ${stock.numberB} moved to Freezer.`);
      await refresh.waiting();
      dialog = await openMove(page, fromNeeds, `Move lot ${stock.numberB}`);
    } finally {
      await refresh.release();
    }
    await expect(fromNeeds).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(lineOf(page, RAW_GROUP, stock.numberB).getByRole("button")).toBeFocused();
  });

  test("AC-0034: when the refresh removes every Move button of the lot, Escape sends focus to the section's heading", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const fromNeeds = needsList(page).getByRole("button", { name: `Move lot ${stock.numberB}` });
    const refresh = await holdTodayRefresh("public.alerts");
    let dialog: Locator;
    try {
      await moveThrough(page, fromNeeds, `Move lot ${stock.numberB}`, "Freezer");
      await expect(statusLine(page)).toHaveText(`Lot ${stock.numberB} moved to Freezer.`);
      await refresh.waiting();
      dialog = await openMove(page, fromNeeds, `Move lot ${stock.numberB}`);
      // Another session counts lot B to 0 lbs while the refresh waits, so the refresh drops both of its lines.
      const counted = await callAsOperator(adjustCall(stock.lotB, 0));
      expect(counted.ok, counted.error).toBe(true);
    } finally {
      await refresh.release();
    }
    await expect(page.getByRole("button", { name: `Move lot ${stock.numberB}` })).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(stockByLot(page).getByRole("heading", { name: "Stock by lot" })).toBeFocused();
  });
});

test.describe("a move the browser stopped showing", () => {
  test("AC-0034: after a move ends with the dialog already closed by the browser, Escape on the next dialog returns focus to its button", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const dialog = await openMove(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`);
    await dialog.getByLabel("Location").selectOption({ label: "Freezer" });
    const lock = await holdStockLock();
    try {
      await dialog.getByRole("button", { name: "Move", exact: true }).click();
      await lock.waiting("move_lot");
      // In Chromium a second Escape with nothing between closes the dialog mid-move, as in adjust.spec.ts AC-0056.
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    } finally {
      await lock.release();
    }
    await expect(statusLine(page)).toHaveText(`Lot ${stock.numberB} moved to Freezer.`);
    await expect(statusLine(page)).toBeFocused();

    // A real click on the status line gives the page user activation and keeps focus there; the next dialog
    // then opens without focusing its button, so the browser's own focus return would land on the status line.
    await statusLine(page).click();
    const next = lineOf(page, RAW_GROUP, stock.numberA).getByRole("button");
    await next.dispatchEvent("click");
    await expect(moveDialog(page, `Move lot ${stock.numberA}`)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(moveDialog(page, `Move lot ${stock.numberA}`)).toBeHidden();
    await expect(next).toBeFocused();
  });
});

test.describe("a move that does not reach the database", () => {
  test("AC-0046: with the session's cookies cleared, the status line says the user is signed out and nothing is written", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const before = await moveCount();

    await page.context().clearCookies();
    await moveThrough(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`, "Freezer");
    await expect(moveDialog(page, `Move lot ${stock.numberB}`)).toBeHidden();
    await expect(statusLine(page)).toHaveText(SIGNED_OUT);
    await expect(statusLine(page)).toBeFocused();
    expect(await moveCount()).toBe(before);
  });

  test("AC-0046: with a non-operator's cookies in place, the status line says the account isn't allowed and nothing is written", async ({
    page,
    browser,
    baseURL,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const before = await moveCount();

    // A non-operator signed in just before the swap, so the token is fresh and the proxy does not refresh it.
    const other = await browser.newContext({ baseURL });
    try {
      await signInThroughForm(await other.newPage(), NON_OPERATOR_EMAIL);
      const cookies = await other.cookies();
      await page.context().clearCookies();
      await page.context().addCookies(cookies);
    } finally {
      await other.close();
    }

    await moveThrough(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`, "Freezer");
    await expect(moveDialog(page, `Move lot ${stock.numberB}`)).toBeHidden();
    await expect(statusLine(page)).toHaveText(NOT_ALLOWED);
    await expect(statusLine(page)).toBeFocused();
    expect(await moveCount()).toBe(before);
  });

  test("AC-0046: a failed request to the move action says the move may have been saved", async ({ page }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    const before = await moveCount();

    await page.route(
      (url) => url.pathname === "/",
      async (route) => {
        const sent = route.request();
        if (sent.method() === "POST" && "next-action" in sent.headers()) await route.abort();
        else await route.continue();
      },
    );
    await moveThrough(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`, "Freezer");
    await expect(moveDialog(page, `Move lot ${stock.numberB}`)).toBeHidden();
    await expect(statusLine(page)).toHaveText(NO_ANSWER);
    await expect(statusLine(page)).toBeFocused();
    expect(await moveCount()).toBe(before);
  });
});

// stock-by-batch AC-0021's long values, a 40-letter location holding RAW-TOM's second lot, and Cooler A.
async function longStock(): Promise<void> {
  const long = await insertLocation(LONG_LOCATION);
  await insertLocation("Cooler A");
  await receive(RAW_TOM_ID, 1800000, 1.68);
  const second = await receive(RAW_TOM_ID, "1234567.891", 1.68);
  await produce(1800000, "1386000.123");
  await sell("1000000.123", 3.5);
  await move("raw", second, long);
}

interface Measured {
  text: string;
  lines: number;
  spill: number;
  inside: boolean;
}

// Each element against its own box: how many line boxes its text takes, how far it overflows, and whether
// its text lies inside it.
async function measure(elements: Locator): Promise<Measured[]> {
  return elements.evaluateAll((nodes) =>
    nodes.map((node) => {
      const box = node.getBoundingClientRect();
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
      };
    }),
  );
}

test.describe("layout", () => {
  test("AC-0040: location names wrap inside their elements, numbers, dates, and figures stay on one line, and / does not scroll sideways", async ({
    page,
  }) => {
    await longStock();
    await openToday(page);
    const region = stockByLot(page);
    await expect(totalsOf(page, RAW_GROUP)).toHaveText(`${LONG_LOCATION}: 1,234,567.891 lbs`);
    const pairs = region.locator("dl > div");
    const names = pairs
      .filter({ has: page.locator("dt", { hasText: /^Location$/ }) })
      .locator("dd")
      .or(region.locator("h3 + p"));
    const values = pairs.filter({ hasNot: page.locator("dt", { hasText: /^(Vendor|Location)$/ }) }).locator("dd");
    const listed = needsList(page).locator("li > span:not(:has(button))").filter({ hasNotText: FINISHED_GROUP });
    const figures = region.locator("h3 + p span span");

    for (const width of WIDTHS) {
      for (const px of TEXT_SIZES) {
        await setLook(page, width, px);
        const at = `${width} px at ${px} px text`;
        const wrapped = await measure(names);
        // Each line's Location value and each group's totals line.
        expect(wrapped.length, `location names at ${at}`).toBe(4);
        expect(wrapped.filter((one) => one.spill > 1 || !one.inside), `location names at ${at}`).toEqual([]);
        const whole = [...(await measure(values)), ...(await measure(listed)), ...(await measure(figures))];
        // Two lines of five values, one Needs a location item's number and lbs, and the two totals figures.
        expect(whole.length, `values at ${at}`).toBe(14);
        expect(whole.filter((one) => one.lines !== 1 || one.spill > 1 || !one.inside), `values at ${at}`).toEqual([]);
        await expectNoSidewaysScroll(page);
      }
    }
  });
});

// WCAG 1.4.12 (Text Spacing, AA), copied from test/e2e/stock-by-lot.spec.ts, where it is a module-local const.
const TEXT_SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }`;

test.describe("text spacing", () => {
  test("AC-0047: with text spacing raised, at 1280 px and at the narrowest table width, each value stays in its cell and no figure splits", async ({
    page,
  }) => {
    await longStock();
    await openToday(page);
    await page.addStyleTag({ content: TEXT_SPACING });
    // The header line shows only in the table look.
    const header = stockByLot(page).locator('div[aria-hidden="true"]').first();
    await setLook(page, 1280, 16);
    await expect(header).toBeVisible();
    let narrowest = 1280;
    while (narrowest > 320) {
      await setLook(page, narrowest - 1, 16);
      if (!(await header.isVisible())) break;
      narrowest -= 1;
    }
    expect(narrowest, "the table look has a narrowest width").toBeGreaterThan(320);

    for (const width of [1280, narrowest]) {
      await setLook(page, width, 16);
      await expect(header).toBeVisible();
      const found = await stockByLot(page)
        .locator("dl dd")
        .evaluateAll((cells) =>
          cells.map((cell) => {
            const box = cell.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(cell);
            const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
            const text = cell.firstChild;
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
              text: (cell.textContent ?? "").trim(),
              inside:
                rects.length > 0 &&
                Math.min(...rects.map((rect) => rect.left)) >= box.left - 0.5 &&
                Math.max(...rects.map((rect) => rect.right)) <= box.right + 0.5,
              split,
            };
          }),
        );
      // One raw line of six values and a location, and one finished line of five values and a location.
      expect(found.length, `values at ${width} px`).toBe(13);
      expect(found.filter((one) => !one.inside).map((one) => one.text), `values past their cell at ${width} px`).toEqual([]);
      expect(found.flatMap((one) => one.split), `figures split at ${width} px`).toEqual([]);
    }
  });
});

test.describe("page state", () => {
  test("AC-0041: / has no page-state violation with locations, totals, and Needs a location showing, and with the Move dialog open", async ({
    page,
  }) => {
    const stock = await ac0030Stock();
    await openToday(page);
    await expect(needsList(page)).toBeVisible();
    // checkPageState fails on any violation itself; it returns the tab walk. Two Needs a location items and
    // three lines each have a Move button.
    const walk = await checkPageState(page);
    expect(walk.filter((label) => label === "button Move"), "Move buttons reached").toHaveLength(5);
    await openMove(page, lineOf(page, RAW_GROUP, stock.numberB).getByRole("button"), `Move lot ${stock.numberB}`);
    expect(await checkPageState(page)).toEqual(["button Cancel", "select #move-location", "button Move"]);
  });
});
