import { expect, test, type Page } from "@playwright/test";
import { formatCostPerLb, formatMargin, formatMoney, formatPricePerLb } from "../../src/lib/format";
import { CUSTOMER_ID, query, resetTestData } from "../db";
import { checkDesktopWalk, checkPageState } from "./a11y";
import { banner, marginCase, opens, watch } from "./alerts-page";
import { factValue, NOT_ALLOWED } from "./receiving-page";
import {
  addCustomer,
  BUSINESS,
  costFigures,
  invoice,
  invoiceUrl,
  mainContent,
  NO_DETAILS,
  NO_INVOICE,
  openInvoice,
  PRINT,
  printButton,
  recordSale,
  removeBusinessDetails,
  restoreReads,
  revokeRead,
  screenAndPrintText,
  stockFinished,
  voidSale,
  WIDTHS,
} from "./sale-invoice-page";
import { fillSale, fixtureWithPrice, openForm, recentItem, SAVED_HEADING, saleNumbers, seedSale } from "./sales-page";
import { NON_OPERATOR_STATE, OPERATOR_STATE } from "./states";

// The invoice page, end to end: a real browser over the production build and the
// local database. Every name, address, phone number, and figure is made up.

test.use({ storageState: OPERATOR_STATE });

test.beforeEach(async () => {
  await resetTestData();
});

// AC-0041 takes the operator's reads away; they come back whether or not the test passes.
test.afterEach(async () => {
  await restoreReads();
});

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

// The AC-0021 sale: 500.125 lbs at $2.69 on 2026-12-06 to the fixture customer, on 30 days.
async function exampleSale(): Promise<string> {
  await stockFinished();
  return recordSale({ lbs: 500.125, price: 2.69, date: "2026-12-06", saleNumber: "S-7001" });
}

async function expectFacts(page: Page, facts: Record<string, string>): Promise<void> {
  for (const [label, value] of Object.entries(facts)) {
    await expect(factValue(invoice(page), label), label).toHaveText(value);
  }
}

test.describe("the invoice", () => {
  for (const voided of [false, true]) {
    test(`AC-0020: the invoice of a ${voided ? "voided" : "open"} sale with a customer holds every part`, async ({ page }) => {
      const saleId = await exampleSale();
      if (voided) await voidSale(saleId);
      await openInvoice(page, saleId);
      const doc = invoice(page);
      await expect(doc).toBeVisible();

      const address = doc.locator("address");
      await expect(address.getByText(BUSINESS.name, { exact: true })).toBeVisible();
      expect(await address.innerText()).toContain(BUSINESS.address);
      await expect(address.getByText(BUSINESS.phone, { exact: true })).toBeVisible();

      const billTo = doc.getByRole("region", { name: "Bill to" });
      await expect(billTo.getByText("Fulton Market Deli", { exact: true })).toBeVisible();

      await expectFacts(page, {
        "Invoice number": "S-7001",
        "Invoice date": "Dec 6, 2026",
        Terms: "Net 30",
        "Due date": "Jan 5, 2027",
      });

      const line = doc.getByRole("region", { name: "502 Smoked Turkey Drums Tom" });
      await expect(line).toBeVisible();
      for (const label of ["Lbs", "Price per lb", "Amount"]) {
        await expect(factValue(line, label), label).toBeVisible();
      }
      await expect(doc.getByText("Total", { exact: true })).toBeVisible();
    });
  }

  test("AC-0021: 500.125 lbs at $2.69 on 2026-12-06 to a customer on 30 days reads as the criterion gives it", async ({
    page,
  }) => {
    await openInvoice(page, await exampleSale());
    await expectFacts(page, {
      "Invoice date": "Dec 6, 2026",
      Terms: "Net 30",
      "Due date": "Jan 5, 2027",
      Lbs: "500.125 lbs",
      "Price per lb": "$2.69/lb",
      Amount: "$1,345.34",
    });
    const total = invoice(page).getByText("Total", { exact: true }).locator("xpath=following-sibling::*");
    await expect(total).toHaveText("$1,345.34");
  });

  test("AC-0038: a price stored at 2.6875 reads $2.69/lb, and the amount and total read $1,344.09", async ({ page }) => {
    await stockFinished();
    const saleId = await recordSale({ lbs: 500.125, price: 2.6875, date: "2026-12-06" });
    await openInvoice(page, saleId);
    await expectFacts(page, { "Price per lb": "$2.69/lb", Amount: "$1,344.09" });
    const total = invoice(page).getByText("Total", { exact: true }).locator("xpath=following-sibling::*");
    await expect(total).toHaveText("$1,344.09");
  });

  test("AC-0039: a customer on 0 days reads Due on receipt, due on the sale date", async ({ page }) => {
    await stockFinished();
    const customerId = await addCustomer("Lakeside Grocer", 0);
    const saleId = await recordSale({ lbs: 10, price: 3, date: "2026-06-03", customerId });
    await openInvoice(page, saleId);
    await expectFacts(page, { Terms: "Due on receipt", "Invoice date": "Jun 3, 2026", "Due date": "Jun 3, 2026" });
  });

  test("AC-0023: a voided sale's invoice shows Void above the invoice, on screen and in print", async ({ page }) => {
    const saleId = await exampleSale();
    await openInvoice(page, saleId);
    await expect(page.getByText("Void", { exact: true })).toHaveCount(0);

    await voidSale(saleId);
    await openInvoice(page, saleId);
    const mark = page.getByText("Void", { exact: true });
    for (const media of ["screen", "print"] as const) {
      await page.emulateMedia({ media });
      await expect(mark, media).toBeVisible();
      const markBox = (await mark.boundingBox())!;
      const docBox = (await invoice(page).boundingBox())!;
      expect(markBox.y + markBox.height, `${media}: Void ends above the invoice`).toBeLessThanOrEqual(docBox.y);
    }
    await page.emulateMedia({ media: "screen" });
  });

  test("AC-0024: no cost per lb, total cost, margin in dollars, or margin percent shows, on screen or in print", async ({
    page,
  }) => {
    await stockFinished();
    const saleId = await recordSale({ lbs: 100, price: 3.1, date: "2026-06-03" });
    const figures = await costFigures(saleId);
    expect(formatPricePerLb(figures.costPerLb), "the test's cost differs from its price at the invoice's precision").not.toBe(
      formatPricePerLb(3.1),
    );
    // The cost per lb in its own format and in the invoice's per-lb format.
    const forbidden = [
      formatCostPerLb(figures.costPerLb),
      formatPricePerLb(figures.costPerLb),
      formatMoney(figures.totalCost),
      formatMoney(figures.marginDollars),
      formatMargin(figures.marginFraction),
    ];
    await openInvoice(page, saleId);
    await expect(invoice(page)).toBeVisible();
    const text = await screenAndPrintText(page, page.locator("body"));
    for (const [media, shown] of Object.entries(text)) {
      for (const figure of forbidden) expect(shown, `${media} shows ${figure}`).not.toContain(figure);
    }
  });

  test("AC-0040: the customer's notes show nowhere, on screen or in print", async ({ page }) => {
    await stockFinished();
    const notes = "Back door only. Ask for the manager on 555-0177.";
    const customerId = await addCustomer("Harbor Street Cafe", 15, notes);
    const saleId = await recordSale({ lbs: 10, price: 3, date: "2026-06-03", customerId });
    await openInvoice(page, saleId);
    await expect(invoice(page).getByText("Harbor Street Cafe", { exact: true })).toBeVisible();
    const text = await screenAndPrintText(page, page.locator("body"));
    for (const [media, shown] of Object.entries(text)) {
      expect(shown, media).not.toContain("Back door only");
      expect(shown, media).not.toContain("555-0177");
    }
  });

  test("AC-0027: Print or save as PDF opens the browser's print dialog", async ({ page }) => {
    await openInvoice(page, await exampleSale());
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
});

test.describe("printing", () => {
  for (const size of WIDTHS) {
    test(`AC-0028: at ${size.width} px with an urgent alert open, print leaves out the shell, the title, the banner, and the button`, async ({
      page,
    }) => {
      await marginCase();
      await watch();
      const saleId = await exampleSale();
      await page.setViewportSize(size);
      await openInvoice(page, saleId);

      const sideMenu = page.getByRole("complementary", { name: "Side menu", includeHidden: true });
      const topBar = page.getByRole("banner", { includeHidden: true });
      const titles = page.locator("h1");
      const desk = size.width >= 1024;

      // On screen the parts print must leave out are showing.
      await expect(desk ? sideMenu : topBar).toBeVisible();
      await expect(titles.filter({ visible: true })).toHaveText(["Invoice"]);
      await expect(banner(page)).toBeVisible();
      await expect(printButton(page)).toBeVisible();

      await page.emulateMedia({ media: "print" });
      await expect(invoice(page)).toBeVisible();
      await expect(sideMenu).toBeHidden();
      await expect(topBar).toBeHidden();
      for (const title of await titles.all()) await expect(title).toBeHidden();
      await expect(banner(page)).toBeHidden();
      await expect(page.getByRole("button", { name: PRINT, includeHidden: true })).toBeHidden();
      await page.emulateMedia({ media: "screen" });
    });

    test(`AC-0043: at ${size.width} px the invoice's text in print is its text on screen`, async ({ page }) => {
      const saleId = await exampleSale();
      await voidSale(saleId);
      await page.setViewportSize(size);
      await openInvoice(page, saleId);
      const text = await screenAndPrintText(page, invoice(page));
      expect(text.screen).toContain("$1,345.34");
      expect(text.print).toBe(text.screen);
    });

    test(`AC-0042: at ${size.width} px with an urgent alert open, each menu page and /sign-in print the text they show`, async ({
      page,
      browser,
    }) => {
      await marginCase();
      await watch();
      await page.setViewportSize(size);
      await page.goto("/");
      const links = page.getByRole("navigation", { name: "Primary", includeHidden: true }).first().getByRole("link", {
        includeHidden: true,
      });
      const paths = [...new Set(await links.evaluateAll((all) => all.map((a) => new URL((a as HTMLAnchorElement).href).pathname)))];
      expect(paths).toHaveLength(10);

      for (const path of paths) {
        if (path === "/alerts") await opens(page);
        else await page.goto(path);
        await expect(page).toHaveURL((url) => url.pathname === path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        const text = await screenAndPrintText(page, page.locator("body"));
        expect(text.screen, path).not.toBe("");
        expect(text.print, path).toBe(text.screen);
      }

      const signedOut = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: size });
      try {
        const signIn = await signedOut.newPage();
        await signIn.goto("/sign-in");
        await expect(signIn.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
        const text = await screenAndPrintText(signIn, signIn.locator("body"));
        expect(text.screen).toContain("Sign in");
        expect(text.print, "/sign-in").toBe(text.screen);
      } finally {
        await signedOut.close();
      }
    });
  }
});

test.describe("when there is no invoice to show", () => {
  for (const details of [true, false]) {
    test(`AC-0025: with${details ? "" : " no"} business details, a sale with no customer, an unknown id, and an invalid id show the message and a Sales link`, async ({
      page,
    }) => {
      await stockFinished();
      const cashSale = await recordSale({ lbs: 10, price: 3, date: "2026-06-03", customerId: null });
      if (!details) await removeBusinessDetails();
      for (const id of [cashSale, UNKNOWN_ID, "not-a-sale"]) {
        await page.goto(invoiceUrl(id));
        await expect(page.getByRole("navigation", { name: "Primary" }).first(), id).toBeVisible();
        expect(await mainContent(page), id).toEqual([NO_INVOICE, "Sales"]);
        await expect(page.getByRole("main").getByRole("link", { name: "Sales", exact: true }), id).toHaveAttribute(
          "href",
          "/sales",
        );
      }
    });
  }

  test("AC-0026: with no business details, a sale with a customer shows only the notice", async ({ page }) => {
    const saleId = await exampleSale();
    await removeBusinessDetails();
    await page.goto(invoiceUrl(saleId));
    await expect(page.getByRole("navigation", { name: "Primary" }).first()).toBeVisible();
    expect(await mainContent(page)).toEqual([NO_DETAILS]);
    await expect(printButton(page)).toHaveCount(0);
    await expect(invoice(page)).toHaveCount(0);
  });

  test("AC-0041: a refused read of the sale, or of a customer sale's business details, shows the Sales error view", async ({
    page,
  }) => {
    const saleId = await exampleSale();
    const cashSale = await recordSale({ lbs: 10, price: 3, date: "2026-06-03", customerId: null });
    for (const relation of ["v_sale_invoice", "business_details"] as const) {
      await revokeRead(relation);
      try {
        await page.goto(invoiceUrl(saleId));
        await expect(page.getByRole("heading", { level: 1, name: "Sales" }), relation).toBeVisible();
        await expect(page.getByRole("button", { name: "Try again", exact: true }), relation).toBeVisible();
        await expect(invoice(page), relation).toHaveCount(0);
        await expect(page.getByText(NO_INVOICE), relation).toHaveCount(0);
        await expect(page.getByText(NO_DETAILS), relation).toHaveCount(0);
        if (relation === "business_details") {
          // The details are read only for a sale with a customer.
          await page.goto(invoiceUrl(cashSale));
          expect(await mainContent(page)).toEqual([NO_INVOICE, "Sales"]);
        }
      } finally {
        await restoreReads();
      }
    }
  });
});

test.describe("page states", () => {
  test("AC-0029: the invoice, a voided invoice, both messages, and the error view pass the page-state checks", async ({
    page,
  }) => {
    const saleId = await exampleSale();
    const cashSale = await recordSale({ lbs: 10, price: 3, date: "2026-06-03", customerId: null });

    await openInvoice(page, saleId);
    await expect(invoice(page)).toBeVisible();
    expect(await checkPageState(page)).toContain(`button ${PRINT}`);
    await checkDesktopWalk(page);

    // The voided invoice also carries long text with no space or hyphen to break at. At 320 px neither
    // value runs past its own box or the card's, so it wraps rather than being clipped, and the page
    // does not widen (checkPageState).
    const longAddressLine = "accounts@prairiesmokehousewholesalemeats.example";
    const longName = "FultonMarketDelicatessenAndCateringTestAccount";
    await query(`update business_details set address = $1`, [`1200 Test Road\n${longAddressLine}`]);
    await query(`update customers set name = $1 where id = $2`, [longName, CUSTOMER_ID]);
    await voidSale(saleId);
    await openInvoice(page, saleId);
    await expect(page.getByText("Void", { exact: true })).toBeVisible();
    await expect(invoice(page)).toContainText(longAddressLine);
    await expect(invoice(page)).toContainText(longName);
    await page.setViewportSize({ width: 320, height: 640 });
    const overflow = await invoice(page).evaluate((card, texts) => {
      const lines = [...card.querySelectorAll("p")].filter((p) => texts.some((text) => p.textContent?.includes(text)));
      return {
        lines: lines.length,
        over: [card, ...lines].filter((box) => box.scrollWidth > box.clientWidth).map((box) => box.tagName),
      };
    }, [longAddressLine, longName]);
    expect(overflow).toEqual({ lines: 2, over: [] });
    await checkPageState(page);
    await checkDesktopWalk(page);

    await page.goto(invoiceUrl(cashSale));
    await expect(page.getByText(NO_INVOICE, { exact: true })).toBeVisible();
    await checkPageState(page);
    await checkDesktopWalk(page);

    await removeBusinessDetails();
    await page.goto(invoiceUrl(saleId));
    await expect(page.getByText(NO_DETAILS, { exact: true })).toBeVisible();
    await checkPageState(page);
    await checkDesktopWalk(page);

    await revokeRead("v_sale_invoice");
    try {
      await page.goto(invoiceUrl(saleId));
      await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
      await checkPageState(page);
      await checkDesktopWalk(page);
    } finally {
      await restoreReads();
    }
  });
});

test.describe("access", () => {
  test.describe("signed in as a non-operator", () => {
    test.use({ storageState: NON_OPERATOR_STATE });

    test("AC-0030: an invoice address shows the not-allowed page and no invoice", async ({ page }) => {
      const saleId = await exampleSale();
      await page.goto(invoiceUrl(saleId));
      await expect(page.getByText(NOT_ALLOWED, { exact: true })).toBeVisible();
      await expect(invoice(page)).toHaveCount(0);
      await expect(page.getByText("S-7001")).toHaveCount(0);
      await expect(page.getByText(BUSINESS.name)).toHaveCount(0);
    });
  });

  test.describe("signed out", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("AC-0031: an invoice address lands on the sign-in page", async ({ page }) => {
      await page.goto(invoiceUrl(CUSTOMER_ID));
      await expect(page).toHaveURL(/\/sign-in$/);
    });
  });
});

test.describe("the Invoice links on Sales", () => {
  const INVOICE_HREF = /^\/sales\/[0-9a-f-]{36}\/invoice$/;
  const INVOICE_URL = /\/sales\/[0-9a-f-]{36}\/invoice$/;

  test("AC-0017: the saved result of a sale with a customer offers Invoice, which opens that sale's invoice", async ({
    page,
  }) => {
    await fixtureWithPrice();
    const f = await openForm(page);
    await fillSale(f, { lbs: "100", customer: "Fulton Market Deli", date: "2026-10-08" });
    await f.save.click();
    await expect(f.result.getByRole("heading", { name: SAVED_HEADING })).toBeVisible();
    const [number = ""] = await saleNumbers();

    const link = f.result.getByRole("link", { name: "Invoice", exact: true });
    await expect(link).toHaveAttribute("href", INVOICE_HREF);
    await link.click();
    await expect(page).toHaveURL(INVOICE_URL);
    await expect(factValue(invoice(page), "Invoice number")).toHaveText(number);
  });

  test("AC-0018: each Recent sales row whose sale has a customer, voided or not, offers Invoice to its own invoice", async ({
    page,
  }) => {
    await fixtureWithPrice();
    const openId = await seedSale(100, "2026-10-08", 3.29, CUSTOMER_ID);
    const voidedId = await seedSale(200, "2026-10-08", 3.29, CUSTOMER_ID);
    await voidSale(voidedId);
    // saleNumbers lists the sales oldest first.
    const [openNumber = "", voidedNumber = ""] = await saleNumbers();
    await openForm(page);

    for (const [number, id] of [
      [openNumber, openId],
      [voidedNumber, voidedId],
    ] as const) {
      const link = recentItem(page, number).getByRole("link", { name: "Invoice", exact: true });
      await expect(link, number).toHaveAttribute("href", invoiceUrl(id));
    }
    await recentItem(page, voidedNumber).getByRole("link", { name: "Invoice", exact: true }).click();
    await expect(page).toHaveURL(invoiceUrl(voidedId));
    await expect(factValue(invoice(page), "Invoice number")).toHaveText(voidedNumber);
  });

  test("AC-0019: a sale with no customer offers no Invoice link, in its saved result or its Recent sales row", async ({
    page,
  }) => {
    await fixtureWithPrice();
    const f = await openForm(page);
    await fillSale(f, { lbs: "100", date: "2026-10-08" });
    await f.save.click();
    await expect(f.result.getByRole("heading", { name: SAVED_HEADING })).toBeVisible();
    const [number = ""] = await saleNumbers();
    await expect(f.result.getByText("No customer", { exact: true })).toBeVisible();
    await expect(f.result.getByRole("link", { name: "Invoice" })).toHaveCount(0);
    await expect(recentItem(page, number)).toBeVisible();
    await expect(recentItem(page, number).getByRole("link", { name: "Invoice" })).toHaveCount(0);
  });
});
