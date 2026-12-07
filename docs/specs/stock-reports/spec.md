# Spec: stock-reports

- **Status:** Shipped (superseded in part by spec:review-nits-2026-12 AC-0013: on /reports the Today link carries aria-current="true"; everything else stands) <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome Guardrail, Boundary, Product-to-experience handoff, and `stock-reports` delivery contract in the intent [`docs/product/intents/stock-reports.md`](../../product/intents/stock-reports.md); the hard rules in [`AGENTS.md`](../../../AGENTS.md); [`SYSTEM-SPEC.md`](../../../SYSTEM-SPEC.md) §4 and §11; the Access model in [`docs/architecture/overview.md`](../../architecture/overview.md)
- **Brief:** none
- **Discovery:** intent:stock-reports
- **Depends on:** spec:sale-invoice, spec:stock-by-batch
- **Contract:** none (one read function that only this app calls; no published interface)
- **Shape:** mixed
- **Risk triggers:** security-boundary, structural-interface, persistent-representation

> **Spec contract:** this document defines what "done" means. The implementing
> PR must match this spec, or update it. Verification must be derivable from it.
>
> **Not every section is contract.** `Agent Rules`, `Testing Strategy` and
> `Acceptance Criteria` define completion. `Durable Outputs` is also protected
> after approval: changing it needs an amendment (new-spec's
> `references/spec-and-plan-contract.md`, "What needs an amendment after
> approval"). `Outcome`, `What Changes`, `Follow-ons` and `Assumptions` are
> working material: an author corrects them in place as the work teaches,
> without an amendment and without a review round. A review finding against
> working material is advisory and cannot block.

The owners the `Constrained by` line names state the rules this work follows. The sections below are this spec's own limits. This spec is written against `main` with `sale-invoice` and `stock-by-batch` merged: `main` at `8520bfb`, `feat/sale-invoice` at `787cf7d`, and `feat/stock-by-batch` at `6c7b400`.

## Outcome

On `/reports`, opened from a "Reports" link on Today, the business owner picks a From and a To date, this month by default, and sees, for each active raw product and each inactive one with a receipt in the period, its receipts, lbs received, average paid, and lowest and highest cost per lb paid, each of the last two with its vendor and received date, counted over the receipts in that period that are not voided, at their current weight and cost. Success is naming, from Reports alone, the vendor who sold a raw product cheapest in a period and that cost, and printing the report without the app shell.

## What Changes

- The read function `raw_cost_report(p_from date, p_to date)`, one row per raw product: a new migration in `supabase/migrations/`.
- Its row type: `src/lib/database.types.ts`, regenerated.
- The period check and the report read: a new module in `src/lib/`.
- The page `/reports`, with its period form, its report, its error view, and a "Print or save as PDF" button: a new folder `src/app/reports/`.
- The page shell, so `/reports` shows the urgent banner and the "Alerts couldn't be checked." line while the menu marks Today: `src/app/page-header.tsx`.
- The invoice's print rule in `src/app/globals.css`, widened so it also leaves the app shell out of the report's printout, and the print button, moved out of the invoice folder so both pages share it: `src/app/sales/[saleId]/invoice/`.
- A "Reports" link at the end of Today's "Sales and stock value" section: `src/app/home/sales-and-stock.tsx`.
- The access suite's fixture, which calls every public function: `test/access.test.ts`.
- The reads list, the costing reference, and the overview's rows: `SYSTEM-SPEC.md`, `docs/costing.md`, `docs/architecture/overview.md`.

## Durable Outputs

This spec, its plan, and its verification ledger are kept under `docs/specs/stock-reports/`. At closeout, the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current product truth: the reads | SYSTEM-SPEC's data model lists every derived read. | `SYSTEM-SPEC.md`, §4 "Derived reads (views)" | `work-loop` implementer | An entry names `raw_cost_report`, its two dates, its columns, which products it lists, which receipts it counts, and its tie rule. | `close-work` reads the entry against the migration. |
| Current product truth: the money figures | The costing reference lists every view and function that holds cost math, and the suites that check it. | `docs/costing.md`: its opening lists of functions and suites, and a section on cost paid over a period | `work-loop` implementer | The opening lists name `raw_cost_report` and its suite. The section gives the average paid's formula, its rounding to 4 places, and AC-0004's example. | `close-work` reads it against the function. |
| Current architecture: the screens | The overview's `src/app` row describes each page, Today's sections, and which pages show the urgent banner. | `docs/architecture/overview.md`, the `src/app` row | `work-loop` implementer | The row names `/reports`, what it shows, its date defaults and refusal message, that the menu marks Today while it is open and the urgent banner and the "Alerts couldn't be checked." line still show, the "Reports" link on Today, and that the print rule covers the report. | `close-work` reads the row whole against the code. |
| Current architecture: the database and access | The `supabase/migrations/` row and the Access model's table list each function and who may call it. | `docs/architecture/overview.md`, the `supabase/migrations/` row and the Access model's table | `work-loop` implementer | Both name `raw_cost_report`, that it runs as the caller and writes nothing, and that only `authenticated` may execute it, with operators allowed and every other caller refused. | `close-work` reads both against the migration. |
| Current architecture: the data layer | The overview's `src/lib/` row describes each typed read. | `docs/architecture/overview.md`, the `src/lib/` row | `work-loop` implementer | The row names the new module, its period check, and its complete read. | `close-work` reads the row against `src/lib/`. |
| Current architecture: the test suites | The overview's `test/` and `test/e2e/` rows list each suite. | `docs/architecture/overview.md`, the `test/` and `test/e2e/` rows | `work-loop` implementer | The rows list this spec's new suites. | `close-work` reads both rows whole. |
| Decision record | The coordinating session's choices of 2026-12-06 and 2026-12-07, on the owner's delegation. Each is current behavior in one home: the function, the products shown, the receipt count, and the tie rule in the `SYSTEM-SPEC.md` §4 entry; the average paid in `docs/costing.md`; the dates and their message, the link, the menu marking, the urgent banner and the "Alerts couldn't be checked." line kept on `/reports`, and the shared print rule in the overview's `src/app` row. A home also states the reason given with a choice, and four were given: a function, because only a function takes the period and still works out every figure in the database; the latest receipt on a tie, because that is the vendor the owner would call back; the count and the average paid, for the reasons in the intent's Decomposition decisions; and the banner and the line, because the urgent signal should not vanish because the menu marks Today. | The three homes named in Applicability | Owner | Function, products shown, count, and ties: AC-0001, AC-0002, AC-0006, AC-0013. Average: AC-0004. Dates, link, menu, banner, and print: AC-0017, AC-0018, AC-0023, AC-0030, AC-0020, AC-0021, AC-0045, AC-0046, AC-0034, AC-0035. Each home's sentence giving the reason this row names for its choice. | `close-work` reads each home against its criteria and for the four reasons this row names. |
| Accepted risk | The owner accepted on 2026-12-06 that the report may show the same low and high for most products until the business is known to buy at moving prices. | The intent's De-risk section, which keeps the check that decides the bet | Owner | The intent's "Owner's choice" line and its `validation_hook` | `close-work` confirms the intent still holds both. |
| Delivery coordination | The intent names this spec as its leaf. | The intent's Decomposition; this spec's `Discovery` line | Lifecycle: `new-spec`, then `work-loop` | `navigate-intents` shows `spec:stock-reports` under `intent:stock-reports` with no delivery diagnostic. | `close-work` runs the navigator's record query for the intent. |
| User documentation | None. Meat Ops has no user guide. | None | None | None | None |
| Release history | None. The app has no version. | None | None | None | None |

## Agent Rules

### Always do

- Keep every figure, control name, role, and Tab order the existing pages show, except where an acceptance criterion below changes one.
- Take "today" and "this month" from the app's today (`src/lib/app-today.ts`).
- Run the folder check and the test commands `AGENTS.md` gives for the folder's stack.
- Stop any app or test server you start by its own PID.

### Ask first

- Changing an expectation in an existing test beyond what AC-0039 allows.
- Adding a link to the menu.
- Applying the migration to the hosted project.
- Stopping any service of a local Supabase stack.

### Never do

- Add a dependency to `package.json`.
- Add a page or a route other than `/reports`.

## Testing Strategy

- **TDD against the local stack in Vitest (AC-0001, AC-0002, AC-0003, AC-0004, AC-0005, AC-0006, AC-0007, AC-0008, AC-0009, AC-0010, AC-0011, AC-0012, AC-0013, AC-0014, AC-0015, AC-0016):** each is a row, a figure, an order, a refusal, a privilege, or a read the database returns, checked against worked examples, each role, and the catalog.
- **TDD in Vitest, pure (AC-0017, AC-0018, AC-0019):** the period is worked out from the address and a given today, so a pure function decides each case.
- **Visual / manual QA exercised by the end-to-end (E2E) browser suite (AC-0020, AC-0021, AC-0022, AC-0023, AC-0024, AC-0025, AC-0026, AC-0027, AC-0028, AC-0029, AC-0030, AC-0031, AC-0032, AC-0033, AC-0034, AC-0035, AC-0036, AC-0037, AC-0040, AC-0041, AC-0042, AC-0043, AC-0044, AC-0045, AC-0046, AC-0047):** each is a link, a heading, a line, a figure, a message, a printed state, or a layout the owner meets, read from the page's roles, text, element boxes, and print emulation, against the rows the test seeded.
- **Goal-based check over the whole suite (AC-0038):** the full suite passes.
- **Goal-based check, recorded in the verification ledger (AC-0039):** a read of the branch's test diff against the criterion's rule.

## Acceptance Criteria

A **period receipt** of a product, for a From and a To date, is a lot of that product that is not voided and whose `received_date` is on or after From and on or before To. `/reports` **shows a report** when an operator opens it, its period is not refused, and the report read succeeds. It **refuses the period** when an operator opens it and AC-0018 refuses the period; it then reads no report.

### The read function

- [x] **AC-0001.** For a period, `raw_cost_report` returns one row for each active raw product and one for each inactive raw product with a period receipt, and no other row: with an active raw product with no receipt, an inactive raw product with a period receipt, an inactive raw product whose only receipt falls outside the period, and a finished product, it returns rows for exactly the first two.
- [x] **AC-0002.** A row's `receipts` is the number of its product's period receipts: a receipt on From and one on To count, and one the day before From, one the day after To, and a voided one in the period do not.
- [x] **AC-0003.** A row's `lbs_received` is the sum of its period receipts' `current_weight_lbs`: after one of them is corrected to a new weight, the sum uses the corrected weight.
- [x] **AC-0004.** A row's `average_paid` is the sum of `current_weight_lbs` times `current_unit_cost` over its period receipts, divided by the sum of their `current_weight_lbs`, rounded to 4 places: with receipts of 300 lbs at $1.6800/lb and 700 lbs at $1.8125/lb of the made-up raw product RAW-TOM, it is 1.7728, where the plain mean of the two costs rounds to 1.7463. After the first receipt is corrected to 400 lbs at $1.5000/lb, it is 1.6989.
- [x] **AC-0005.** A row's `lowest_paid` is the least `current_unit_cost` among its period receipts, and its `highest_paid` is the greatest: with AC-0004's receipts they are 1.6800 and 1.8125, and after AC-0004's correction `lowest_paid` is 1.5000.
- [x] **AC-0006.** For each of the lowest and the highest cost, the row's vendor and received date are those of the latest period receipt at that cost, latest by `received_date` and then by the order entered: with two period receipts at the same cost on one date from different vendors, entered in the reverse of their lot numbers' order, the row names the vendor of the one entered second.
- [x] **AC-0007.** A row whose product has no period receipt has `receipts` 0, `lbs_received` 0, and every other figure, vendor, and date null.
- [x] **AC-0008.** The rows run in product code order.
- [x] **AC-0009.** An operator's call with a null From or a null To fails with the message `raw_cost_report: from and to dates are required`.
- [x] **AC-0010.** An operator's call with From after To fails with the message `raw_cost_report: from date must be on or before to date`.
- [x] **AC-0011.** A call by a signed-in user who is not an operator fails with SQLSTATE `42501` and the message `raw_cost_report: not allowed (caller is not an operator)`.
- [x] **AC-0012.** In the catalog, `public`, `anon`, and `service_role` hold no EXECUTE on `raw_cost_report`, and `authenticated` holds EXECUTE.
- [x] **AC-0013.** `raw_cost_report`'s catalog entry runs as the caller, is declared stable, and sets `search_path` to the empty string, exactly: `prosecdef` false, `provolatile` `s`, and `proconfig` holding exactly one element, `search_path=""`.
- [x] **AC-0014.** An operator's call of `raw_cost_report` for a period with period receipts returns its rows inside a transaction set read only, so the call attempts no write.

### The read

- [x] **AC-0015.** The report read returns one line for each row `raw_cost_report` returns, each once, in its order: with `max_rows` + 1 active raw products, where `max_rows` is the most rows one database read returns, read from `supabase/config.toml`, it returns `max_rows` + 1 lines.
- [x] **AC-0016.** When the database refuses the call, the report read throws an error whose message starts with the read's name and ` failed:`, and returns no lines.

### The period

- [x] **AC-0017.** With neither `from` nor `to` in the address, the period runs from the first day of the app's month to the app's today: with today 2026-12-06, it is 2026-12-01 to 2026-12-06, and with today 2026-12-01, it is 2026-12-01 to 2026-12-01.
- [x] **AC-0018.** The period is refused when the address holds a `from` or a `to` whose value is not a real calendar date written YYYY-MM-DD with a year from 100 to 9999, an empty value included, or when From is after To: each of From `2026-02-30`, To `2026-13-01`, From `12/01/2026`, From `0099-12-01`, From `2026-11-15` with an empty To, an empty From with To `2026-12-06`, From `2026-12-01` with To `2026-11-30`, and From `2026-12-07` with no `to` and today 2026-12-06 is refused.
- [x] **AC-0019.** When the address holds only one of `from` and `to`, the absent one takes its default from AC-0017: From `2026-11-15` with no `to` and today 2026-12-06 gives 2026-11-15 to 2026-12-06.

### The Reports page

- [x] **AC-0020.** Today's "Sales and stock value" section ends with a link named "Reports" to `/reports`, and following it opens the Reports page.
- [x] **AC-0021.** While `/reports` shows a report or refuses the period, the menu's Today link carries `aria-current="page"` and no other menu link carries it.
- [x] **AC-0022.** While `/reports` shows a report or refuses the period, its page title is "Reports".
- [x] **AC-0040.** While `/reports` shows a report or refuses the period, it has a form with date fields labelled "From" and "To" and a button named "Show report".
- [x] **AC-0041.** While `/reports` shows a report, it shows a section headed "Cost paid by raw product" below the form.
- [x] **AC-0023.** Submitting the form loads `/reports` with the chosen dates in the address as `from` and `to`, and the fields hold them.
- [x] **AC-0024.** While `/reports` shows a report, the section's first line names the period in Today's date format: `?from=2026-12-01&to=2026-12-06` reads "Dec 1, 2026 to Dec 6, 2026".
- [x] **AC-0025.** While `/reports` shows a report, the section holds one entry for each row `raw_cost_report` returns for that period, in its order, each headed by the product's code and description.
- [x] **AC-0026.** An entry whose product has a period receipt shows, labelled, "Receipts", "Lbs received", "Average paid", "Lowest paid", and "Highest paid", and each of "Lowest paid" and "Highest paid" also shows its vendor and its received date.
- [x] **AC-0027.** An entry's figures read as the app formats them: with AC-0004's receipts from the made-up vendors "Prairie Test Meats" on 2026-12-02 and "North Test Packers" on 2026-12-04, and the period 2026-12-01 to 2026-12-06, RAW-TOM's entry reads "2", "1,000 lbs", "$1.7728/lb", "$1.6800/lb" with "Prairie Test Meats" and "Dec 2, 2026", and "$1.8125/lb" with "North Test Packers" and "Dec 4, 2026".
- [x] **AC-0028.** An entry whose product has no period receipt shows "No receipts in this period." and no figure.
- [x] **AC-0029.** When no raw product is active and none has a period receipt, so `raw_cost_report` returns no row, the only text the section shows below its heading and period line is "No raw products to show."
- [x] **AC-0030.** While `/reports` refuses the period, it shows "Enter a From date on or before the To date, like 2026-12-01." and no section headed "Cost paid by raw product".
- [x] **AC-0031.** A signed-out visit to `/reports` goes to `/sign-in`.
- [x] **AC-0042.** A signed-in user who is not an operator sees on `/reports` the not-allowed view the other pages show, and no section headed "Cost paid by raw product".
- [x] **AC-0032.** When the database refuses the report read, `/reports` shows an error view headed "Reports" with the text "Couldn't load this page." and a button named "Try again", and no section headed "Cost paid by raw product".
- [x] **AC-0045.** While `/reports` shows a report or refuses the period, an urgent alert is open, and the watch does not fail, it shows below its title the urgent banner every page the menus list outside Today and Alerts shows, reading "1 urgent alert needs you." for one alert and linking to `/alerts`.
- [x] **AC-0046.** While `/reports` shows a report or refuses the period and the watch fails, it shows "Alerts couldn't be checked." below its title, as every page the menus list outside Today and Alerts shows it.

### Print

- [x] **AC-0033.** While `/reports` shows a report, it has a button named "Print or save as PDF" that opens the browser's print dialog.
- [x] **AC-0043.** While `/reports` refuses the period, it has no button named "Print or save as PDF".
- [x] **AC-0034.** While `/reports` shows a report, with an urgent alert open and again with the watch failed, at a width under 1024 px and at a width of 1024 px or more, the page in print shows none of these: the side menu, the phone top bar, the page title, the urgent banner, the line "Alerts couldn't be checked.", the period form, and the "Print or save as PDF" button.
- [x] **AC-0035.** While `/reports` shows a report, at the widths AC-0034 names, the page in print shows the section heading, the period line, and every entry.

### Layout and access

- [x] **AC-0036.** With the long values set, at 390 px, 1024 px, and 1280 px, at the default text size and with the browser's text size at 20 px, `/reports` does not scroll sideways. The long values: one period receipt of a raw product whose description is 120 characters, from a vendor whose name is 60 characters with no space, of 1,234,567.891 lbs at $12,345.6789/lb, so one entry shows every long value, with that vendor as both its lowest and its highest.
- [x] **AC-0044.** With AC-0036's long values set, at the widths and text sizes AC-0036 names, each lbs figure, cost, and date in an entry stays on one line inside the element that holds that one value.
- [x] **AC-0037.** The browser suite's per-state check, `checkPageState` in `test/e2e/a11y.ts`, reports no violation on `/reports` with entries of products with and without period receipts, with no row, with the period refused, and with the error view.

### Regressions

- [x] **AC-0038.** The full suite passes, run as `AGENTS.md` gives for the folder's stack.
- [x] **AC-0047.** Today and Alerts keep their banner rule: `test/e2e/home.spec.ts`'s tests "AC-0006: with one urgent alert open, the Urgent alerts region is absent on / and /alerts and present on the eight other pages the menus list" and "AC-0021, AC-0022: when the watch fails the section reads Alerts couldn't be checked. and no Urgent alerts region shows", and `test/e2e/alerts.spec.ts`'s test "AC-0013: /alerts shows no banner", pass.
- [x] **AC-0039.** Read from the branch point with `main`, which holds `sale-invoice` and `stock-by-batch`, tracked and untracked, no expectation in an existing test file changes. A test, a fixture call, or a list entry added to an existing file is not a changed expectation. A change the owner approves under Ask first, recorded in the verification ledger with its date, its file, its test title, and its assertion text, is allowed.

## Follow-ons

none

## Assumptions

- Defaulted: Product: the labels and texts. Default: the page title "Reports", the section heading "Cost paid by raw product", the button "Show report", the labels "Receipts", "Lbs received", "Lowest paid", and "Highest paid", and the texts "No receipts in this period." and "No raw products to show."; if wrong: the strings and AC-0022, AC-0026, AC-0028, and AC-0029 change (settled by: the owner).
- Defaulted: Technical: the hosted project. Default: the build changes only the local stacks, and the migration reaches the hosted project later with the owner's approval, in the order the overview's "The hosted project" section gives; if wrong: a hosted push task joins the plan (settled by: the owner).
- Technical: experience-design pack not installed: design intent for this surface is ungrounded. The look of Today and the invoice page stands in.
- Product: the business owner's own meaning of "highest and lowest range of product" is unknown, so whether cost paid is the range they meant is ungrounded. The intent's Unresolved questions hold the default and what a different meaning would add.
- Product: until the business is known to buy at moving prices, the report may show the same lowest and highest cost for most products: accepted by the owner on 2026-12-06 (the intent's De-risk).
- Technical: `stock-by-batch` and `sale-invoice` are not merged on 2026-12-06. If either changes before it merges, the base commits named above move, and AC-0039's read uses the branch point as it stands at the build.
