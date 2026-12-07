# Plan: stock-reports

- **Spec:** [`spec.md`](spec.md)
- **Status:** Executing <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the Access model and the Areas table in `docs/architecture/overview.md`. Analogous production work: `price_what_if` in `supabase/migrations/20261009070619_menu_pricing.sql` (a caller-run read function with an operator check, input refusals, revoke, and grant), `readAllPages` in `src/lib/trace.ts` as widened by `stock-by-batch` (the complete paged read), the invoice page `src/app/sales/[saleId]/invoice/page.tsx` with its print rule in `src/app/globals.css` (both from `sale-invoice`), `parseListSearch` in `src/lib/list-search.ts` (a date from the address), `WhatIfRow` in `src/lib/pricing.ts` (a function's nullable columns typed by hand), `PageShell` in `src/app/page-header.tsx` (the banner rule), and `src/app/sales/error.tsx` with `PageError` (a page's own error view). Their tests: `test/pricing.test.ts` (the what-if's refusals), `test/access.test.ts` (every function walked), `test/e2e/sale-invoice.spec.ts` (print emulation), and `test/e2e/home.spec.ts`. Named uncertainty: whether the Data API reports a row count for a set-returning function is `implementation-discovered` (T2).

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open.
> Execution observations belong in `docs/specs/stock-reports/notes/verification-ledger.md`.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place while no attempt is open.

## Approach

One migration adds `raw_cost_report`, and its suite proves the rows, figures, ties, refusals, and access against the engine's own receipts, corrections, and voids before anything calls it. The data layer then gains the period check and the complete report read. The page, the shared print rule, and Today's link come next, with the browser suite. The durable docs and the full run close the work. The riskiest part is the complete read: it rests on the Data API counting a function's rows, which T2 settles first.

## Constraints

- `AGENTS.md` hard rules 2, 3, 4, 6, 7, and 8, and `SYSTEM-SPEC.md` §11.
- The Access model in `docs/architecture/overview.md`: no `anon` or `service_role` EXECUTE on any `public` function, and a non-operator's call fails with `42501`.
- The build branch starts from `main` after `sale-invoice` (PR #71) and `stock-by-batch` merge, because it widens the invoice's print rule and reuses `readAllPages`'s widened form. The coordinating session cut it from `feat/sale-invoice` at `a043c7d` on 2026-12-07 so the build could start before #71 merged; it is rebased onto `origin/main` before its pull request.
- Test setup writes the ledger only through the operations (`test/db.ts`). Every vendor, product, and figure in a test is made up.
- Every install is `npm ci --ignore-scripts`. Before any reset or test run, run the folder check in `AGENTS.md`. The coordinating session picks the build folder's stack: on stack A the full run is `npm test`, and on stack B it is `E2E_PORT=3200 npm test`.
- The stack holds only this branch's migrations whenever T1 runs `npm run gen:types` and at every test run. When the folder check lists no other folder on the stack, rebuild it from this folder's migrations by the `AGENTS.md` setup step for that stack. Before that rebuild drops another folder's migrations, the coordinating session has that folder rebuild from its own migrations before its next `npm run gen:types` or test run.
- Tailwind v4 scans the docs, so this plan and the spec name no utility class.

## Construction tests

Most construction tests live under each task's `Tests:`.

**Integration tests:** `test/access.test.ts` walks every function in `public`. Its fixture must call each one as the operator (its `exercised` set), and its non-operator and `service_role` walks need valid arguments for it, so T1 adds `raw_cost_report` to both. That suite's existing check that `anon` and `service_role` hold no EXECUTE on any public function then covers it too, beside AC-0012's own catalog check.

**Manual verification:** AC-0039's diff read, in T5.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| `SYSTEM-SPEC.md` §4 derived reads | T4 | The `raw_cost_report` entry | `close-work` reads it against the migration. |
| `docs/costing.md` opening lists and the cost-paid section | T4 | The entries and AC-0004's example | `close-work` reads them against the function. |
| Overview `src/app`, `supabase/migrations/`, Access model, and `src/lib/` rows | T4 | The edited rows | `close-work` reads each row whole. |
| Overview `test/` and `test/e2e/` rows | T4 | The new suites named | `close-work` reads both rows. |
| Decision record | T1, T2, T3, T4 | The criteria the spec's Decision record row names, green; its three homes written in T4 | `close-work` reads each home. |
| Accepted risk | none (already in the intent) | The intent's De-risk section | `close-work` confirms it. |
| Delivery coordination | T1 | The spec's `Discovery` line | The navigator's record query for `intent:stock-reports` |

The design facts the code cannot show have their homes in the spec's Decision record row.

## Design (LLD)

### Design decisions

- `raw_cost_report` is a function, not a view, because the period is the caller's and every figure, the lbs total, the average, and the lowest and highest cost, is worked out in the database (`SYSTEM-SPEC.md` §11). A view of receipts would leave the totals to the page. Traces to AC-0001 to AC-0008.
- It follows `price_what_if`: `language plpgsql stable security invoker`, `set search_path = ''`, the operator check first, then the input checks, then one query. That query calls no volatile function, so the call writes nothing. Declaring it stable does not by itself stop a write made through a volatile function it calls, so AC-0014 runs the call in a read-only transaction, where Postgres refuses every write. Traces to AC-0009 to AC-0014.
- The report read pages through the function's result with `readAllPages`, keyed on `product_id`, ordered by `code`. Codes are unique, so the order is total, and offset pages neither repeat nor skip a row while the set holds still. Traces to AC-0015.
- The period is worked out from the address and the app's today by a pure function in the new `src/lib/` module, so the page and its tests share one rule. Traces to AC-0017 to AC-0019 and AC-0030.
- The menu marks Today while Reports is open (`current="today"`), the way the invoice page marks Sales, so the menu and every page's pinned menu tests stay as they are. `PageShell` today hides the urgent banner and the watch failure line whenever `current` is `today`, because Today lists the open alerts itself. `/reports` lists none, so `PageShell` gains the smallest rule that singles out `/reports` and keeps the banner there while the menu marks Today (its form is `implementation-discovered`). Today and Alerts keep showing no banner, as AC-0047's three tests pin. Traces to AC-0021, AC-0045, and AC-0046.

Owned by: T1, T2, T3

### Data & schema

- Returns, per raw product: `product_id`, `code`, `description`, `receipts` (integer), `lbs_received`, `average_paid`, `lowest_paid`, `lowest_vendor`, `lowest_received`, `highest_paid`, `highest_vendor`, `highest_received`.
- One query:
  - `r`: the period receipts, from `lots` joined to `vendors`, keeping `current_weight_lbs`, `current_unit_cost`, the vendor's name, `received_date`, and `receipt_seq`;
  - per product: `count(*)`, `sum(weight)`, and `round(sum(weight * cost) / sum(weight), 4)`;
  - the lowest: `distinct on (product_id)` over `r` ordered by cost ascending, then `received_date` descending, then `receipt_seq` descending; the highest the same with cost descending;
  - then `products` where `kind = 'raw'` and (`active` or it has a period receipt), left-joined to the three, with `coalesce` to 0 for the count and the lbs, ordered by `code`.
- Then `revoke all ... from public, anon, authenticated, service_role` and `grant execute ... to authenticated`, as `price_what_if`'s migration does.
- The average never divides by 0: a product's sum of weights covers only its period receipts, and `lots.weight_lbs` and `lots.corrected_weight_lbs` each carry `check (... > 0)`, so the sum is above 0 whenever the product has a period receipt. A product with none takes no average.
- A rolled-back probe on stack A on 2026-12-06 ran this query over receipts made through `receive_lot`, `void_receipt`, and `correct_receipt`. It returned 1.7728 against a plain mean of 1.7463 for AC-0004's receipts, 1.6989 and 1.5000 after the correction, the later-entered vendor on a same-date tie, 0 and nulls for an active product with no receipt, an inactive product with a period receipt, and no row for one whose receipt fell outside the period. It also showed that `receive_lot` refuses an inactive product, so a test makes a product inactive after its receipts.
- A rolled-back probe on stack A on 2026-12-07 ran `set transaction read only` after a session's earlier statements. Postgres accepted it, and then refused an `update` inside a PL/pgSQL block with "cannot execute UPDATE in a read-only transaction".
- Traces to AC-0001 to AC-0013.

Owned by: T1

### Interfaces & contracts

- The new module in `src/lib/` exports the period function and the report read. The period function takes the address's `from` and `to` and the app's today, and returns either the period's two dates or a refusal. It reuses `isCalendarDate` from `src/lib/batch-input.ts` and the year bound of 100 to 9999 that `parseListSearch` applies to a date, without changing either.
- The report read calls `raw_cost_report` through the typed client and returns typed lines. The generated types mark no column of a function's result nullable, but `average_paid`, the two costs, the two vendors, and the two dates arrive null for a product with no period receipt (AC-0007). So the read types those columns as nullable by hand, as `WhatIfRow` in `src/lib/pricing.ts` does for `price_what_if`, and every figure stays a number from the database. It throws `<read name> failed: <message>` on a refused call or on `readAllPages`'s count-change error, as every read in `src/lib/home.ts` words its failure.
- `implementation-discovered`: how a page read of the function gets its row count. Discovery predicate: whether `rpc(..., { count: "exact" })` with `.order()` and `.range()` returns a count for a set-returning function on the local stack. Constraint: the read never returns a short list. Required outcome: AC-0015. Verification mode: TDD against the stack. Kill condition: if the Data API gives no count, T2 stops and asks the coordinating session before any other paging scheme.
- Traces to AC-0015 to AC-0019.

Owned by: T2

### Component / module decomposition

- `src/app/reports/page.tsx`: settles who is asking as Today does (sign-in redirect, then `isOperator`, else `NotAllowed`), works out the period, then reads the report in a bare call so a failed read reaches the page's own error view.
- `src/app/reports/error.tsx`: `PageError` with the heading "Reports", as `src/app/sales/error.tsx` does. Without it, the root `src/app/error.tsx`, which is Today's, would answer.
- The period form is a GET form to `/reports` with two date fields and the "Show report" button. It hides in print.
- The report section carries the mark the print rule looks for. Each entry is a card headed by code and description, with labelled values through the app's `Facts` part or one like it (`implementation-discovered`, checked by AC-0026, AC-0036, and AC-0044).
- The "Print or save as PDF" button moves from the invoice folder to `src/app/print-button.tsx`, and the invoice page imports it from there.
- The print rule's `:has()` widens from the invoice's mark to the invoice's or the report's.
- `src/app/home/sales-and-stock.tsx` ends its section with the "Reports" link, styled as Open alerts' "See alerts" link.
- Traces to AC-0020 to AC-0037 and AC-0040 to AC-0046.

Owned by: T3

### Behavior & rules

- Lbs through `formatWeight`, costs through `formatCostPerLb`, dates through `formatDate`, and the receipt count as a plain whole number, as Today shows its list counts.
- The period line is "<From> to <To>" in `formatDate`'s form.
- A refused period shows the message and no report. The form stays, and a field whose address text is not a date shows empty.
- Traces to AC-0024 to AC-0030.

Owned by: T3

### Failure, edge cases & resilience

- A refused call or a count change throws, and `/reports` shows its own error view.
- The function's own refusals (AC-0009, AC-0010) back up the page's check: a page that let a bad period through would reach the error view, not a wrong report.
- The work per call is bounded by the receipts in the `lots` table, not by the period's length.
- Traces to AC-0009, AC-0010, AC-0016, and AC-0032.

Owned by: T1, T2

### Quality attributes (NFRs)

- Layout and access checks reuse `expectNoSidewaysScroll`, `setLook`, `WIDTHS`, and `TEXT_SIZES` from `test/e2e/home-page.ts` and `checkPageState` from `test/e2e/a11y.ts`.

Owned by: T3

## Tasks

### T1: The function returns the rows, figures, ties, refusals, and access the criteria name

**Depends on:** none
**Touches:** `supabase/migrations/*_raw_cost_report.sql`, `src/lib/database.types.ts`, `test/db.ts`, `test/raw-cost-report.test.ts`, `test/access.test.ts`

**Tests:**
- A new Vitest file, `test/raw-cost-report.test.ts`, against the local stack, set up through the operations in `test/db.ts`, with made-up vendors and products (TDD).
- AC-0002, AC-0003, AC-0007, and AC-0008: each seeded as its criterion states, with the function's rows compared against the lots read with SQL.
- AC-0009 and AC-0010: each refusal's message compared whole, as `test/pricing.test.ts` compares the what-if's.
- AC-0001: a product is made inactive after its receipt, since `receive_lot` refuses an inactive product.
- AC-0004 and AC-0005: figures read as text, as `test/home-figures.test.ts` reads `v_stock_value`, so 1.7728 is compared exactly.
- AC-0006: the two tied receipts carry explicit lot numbers in the reverse of their entry order, and the expected vendor is the one entered second.
- AC-0011: the non-operator refusal helper `test/pricing.test.ts` uses for `price_what_if`, or its equal in `test/db.ts`.
- AC-0012 and AC-0013: catalog reads like the ones `test/alerts-data.test.ts` runs for its functions.
- AC-0014: `inOperatorTransaction`'s callback reaches its database session only through `call`, so T1 gives it a read-only option that runs `set transaction read only` as the session opens, before the callback runs, so no call can come before the setting (the option's form is `implementation-discovered`). A statement sent through `query()` runs on another pooled connection and does not count. The test then proves the setting reached the session: after `raw_cost_report` returns its rows, a write tried through the same `call`, such as `receive_lot`, is refused with "cannot execute", Postgres's read-only refusal.
- `test/access.test.ts`: the operator fixture calls `raw_cost_report` and adds it to `exercised`, and the argument map gains a valid call.

**Approach:**
- Generate the migration's timestamp with the Supabase CLI and run `npm run gen:types` after `supabase migration up`, so the row type comes from the database.

**Done when:** `test/raw-cost-report.test.ts` and `test/access.test.ts` pass, and `npm run typecheck` passes.

### T2: The period and the report read

**Depends on:** T1
**Touches:** `src/lib/reports.ts`, `test/reports.test.ts`, `test/raw-cost-report.test.ts`

**Tests:** (TDD in Vitest: pure for the period, against the local stack for the read)
- AC-0017, AC-0018, and AC-0019: the period function with each case the criteria list and a given today.
- AC-0015: `max_rows` read from `supabase/config.toml` as `test/sales-data.test.ts` reads it; `max_rows` + 1 active raw products inserted with SQL, with codes that sort in a known order; the read as the operator returns that many lines whose `product_id` order equals the function's rows read with SQL, ordered by `code`.
- AC-0016: the read as the non-operator, against the local stack: the function refuses the call, so no grant changes, and the read throws with its name and ` failed:`.
- Pure, with a stand-in client: a product with a period receipt but a null figure, vendor, or date fails the read instead of showing a gap.

**Done when:** `test/reports.test.ts` and `test/raw-cost-report.test.ts` pass, and `npm run typecheck` passes.

### T3: `/reports` shows, prints, and is linked from Today

**Depends on:** T2
**Touches:** `src/app/reports/*`, `src/app/page-header.tsx`, `src/app/print-button.tsx`, `src/app/sales/[saleId]/invoice/*`, `src/app/globals.css`, `src/app/home/sales-and-stock.tsx`, `test/global-setup.ts`, `test/e2e/reports-page.ts`, `test/e2e/reports.spec.ts`

**Tests:** (Visual / manual QA exercised by the browser suite)
- `test/e2e/reports.spec.ts`, seeded through the operations with fixed receipt dates, and opened with the period in the address. Each test's title names its criteria.
- AC-0017 on the page: `/reports` with no dates reads the period line from the first of the app's month to the app's today, worked out in the test from the app's today.
- AC-0022, AC-0040, AC-0041, AC-0023, and AC-0024: the title, form, heading, and period line read by role and text; the form submitted with two dates, and the address and fields read back.
- AC-0025, AC-0026, and AC-0028: three made-up products (one with receipts, one active with none, one inactive with a period receipt); entries compared with the function's rows read with SQL.
- AC-0029: every raw product made inactive with SQL, `resetTestData`'s RAW-TOM included, and none with a period receipt.
- AC-0018 and AC-0030 on the page: the refused message for a reversed address period and for a malformed From.
- AC-0043: the refused state has no print button.
- AC-0020: the link is the last link in the section, read with Today's `section` helper.
- AC-0021: the menu link reads as `test/e2e/home.spec.ts` reads Today's `aria-current`.
- AC-0027: AC-0004's receipts, from the two vendors the criterion names.
- AC-0031 and AC-0042: the signed-out and non-operator sessions the browser suite already makes.
- AC-0032: EXECUTE on `raw_cost_report` revoked from `authenticated` and restored in a `finally`; the heading, text, and button read by role. `test/global-setup.ts` restores it when a killed run left it revoked, beside its restore of the `sale-invoice` grants.
- AC-0045 and AC-0046: the urgent-alert fixture and the failed-watch setup `test/e2e/alerts.spec.ts` uses for the other pages' banner and failure line (`implementation-discovered`), on `/reports`.
- AC-0033: the print-call counter `test/e2e/sale-invoice.spec.ts` uses for AC-0027.
- AC-0034 and AC-0035: `page.emulateMedia({ media: "print" })` at 390 px and 1280 px, once with an urgent alert open and once with the failed-watch setup AC-0046's test uses, as the invoice's print tests run.
- AC-0036 and AC-0044: `expectNoSidewaysScroll` and a value-box check like `stock-by-batch`'s for its long values. The long receipt goes through `receive_lot`, whose columns hold it (`numeric(14,3)` lbs and `numeric(12,4)` cost); if it refuses the receipt, T3 stops and asks.
- AC-0037: `checkPageState` in each state the criterion names.
- Today's existing tests run unchanged and pass with the link added.
- AC-0047: the three tests the criterion names pass with the page shell's change.
- The invoice's existing print tests run unchanged and pass with the widened rule.

**Done when:** `test/e2e/reports.spec.ts`, `test/e2e/home.spec.ts`, `test/e2e/alerts.spec.ts`, and `test/e2e/sale-invoice.spec.ts` pass.

### T4: The durable docs describe what shipped

**Depends on:** T3
**Touches:** `SYSTEM-SPEC.md`, `docs/costing.md`, `docs/architecture/overview.md`

**Tests:**
- Goal-based: each row of the spec's Durable Outputs table holds its expected evidence, read against the migration and the code.

**Done when:** the verification ledger records that read, row by row.

### T5: The full suite and the diff read are recorded

**Depends on:** T4
**Touches:** `docs/specs/stock-reports/notes/verification-ledger.md`

**Tests:** (goal-based checks for AC-0038 and AC-0039)
- AC-0038: the full run for the build folder's stack, after the folder check.
- AC-0039: `git diff origin/main...HEAD -- test/` after the rebase, never a stale local `main`, and `git status --short test/`, each changed line read against the criterion's rule.

**Done when:** the verification ledger records each result with its date.

## Rollout

- **Delivery:** one migration and one app build, applied together on the local stacks. Rollback is a later migration that drops the function once the app stops calling it. Nothing stored changes.
- **Infrastructure:** none.
- **External-system integration:** none.
- **Deployment sequencing:** the migration reaches a stack before an app build that calls the function. The hosted project gets it later, with the owner's approval, in the order the overview's "The hosted project" section gives.

## Risks

- The complete read rests on the Data API counting a function's rows. T2 settles it first, with a kill condition.
- Seeding `max_rows` + 1 raw products (1,001 while `max_rows` is 1,000) adds run time to `test/reports.test.ts`.
- `sale-invoice` and `stock-by-batch` are open on 2026-12-06. A change to the invoice's print rule, its print button, or `readAllPages` before they merge moves T3's or T2's starting point.

## Changelog

- 2026-12-07: spec approved by the coordinating session (meat-ops-69) on the owner's delegation
- 2026-12-07: plan approved by the coordinating session (meat-ops-69) on the owner's delegation
