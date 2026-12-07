import { expect, test, type Locator, type Page } from "@playwright/test";
import { formatDate } from "../../src/lib/format";
import { RAW_TOM_ID, query, resetTestData } from "../db";
import { checkPageState } from "./a11y";
import { banner, marginCase, WATCH_FAILED, withWatchRefused } from "./alerts-page";
import { appDate } from "./app-time";
import { expectNoSidewaysScroll, expectWhole, openToday, section, setLook, TEXT_SIZES, WIDTHS } from "./home-page";
import { factValue, NOT_ALLOWED } from "./receiving-page";
import {
  addRaw,
  addVendor,
  deactivate,
  entry,
  entryHeadings,
  FROM,
  NO_RECEIPTS,
  NO_ROWS,
  openReports,
  PERIOD_URL,
  periodForm,
  periodLine,
  PRINT,
  printButton,
  receive,
  REFUSED,
  REPORT_HEADING,
  reportRows,
  reportSection,
  restoreReport,
  revokeReport,
  TO,
} from "./reports-page";
import { NON_OPERATOR_STATE, OPERATOR_STATE } from "./states";

// The Reports page, end to end: a real browser over the production build and the local database.
// Every name and figure is made up.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

// AC-0032 takes the operator's call away; it comes back whether or not the test passes.
test.afterEach(async () => {
  await restoreReport();
});

const REVERSED_URL = "/reports?from=2026-12-06&to=2026-12-01";
const MALFORMED_URL = "/reports?from=12/01/2026&to=2026-12-06";

// AC-0004's receipts of RAW-TOM, from two made-up vendors.
async function tomReceipts(): Promise<void> {
  const prairie = await addVendor("Prairie Test Meats");
  const north = await addVendor("North Test Packers");
  await receive(RAW_TOM_ID, prairie, 300, 1.68, "2026-12-02");
  await receive(RAW_TOM_ID, north, 700, 1.8125, "2026-12-04");
}

// AC-0021: in every Primary menu, the side menu's and the phone menu's, Today alone is marked.
async function expectTodayMarked(page: Page): Promise<void> {
  const navs = page.locator('nav[aria-label="Primary"]');
  expect(await navs.count()).toBeGreaterThan(0);
  for (const nav of await navs.all()) {
    await expect(nav.locator("[aria-current]")).toHaveCount(1);
    await expect(nav.locator('[aria-current="true"]')).toHaveAttribute("href", "/");
  }
}

async function expectForm(page: Page, from: string, to: string): Promise<void> {
  const form = periodForm(page);
  await expect(form.getByLabel("From", { exact: true })).toHaveValue(from);
  await expect(form.getByLabel("To", { exact: true })).toHaveValue(to);
  await expect(form.getByRole("button", { name: "Show report", exact: true })).toBeVisible();
}

// While the period is refused, the message is an alert and both dates are marked invalid and
// described by it; otherwise neither date is marked.
async function expectDatesMarked(page: Page, refused: boolean): Promise<void> {
  for (const name of ["From", "To"]) {
    const box = periodForm(page).getByLabel(name, { exact: true });
    if (refused) {
      await expect(box).toHaveAttribute("aria-invalid", "true");
      await expect(box).toHaveAccessibleDescription(REFUSED);
    } else {
      await expect(box).not.toHaveAttribute("aria-invalid");
      await expect(box).toHaveAccessibleDescription("");
    }
  }
}

test.describe("Today's link and the period", () => {
  test("AC-0020: Today's Sales and stock value section ends with a Reports link that opens the Reports page", async ({
    page,
  }) => {
    await openToday(page);
    const link = section(page, "Sales and stock value").getByRole("link").last();
    await expect(link).toHaveText("Reports");
    await expect(link).toHaveAttribute("href", "/reports");
    await link.click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
  });

  test("AC-0017: with no dates in the address, the period runs from the first of the app's month to the app's today", async ({
    page,
  }) => {
    await openReports(page, "/reports");
    const today = appDate();
    const first = `${today.slice(0, 8)}01`;
    await expect(periodLine(page)).toHaveText(`${formatDate(first)} to ${formatDate(today)}`);
    await expectForm(page, first, today);
  });

  test("review-nits-2026-12 AC-0013; stock-reports AC-0022, AC-0040, AC-0041, AC-0024: a report has the title, the menu marking Today, the form, the section below it, and the period line", async ({
    page,
  }) => {
    await openReports(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reports");
    await expectTodayMarked(page);
    await expectForm(page, FROM, TO);
    const formBox = await periodForm(page).boundingBox();
    const sectionBox = await reportSection(page).boundingBox();
    expect(formBox!.y + formBox!.height).toBeLessThanOrEqual(sectionBox!.y);
    await expect(periodLine(page)).toHaveText("Dec 1, 2026 to Dec 6, 2026");
    await expectDatesMarked(page, false);
  });

  test("AC-0023: submitting the form loads /reports with the chosen dates in the address, and the fields hold them", async ({
    page,
  }) => {
    await openReports(page);
    const form = periodForm(page);
    await form.getByLabel("From", { exact: true }).fill("2026-11-01");
    await form.getByLabel("To", { exact: true }).fill("2026-11-30");
    await form.getByRole("button", { name: "Show report", exact: true }).click();
    await expect(page).toHaveURL(/\/reports\?from=2026-11-01&to=2026-11-30$/);
    await expectForm(page, "2026-11-01", "2026-11-30");
    await expect(periodLine(page)).toHaveText("Nov 1, 2026 to Nov 30, 2026");
  });

  for (const [label, url, from, to] of [
    ["From after To", REVERSED_URL, "2026-12-06", "2026-12-01"],
    ["a From that is not a date", MALFORMED_URL, "", "2026-12-06"],
  ] as const) {
    test(`review-nits-2026-12 AC-0013; stock-reports AC-0018, AC-0030, AC-0043, AC-0022, AC-0040: with ${label}, the page refuses the period and shows no report`, async ({
      page,
    }) => {
      await openReports(page, url);
      await expect(page.getByText(REFUSED, { exact: true })).toBeVisible();
      await expect(page.getByRole("alert").filter({ hasText: REFUSED })).toHaveCount(1);
      await expectDatesMarked(page, true);
      await expect(reportSection(page)).toHaveCount(0);
      await expect(page.getByRole("heading", { name: REPORT_HEADING })).toHaveCount(0);
      await expect(page.getByRole("button", { name: PRINT, includeHidden: true })).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reports");
      await expectTodayMarked(page);
      await expectForm(page, from, to);
    });
  }
});

test.describe("the entries", () => {
  test("AC-0025, AC-0026, AC-0028: one entry per row in the function's order, with figures or the no-receipts line", async ({
    page,
  }) => {
    await tomReceipts();
    const none = await addRaw("RAW-NON", "Test raw with no receipt");
    const old = await addRaw("RAW-OLD", "Test raw now inactive");
    await receive(old, (await addVendor("Old Test Farm")), 50, 2.25, "2026-12-03");
    await deactivate(old);

    await openReports(page);
    const rows = await reportRows();
    expect(rows.map((r) => r.product_id)).toEqual([none, old, RAW_TOM_ID]);
    expect(await entryHeadings(page)).toEqual(rows.map((r) => `${r.code} ${r.description}`));

    for (const code of ["RAW-OLD", "RAW-TOM"]) {
      const shown = entry(page, code);
      for (const label of ["Receipts", "Lbs received", "Average paid", "Lowest paid", "Highest paid"]) {
        await expect(factValue(shown, label), `${code} ${label}`).toHaveCount(1);
      }
      await expect(shown.getByText(NO_RECEIPTS)).toHaveCount(0);
    }
    await expect(factValue(entry(page, "RAW-OLD"), "Lowest paid")).toHaveText("$2.2500/lb Old Test Farm, Dec 3, 2026", {
      useInnerText: true,
    });

    const empty = entry(page, "RAW-NON");
    await expect(empty.getByText(NO_RECEIPTS, { exact: true })).toBeVisible();
    await expect(empty.locator("dl")).toHaveCount(0);
    await expect(empty).not.toContainText("$");
    await expect(empty).not.toContainText("lbs");
  });

  test("AC-0027: RAW-TOM's entry reads its figures as the app formats them", async ({ page }) => {
    await tomReceipts();
    await openReports(page);
    const tom = entry(page, "RAW-TOM");
    const facts: Record<string, string> = {
      Receipts: "2",
      "Lbs received": "1,000 lbs",
      "Average paid": "$1.7728/lb",
      "Lowest paid": "$1.6800/lb Prairie Test Meats, Dec 2, 2026",
      "Highest paid": "$1.8125/lb North Test Packers, Dec 4, 2026",
    };
    for (const [label, value] of Object.entries(facts)) {
      await expect(factValue(tom, label), label).toHaveText(value, { useInnerText: true });
    }
  });

  test("AC-0029: with no active raw product and none with a period receipt, the section shows only its heading, the period line, and No raw products to show.", async ({
    page,
  }) => {
    await query("update public.products set active = false where kind = 'raw'");
    expect(await reportRows()).toEqual([]);
    await openReports(page);
    const parts = await reportSection(page).locator(":scope > *").allInnerTexts();
    expect(parts.map((text) => text.trim())).toEqual([REPORT_HEADING, "Dec 1, 2026 to Dec 6, 2026", NO_ROWS]);
  });
});

test.describe("access and errors", () => {
  test.describe("signed out", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("AC-0031: a signed-out visit to /reports goes to /sign-in", async ({ page }) => {
      await page.goto(PERIOD_URL);
      await expect(page).toHaveURL(/\/sign-in$/);
    });
  });

  test.describe("not an operator", () => {
    test.use({ storageState: NON_OPERATOR_STATE });

    test("AC-0042: a signed-in user who is not an operator sees the not-allowed view and no report", async ({ page }) => {
      await page.goto(PERIOD_URL);
      await expect(page.getByRole("heading", { level: 1, name: "Not allowed" })).toBeVisible();
      await expect(page.getByText(NOT_ALLOWED, { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: REPORT_HEADING })).toHaveCount(0);
    });
  });

  test("AC-0032: a refused report read shows the Reports error view and no report", async ({ page }) => {
    await revokeReport();
    try {
      await page.goto(PERIOD_URL);
      await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
      await expect(page.getByText("Couldn't load this page.", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: REPORT_HEADING })).toHaveCount(0);
    } finally {
      await restoreReport();
    }
  });
});

test.describe("the urgent banner", () => {
  for (const [state, url] of [
    ["a report", PERIOD_URL],
    ["a refused period", REVERSED_URL],
  ] as const) {
    test(`AC-0045: with ${state} and an urgent alert open, the urgent banner shows below the title and links to /alerts`, async ({
      page,
    }) => {
      await marginCase();
      await openReports(page, url);
      const region = banner(page);
      await expect(region.getByText("1 urgent alert needs you.", { exact: true })).toBeVisible();
      await expect(region.getByRole("link")).toHaveAttribute("href", "/alerts");
      await expectBelowTitle(page, region);
    });

    test(`AC-0046: with ${state} and the watch failed, Alerts couldn't be checked. shows below the title`, async ({
      page,
    }) => {
      await marginCase();
      await withWatchRefused(async () => {
        await openReports(page, url);
        const line = page.getByText(WATCH_FAILED, { exact: true });
        await expect(line).toBeVisible();
        await expectBelowTitle(page, line);
      });
    });
  }
});

async function expectBelowTitle(page: Page, below: Locator): Promise<void> {
  const title = await page.getByRole("heading", { level: 1, name: "Reports" }).boundingBox();
  const box = await below.boundingBox();
  expect(box!.y).toBeGreaterThanOrEqual(title!.y + title!.height);
}

test.describe("printing", () => {
  test("AC-0033: Print or save as PDF opens the browser's print dialog", async ({ page }) => {
    await openReports(page);
    await page.evaluate(() => {
      const counted = window as unknown as { printCalls: number };
      counted.printCalls = 0;
      window.print = () => {
        counted.printCalls += 1;
      };
    });
    await printButton(page).click();
    expect(await page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)).toBe(1);
  });

  for (const width of [390, 1280] as const) {
    for (const watchFails of [false, true]) {
      test(`AC-0034, AC-0035: at ${width} px ${watchFails ? "with the watch failed" : "with an urgent alert open"}, print shows the report alone`, async ({
        page,
      }) => {
        await tomReceipts();
        await addRaw("RAW-NON", "Test raw with no receipt");
        await marginCase();
        await page.setViewportSize({ width, height: 800 });
        const check = async () => {
          await openReports(page);
          const sideMenu = page.getByRole("complementary", { name: "Side menu", includeHidden: true });
          const topBar = page.getByRole("banner", { includeHidden: true });
          const titles = page.locator("h1");
          const shell = watchFails ? page.getByText(WATCH_FAILED, { exact: true }) : banner(page);

          // On screen the parts print must leave out are showing.
          await expect(width >= 1024 ? sideMenu : topBar).toBeVisible();
          await expect(titles.filter({ visible: true })).toHaveText(["Reports"]);
          await expect(shell).toBeVisible();
          await expect(periodForm(page)).toBeVisible();
          await expect(printButton(page)).toBeVisible();

          await page.emulateMedia({ media: "print" });
          try {
            await expect(sideMenu).toBeHidden();
            await expect(topBar).toBeHidden();
            for (const title of await titles.all()) await expect(title).toBeHidden();
            await expect(banner(page)).toBeHidden();
            await expect(page.getByText(WATCH_FAILED, { exact: true })).toBeHidden();
            await expect(periodForm(page)).toBeHidden();
            await expect(page.getByRole("button", { name: PRINT, includeHidden: true })).toBeHidden();

            await expect(reportSection(page).getByRole("heading", { name: REPORT_HEADING })).toBeVisible();
            await expect(periodLine(page)).toBeVisible();
            const rows = await reportRows();
            expect(rows.length).toBeGreaterThan(0);
            for (const row of rows) await expect(entry(page, String(row.code))).toBeVisible();
          } finally {
            await page.emulateMedia({ media: "screen" });
          }
        };
        if (watchFails) await withWatchRefused(check);
        else await check();
      });
    }
  }
});

test.describe("layout and page states", () => {
  const DESCRIPTION = "Test raw with a long description ".padEnd(120, "x");
  const VENDOR = "V".repeat(60);

  test("AC-0036, AC-0044: with the long values, the page does not scroll sideways and each lbs figure, cost, and date stays whole", async ({
    page,
  }) => {
    expect(DESCRIPTION).toHaveLength(120);
    const long = await addRaw("RAW-LONG", DESCRIPTION);
    await receive(long, await addVendor(VENDOR), "1234567.891", "12345.6789", "2026-12-03");
    await openReports(page);
    const shown = entry(page, "RAW-LONG");
    await expect(factValue(shown, "Lbs received")).toHaveText("1,234,567.891 lbs");
    await expect(factValue(shown, "Lowest paid")).toContainText(VENDOR);
    await expect(factValue(shown, "Highest paid")).toContainText(VENDOR);

    const values = shown.getByText(/^(1,234,567\.891 lbs|\$12,345\.6789\/lb|Dec 3, 2026)$/);
    for (const width of WIDTHS) {
      for (const px of TEXT_SIZES) {
        await setLook(page, width, px);
        await expectNoSidewaysScroll(page);
        await expectWhole(values, `${width} px at ${px} px text`, 6);
      }
    }
  });

  test("AC-0037: entries with and without receipts, no row, a refused period, and the error view pass the page-state checks", async ({
    page,
  }) => {
    await tomReceipts();
    await addRaw("RAW-NON", "Test raw with no receipt");
    await openReports(page);
    await expect(entry(page, "RAW-NON").getByText(NO_RECEIPTS)).toBeVisible();
    expect(await checkPageState(page)).toContain(`button ${PRINT}`);

    await query("update public.products set active = false where kind = 'raw'");
    await openReports(page, "/reports?from=2026-11-01&to=2026-11-30");
    await expect(reportSection(page).getByText(NO_ROWS, { exact: true })).toBeVisible();
    await checkPageState(page);

    await openReports(page, REVERSED_URL);
    await expect(page.getByText(REFUSED, { exact: true })).toBeVisible();
    await checkPageState(page);

    await revokeReport();
    try {
      await page.goto(PERIOD_URL);
      await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
      await checkPageState(page);
    } finally {
      await restoreReport();
    }
  });
});
