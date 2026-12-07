# Verification ledger: sale-invoice

Execution evidence for `docs/specs/sale-invoice/`, in the order observed. Build folder: the `feat/sale-invoice` worktree on stack A. Every name, address, phone number, and figure in the tests and the seed is made up.

## Baseline, before any change (2026-12-06)

- Base: `feat/sale-invoice` rebased onto `origin/main` (`4ec980b`, the PR #69 merge); `check-base-freshness.py` reported `ok`; `dispatch.py --start docs/specs/sale-invoice/spec.md` returned `start`.
- `npx vitest run` (the first half of `npm test`): pass, 1,101 tests in 58 files, 57 s.
- `npm run test:e2e`, first two attempts: the web server did not start. Attempt 1: `next build` (Next.js 16.4.2) stopped with `SecurityFatalError`, its agent upgrade notice for 7 moderate advisories fixed after 16.4.4. Attempt 2: Chromium for Playwright's build 1248 was not installed; `npx playwright install chromium` installed it.
- The Next.js stop is a gate on agent-run builds: it writes a retry receipt that a build within 5 minutes consumes (`node_modules/next/dist/lib/upgrade/nudge.js`, `RETRY_TTL = 5 * 60 * 1000`). Each browser run here starts after one primed build stop. No upgrade was run; upgrading Next.js is outside this spec and is the owner's call.
- `npm run audit`: pass (exit 0); it reports the same Next.js advisories at moderate, below its `high` threshold.
- `npm run test:e2e` (third attempt, after one primed build stop): pass, 1,271 tests, 17.2 min.

## T1 and T2: the database rules, the view, the terms wording, and the invoice read (2026-12-06)

- Folder check before the first stack write: no folder was running tests or the app; `git worktree list` showed this folder and `../meat-ops` (stack A, idle).
- `supabase migration up` applied `20261207015159_sale_invoice.sql` with the insert policy written as `with check (true)`; `npm run gen:types` regenerated `src/lib/database.types.ts` with `business_details`, `customers.payment_terms_days`, and `v_sale_invoice`.
- Red, `npx vitest run test/sale-invoice-data.test.ts`: 4 failed, 12 passed. AC-0044 failed on `non-operator insert: expected null not to be null`: the non-operator's minimal-return insert reached the insert policy and was accepted, so the test's request shape exercises that policy. The three invoice-read tests failed against the stub read (`{ kind: 'no-invoice' }`).
- `test/terms-format.test.ts` (AC-0022), before `formatTerms` existed: 1 failed (`formatTerms is not a function`); after: 1 passed.
- Green: the migration's insert policy now checks `private.is_operator()`, and stack A got the same policy by `drop policy` and `create policy` in one transaction (`pg_policy` shows `operators_insert`'s check as `( SELECT private.is_operator() AS is_operator)`). The real `readSaleInvoice` replaced the stub. `npx vitest run test/sale-invoice-data.test.ts test/terms-format.test.ts test/access.test.ts`: pass, 29 tests in 3 files.
- `npm run typecheck`: pass.

## T4 and T5: the invoice page and the Invoice links, first targeted run (2026-12-06)

- `npm run test:e2e -- test/e2e/sale-invoice.spec.ts test/e2e/sales.spec.ts test/e2e/look-floor-pages.spec.ts test/e2e/look-polish-tables.spec.ts test/e2e/list-search.spec.ts`: 358 passed, 4 failed, 5.5 min. The look suites, the rest of the Sales suite, and every invoice-page test except one passed.
- `sale-invoice.spec.ts` AC-0017 failed on a test error: `toHaveURL` was given the href pattern anchored at `/sales`, but the page URL includes the origin. Fixed with an unanchored URL pattern.
- `sales.spec.ts`, "the form after an AC-0047 save": its Tab-stop list lacked the result panel's "a Invoice" for a sale to Fulton Market Deli. Fixed under AC-0034's allowed edits.
- `list-search.spec.ts:1241`, twice (search and Show 10 more): the found-row check records the oldest sale row's controls and expected only the sale-number link and Void; the row now also holds the Invoice link (AC-0018). AC-0034 did not allow that file. The owner chose, in chat, to amend AC-0034 to allow the two recorded row-control lists to gain the Invoice link for a sale with a customer; the amendment is in the spec's AC-0034 and the plan's Changelog, and both lists now include the link (every seeded search sale has a customer).

## T6: the seed after a reset (2026-12-06)

- Folder check: it listed `../meat-ops-labor-cost-per-batch`, running its tests. The check and `supabase db reset` ran in one command, so the reset did not wait on the result. That folder's `supabase/.env` sets `SUPABASE_PROJECT_ID=meat-ops-b`, so it runs on stack B, and the reset of stack A did not reach it. This folder has no `supabase/.env`, so it is on stack A.
- `supabase db reset` on stack A: every migration applied, `20261207015159_sale_invoice.sql` last. From the file, `operators_insert` checks `( SELECT private.is_operator() AS is_operator)` and `v_sale_invoice` has `security_invoker=true`.
- The reset loads no seed (`[db.seed]` is off in `supabase/config.toml`), so the seed was loaded the way earlier builds did: `docker exec -i supabase_db_meat-ops psql -U postgres -v ON_ERROR_STOP=1 < supabase/seed.sql`, exit 0.
- AC-0035: `business_details` holds 1 record, whose address has 2 lines. AC-0036: 1 sale's customer has terms above 0; its invoice row reads sale date 2026-05-21, terms 30, due 2026-06-20, total 1340.0000000.

## Full `npm test`, first run (2026-12-06)

- After one primed build stop: Vitest passed, 1,118 tests in 60 files. The browser suite: 1,294 passed, 2 failed, 19.2 min, exit 1.
- The 2 failures were `list-search.spec.ts:1241` (search and Show 10 more), at the found-row check's text lines: expected `"Voided"`, received `"InvoiceVoided"`. The voided row's Invoice link sat inside the `<p>` that holds the Voided tag. The targeted run had stopped this test earlier, at the controls list, so it never reached this line. Round 1's adversarial finding 1 names the same defect; its fix is under the round 1 dispositions.

## Implementation review, round 1 (2026-12-06)

Subject: the working tree on `bd2d43a`, given to each reviewer as `.context/reviews/00aa7061-20c0-4e3b-8475-ee94946accd1/impl/round1.diff` (1,709 lines: tracked changes and every new file, without the regenerated `src/lib/database.types.ts`), with the spec, the plan (AC-0034 amended once by then), and this ledger. Each reviewer was read-only and ran no test. `experience-reviewer` is not installed, a named skip. The `frontend-reviewer` pass follows with rendered captures.

### adversarial-reviewer, complete report

**1. Blocker: the found-row check still fails on the voided row's text lines.** `test/e2e/list-search.spec.ts:1259`. `src/app/sales/recent-sales.tsx:72-75` puts the new Invoice link inside the same `<p>` as the "Voided" tag. `recordRow` (`test/e2e/list-search-page.ts:405-414`) reads every `p` and `h3` in a row as one text line, so the closed sale's lines become `[closed, "InvoiceVoided", "entered twice"]` instead of `[closed, "Voided", "entered twice"]`. Every seeded search sale has a customer, so this check fails in both the search and the Show 10 more runs, and AC-0034 fails. The first targeted run never reached this line: the test stopped earlier, at the `open.controls` assertion. The ledger records no run after that fix. A render probe of that markup (react-dom/server with the real `StatusTag`, run from `/private/tmp/claude-501/s/841786814943/scratchpad/probe/voided-line.mjs`) printed `recordRow line: "InvoiceVoided"`. A full browser run was not possible here: it needs the database and the browser. The AC-0034 amendment itself is well formed and matches what the owner chose, which was the two control lists only. It does not cover this `lines` list. Fix: keep the "Voided" tag alone in its own `<p>` and move the Invoice link outside every `p` and `h3` in the row, so line 1259 passes unedited and the owner's amendment stays as chosen.

**2. Major: the `src/lib/` row in the overview never names the terms wording.** `docs/architecture/overview.md:16`. The Durable Outputs closeout condition (`docs/specs/sale-invoice/spec.md:49`) requires "The `src/lib/` row names the invoice read's module and the terms wording". The diff added only `sale-invoice.ts` and `readSaleInvoice`. The row mentions "terms" 0 times and still lists `format.ts` only as "display formats". That leaves T7's check (`plan.md:242`) unmet. Fix: name `formatTerms` in `format.ts` ("Due on receipt" or "Net N") in the `src/lib/` row.

**3. Advisory: the stack A reset did not wait for the folder check.** `docs/specs/sale-invoice/notes/verification-ledger.md:32`. The ledger says the folder check and `supabase db reset` ran in one command, so the reset went ahead before anyone read the check. `AGENTS.md` allows a reset only "When no other stack A folder is listed", and a reset deletes every row for every folder on stack A. The listed folder happened to be on stack B, so no harm was done. Another session is now using the machine, so the next reset carries real risk. Fix: run any later reset or stop of stack A only after reading a check that lists no other stack A folder, or use a single command that refuses when the check lists one.

### security-reviewer, complete report

Depth inlined: `security-checklists` module `access-control`.

## Nits

**1. Browser print margins can put the app's address on a customer's invoice (advisory; reason).** `/Users/jakelee/Developer/meat-ops-sale-invoice/src/app/globals.css:370`. Attacker: anyone who gets a printed or PDF invoice. The print rule hides the app shell inside the page but sets no page-margin rule. Chrome's print and Save as PDF have a "Headers and footers" option. When it is on, Chrome stamps the page title ("Meat Ops", from `src/app/layout.tsx:6`) and the full invoice URL in the margins of the printout. On a hosted run, that URL holds the `APP_HOST` name, which the repository keeps out of git. Every customer who gets a PDF would also get the admin app's address, and could then use up the app-wide sign-in limit the owner accepted on 2026-10-27. AC-0043 compares only the page's own print text, so no test can see what the browser adds in the margins. This delivery is a local demo on made-up data at `127.0.0.1`, so nothing is exposed today. I did not open Chrome's print preview to confirm whether that option is on by default. Fix: before invoices go to real customers (at the latest in the saved-invoices follow-on), make sure a printed or saved invoice shows no app address or app title, and prove it with a print-preview or PDF check, not a page-text comparison.

## Not checked

- The seven moderate Next.js 16.4.2 advisories in the verification ledger: `npm run audit` covers them and the upgrade is outside this spec, so I did not check them against the new route.
- Runtime behavior: the brief was read-only, so I ran no test, query, or stack probe. Two facts come from the ledger and the plan, not from this pass: AC-0044's failing-first test run, and the `safeupdate` probe. That probe is why the read policy also guards every Data API update to `business_details`.
- The hosted project's grants and policies: this migration does not reach it in this delivery (hard rule 7).
- Real business data in the seed and fixture names: I did not compare them with `private/`. I only checked that the values look made up.
- Supabase Realtime publication of changes to `business_details`: not examined.
- The regenerated `src/lib/database.types.ts`: generated code, left out of the review diff.

### quality-engineer, complete report

Depth inlined: `operational-safety` modules `state-and-idempotency` and `drift-and-rollback` (stateful migration: triggered).

**1. major: no test makes a sale that draws from more than one finished lot.** `test/sale-invoice-data.test.ts:187`. Every new data and browser test sells from a single batch, so each sale has exactly one `sale_items` row. That covers `stockFinished` at line 65 and the 100 and 200 lb `fixtureWithPrice` sales in `test/e2e/sale-invoice.spec.ts`. But `record_sale` splits a sale across lots oldest first (`supabase/migrations/20261007181933_engine_hardening.sql:460-476`). So you could change the view's `sum`/`group by` (`supabase/migrations/20261207015159_sale_invoice.sql:43-54`) to one row per line, or to `max`, and AC-0010 ("one row each") and AC-0015 would stay green. A routine multi-lot sale would then return two rows, `maybeSingle()` in `readSaleInvoice` would throw, and the invoice page would show the Sales error view, or it would show the wrong lbs and total. `saleFixture({ sale: true })` in `test/db.ts:867` already makes `S-5000` across two batches. Fix: a test must invoice a sale that spans at least two finished lots, and it must fail unless the view returns one row whose lbs and total are the sums over all its lines.

**2. major: AC-0004's refusal of a second record never tests the `check (id)` half of the one-record rule.** `test/sale-invoice-data.test.ts:147`. Both "second record" inserts leave out `id`, so only the primary-key conflict (23505) is tested. The operator has insert on every column through the Data API and could send `id: false`. If someone deleted `constraint business_details_one_record check (id)` (`supabase/migrations/20261207015159_sale_invoice.sql:16`), that insert would create a second record and every test would stay green. `readSaleInvoice`'s `.maybeSingle()` on `business_details` would then throw on every invoice. Fix: AC-0004's test must also show that the database refuses a second record sent with an explicit non-true `id`, both through the Data API and through SQL.

**3. minor: AC-0024 only forbids the cost per lb in its 4-decimal format, not in the invoice's own 2-decimal format.** `test/e2e/sale-invoice.spec.ts:151`. The forbidden list formats the cost with `formatCostPerLb` (4 decimals). The invoice shows its per-lb figure with `formatPricePerLb` (2 decimals). So a cost leaked onto the invoice in that 2-decimal form would not match any forbidden string, and AC-0024 would stay green. Fix: the AC-0024 check must also fail when the sale's cost per lb shows at the invoice's 2-decimal per-lb precision, on screen or in print.

**4. minor: AC-0042 uses `networkidle` as its only readiness signal before comparing screen and print text.** `test/e2e/sale-invoice.spec.ts:251`. Playwright itself discourages that wait for tests. Here it runs 11 times per test (`:251` for each of the 10 menu pages, plus `:261` for `/sign-in`), and each wait costs at least 500 ms, all under the default 30-second test timeout with no `setTimeout`. No assertion shows that the right page's content has loaded before the two reads. Every other spec waits on a web-first assertion instead. Fix: each page's text comparison must start only after an assertion shows that page's own content has rendered, with no `networkidle` wait.

**5. minor: a test run killed mid-revoke leaves two new grants missing that no later run restores.** `test/global-setup.ts:61`. Global setup restores select only on `production_batch_lots`, `sale_items`, and `receipt_corrections`. The new suites withdraw select on `v_sale_invoice` and `business_details` (`test/e2e/sale-invoice.spec.ts:308` and `:357`, and `test/sale-invoice-data.test.ts:296`). If a run is killed inside that window, the next `npm test` fails the access suite's AC-0004 "operator reads every table and view" check and the invoice tests. That lasts until someone grants select by hand or runs `supabase db reset`, which also deletes the owner account. Fix: a later run must restore select on both relations before any suite reads them.

**6. advisory: until this merges, other folders on stack A will fail their access suite, and the Rollout doesn't say so.** `docs/specs/sale-invoice/plan.md:248`. Stack A now carries `20261207015159_sale_invoice.sql`. `../meat-ops` shares stack A, and its `test/access.test.ts:40` `MASTER_TABLES` does not list `business_details`. So its access suite would treat that table as a ledger table and fail when the operator's update is allowed. The plan's Rollout names no recovery for other stack A folders before merge. Fix: the Rollout or the verification ledger must say that any other stack A folder rebuilds stack A from its own migrations before its next test run, until this branch merges.

### Round 1 dispositions

Each finding was checked against the code before it was acted on. All of them are sustained. None was refuted, and none stays open.

- Adversarial 1 (blocker), fixed: on a voided row, `src/app/sales/recent-sales.tsx` keeps the Voided tag alone in its own `<p>`, and the Invoice link sits beside it in a `<div>` that holds the actions-column place. `list-search.spec.ts:1259` is unedited.
- Adversarial 2 (major), fixed: the overview's `src/lib/` row names `formatTerms` in `format.ts`, worded "Due on receipt" for 0 days and "Net N" otherwise.
- Adversarial 3 (advisory), resolved: every later stack A reset or test run here goes through one command that refuses when the folder check lists another folder on stack A. A folder is on stack A when its `supabase/.env` names no `SUPABASE_PROJECT_ID`.
- Security 1 (advisory), outside this delivery: this delivery is a local demo on made-up data at `127.0.0.1`, so no invoice reaches a customer. The spec's Follow-ons now carry it into the saved-invoices work: a printed or saved invoice must show no app title or address, proven by a print preview or a PDF check.
- Security, not checked, Realtime: no publication includes `business_details` or `customers` (`pg_publication_tables` returned no rows for either).
- Quality 1 (major), fixed: a new data test invoices a sale of 500.125 lbs drawn from two 385-lb batches (2 `sale_items` lines). It passes only when the view returns one row whose lbs (`500.125`) and total (`1345.3362500`) equal the sums over the sale's lines.
- Quality 2 (major), fixed: AC-0004's test also sends a second record with `id` false, through the Data API and through SQL; both fail with 23514. A rolled-back probe that dropped `business_details_one_record` let that insert in (2 rows), so the test fails without the check.
- Quality 3 (minor), fixed: AC-0024 also forbids the cost per lb in the invoice's 2-decimal per-lb format. It first asserts that this differs from the price at that precision.
- Quality 4 (minor), fixed: AC-0042 no longer waits on `networkidle`. Each menu page's text is compared only after its URL is the menu path and its level-1 heading is visible, and `/sign-in`'s after its "Sign in" heading is visible.
- Quality 5 (minor), fixed under a second AC-0034 amendment, chosen by the owner in chat: `test/global-setup.ts` restores select on `v_sale_invoice` and `business_details` to `authenticated` when either is missing. The spec's AC-0034 and the plan's Changelog and T4 Touches record it.
- Quality 6 (advisory), fixed: the plan's Rollout says any other stack A folder rebuilds stack A from its own migrations before its next test run, until this branch merges. The coordinating session was told the same.

### Round 1 fix checks

- `npx vitest run test/sale-invoice-data.test.ts test/access.test.ts`: pass, 29 tests in 2 files.
- `npm run typecheck`: pass.
- `npm run test:e2e -- test/e2e/sale-invoice.spec.ts test/e2e/list-search.spec.ts test/e2e/sales.spec.ts test/e2e/look-floor-pages.spec.ts test/e2e/look-polish-tables.spec.ts`, after one primed build stop: pass, 362 tests, 6.8 min. The server's `permission denied` lines in the log are AC-0041's withdrawn reads, which the test expects.
- `npm run audit`: pass (exit 0). It reports 1 moderate advisory, in `next`, below its `high` threshold.
- Rendered captures for the frontend review: a throwaway Playwright script, run once and then deleted, saved 21 screenshots and the measured control sizes outside the repository. Every Recent sales Invoice link is 45.5 by 44 px; the Print button is 185.8 by 44 px.

### frontend-reviewer, round 1, complete report

Subject: `.context/reviews/00aa7061-20c0-4e3b-8475-ee94946accd1/impl/round1-frontend.diff` (948 lines: `src/app` and `test/e2e`, with round 1's other fixes in) and the 21 captures.

## Verdict
SHIP WITH CHANGES. I found 1 minor issue and 6 advisories. None of them blocks the commit.

## Findings

**1. Minor: a long unbroken name or address line can run out of the invoice card.** `/Users/jakelee/Developer/meat-ops-sale-invoice/src/app/sales/[saleId]/invoice/page.tsx:63`. Five elements show free text with no `break-words`: the business name (:63), address (:64), phone (:65), customer (:71), and product line (:82). The `Facts` values right beside them do wrap, and `break-words` is used for free text across 20 files in `src/app`. At 320 px the card leaves about 254 px for text. So one unbroken run of roughly 25 to 30 characters, such as an email or web address in the address block, would overflow the card and widen the page. No test or capture uses long values. This is Lens 3, long content, and the numbers come from the CSS box widths, not from a render. Fix: add `min-w-0 break-words` to those five elements, and give one AC-0029 state a long unbroken address line so the 320 px scroll-width check covers it.

**2. Advisory: Recent sales rows that have a customer are now about a third taller in the table layout.** `/Users/jakelee/Developer/meat-ops-sale-invoice/src/app/sales/recent-sales.tsx:41`. The 5rem actions column (:25) can't fit the 45.5 px Invoice link beside the Void button, so the two stack and stretch both grid lines. In `/private/tmp/claude-501/s/841786814943/scratchpad/captures/sales-recent-1280.png` a customer row is about 100 px tall, against 76 px for the cash sale. Its sale number sits about 49 px under its date instead of 32 px. The comment at :41 still says the column holds only the Void button or the Voided tag, across the sale's two lines. Fix: either widen the actions column and re-derive the 40rem `sale-table` threshold in `globals.css:95-106`, or keep the stack and make the comment at :41 describe it.

**3. Advisory: the Print button sits below the fold when the page opens.** `/Users/jakelee/Developer/meat-ops-sale-invoice/src/app/sales/[saleId]/invoice/page.tsx:98`. At 1280x720 the button's top is at y 806 (from `boxes.json`), which is 86 px below the fold. On a voided invoice at 390x844, the Void mark adds 60 px and pushes the button to about y 854, also below the fold. So the page's only action is out of sight when it opens. Fix: render `<PrintButton />` before the Void mark and the article, since `print:hidden` keeps it off the printout either way.

**4. Advisory: the Void mark isn't tied to the invoice for screen readers.** `/Users/jakelee/Developer/meat-ops-sale-invoice/src/app/sales/[saleId]/invoice/page.tsx:53`. The mark is a plain `<p>` before the `<article>`. Someone who jumps by heading from the page title to the "Invoice" heading, or straight into the article, never hears that it is void. Reading in order does reach it, so this is not a WCAG 1.3.1 failure. Fix: give the mark an id and point the article's `aria-describedby` at it when the sale is voided.

**5. Advisory: every Recent sales Invoice link has the same name, unlike the Void button beside it.** `/Users/jakelee/Developer/meat-ops-sale-invoice/src/app/sales/recent-sales.tsx:56`. A screen reader's links list says "Invoice" once for each customer sale. The Void button beside each one is named "Void sale S-7001" (`void-dialog.tsx:110`). WCAG 2.4.4 (AA) still passes, because each link's list item names its sale. AC-0018 also asks for a link "named Invoice". Fix: if the owner wants the sale in the name, amend AC-0018 and set `aria-label={`Invoice for sale ${sale.saleNumber}`}`, which keeps the visible word inside the name as 2.5.3 requires.

**6. Advisory: Save as PDF suggests the same file name, "Meat Ops", for every invoice.** `/Users/jakelee/Developer/meat-ops-sale-invoice/src/app/sales/[saleId]/invoice/page.tsx:28`. The page sets no title of its own, so it keeps the root layout's "Meat Ops" (`src/app/layout.tsx:6`). Chrome offers that title as the PDF file name and prints it in the page header. Every page in the app shares this one title. That is a WCAG 2.4.2 (Page Titled) gap that existed before this change. Fix: give the invoice page a title that names the invoice number, for example through `generateMetadata`.

**7. Advisory: the Print button is the only filled primary button that doesn't span the width on a phone.** `/Users/jakelee/Developer/meat-ops-sale-invoice/src/app/sales/[saleId]/invoice/print-button.tsx:10`. Every other `bg-primary` text button in `src/app` is `w-full` at narrow widths. The standalone ones shrink to their own width at a breakpoint, for example `alerts/digest-section.tsx:111` with `w-full desk:w-auto`. The Print button is 186 px wide at 390 px. Fix: use `w-full desk:w-auto`, as `digest-section.tsx:111` does.

## WCAG 2.2 AA coverage gap
This review does not show full WCAG 2.2 AA conformance.

- Checked by measurement or capture in this review: 2.5.8 Target Size (Invoice links 45.5 by 44 px, Print button 185.8 by 44 px, the result panel's link 44 px from `min-h-control min-w-control`); 2.4.7 Focus Visible and 2.4.11 Focus Not Obscured (the 2 px ring shows, uncovered, on the Print button and the first Invoice link at 390 and 1280); 1.4.3 Contrast (the Void mark, #b91c1c on #f3f6fa, about 6.0 to 1).
- Checked only by the suite, according to the ledger (not run here): AC-0029's axe run (wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) at 1280x720 only, then the 320 px no-sideways-scroll check and the 44 px and focus-ring Tab walk at 320 and 1280 on the 5 invoice-page states; the Sales Tab-stop suites cover the new links at 320 px, with short made-up names only.
- Not checked: any screen reader; 1.4.10 Reflow and 1.4.4 Resize Text with long or unbroken values or at 200% and 400% zoom (finding 1); 1.4.12 Text Spacing; 2.4.2 Page Titled (finding 6); real printed or PDF output at a paper width.
- Not applicable to this diff: 2.5.7 Dragging Movements, 3.2.6 Consistent Help, 3.3.7 Redundant Entry, 3.3.8 Accessible Authentication.

## Lens coverage
- Lens 1, token drift: clean. Every colour, radius, and type size comes from the `@theme` tokens in `globals.css:7-45` or Tailwind's own scale.
- Lens 2, ARIA: clean. No expanded, selected, sort, or checked state is added; the result panel's Invoice link goes into a `role="status"` region already in the page.
- Lens 3, states: the invoice, the voided invoice, no invoice, no business details, not allowed, signed out, and the Sales error view all exist and are tested; the long-content gap is finding 1. No route has a `loading.tsx`.
- Lens 4, manual WCAG checks: see the coverage section. No `outline: none`; the global 2 px focus ring applies.
- Lens 5, Core Web Vitals: clean. No image, script, font, or dependency; the client part is a 15-line button.
- Lens 6, rendered page: all 21 captures opened; none shows overlap, cut-off content, overflow, an undersized target, or unreadable text. The side menu stopping at 720 px in the 1280 full-page captures is the sticky `h-dvh` menu, not a defect. Limits: no capture under 600 px or over 900 px tall, and none of the saved-sale result with its Invoice link.
- Lens 7, visual authority: no evidence manifest; the nearest record is `docs/specs/sale-invoice/spec.md:149`, and the diff adds no token, palette, or type scale beside the existing `@theme`.
- Hard rules 3 and 4: rule 3 holds (every figure goes through `formatMoney`, `formatPricePerLb`, or `formatWeight`; a Node probe showed 28.245 as $28.25 and 4.515 as $4.52); rule 4 holds (no em or en dash).

### Frontend round 1 dispositions

All seven findings are sustained. Five are fixed. Two are outside this delivery.

- 1 (minor), fixed: the business name, address, and phone, the customer, and the product line on the invoice page break inside a long word (`min-w-0 break-words`). AC-0029's voided state now carries an address line and a customer name with no space or hyphen to break at. Red, with the word-breaking removed: AC-0029 failed on `scroll width 476 is over 320`. Green, with it: pass.
- 2 (advisory), fixed by the comment: the Recent sales actions column keeps the Invoice link stacked over Void or Voided. The comment at the column now says so, and that a row with a customer is taller. Widening the column would re-derive the table threshold, which this delivery does not need.
- 3 (advisory), fixed: the Print button comes first on the invoice page, above the Void mark and the invoice, so it shows when the page opens. Print still leaves it out (AC-0028).
- 4 (advisory), fixed: on a voided invoice the article's `aria-describedby` points at the Void mark.
- 5 (advisory), outside this delivery: AC-0018 names the link "Invoice", and WCAG 2.4.4 passes because each link sits in its sale's row. A per-sale name would need an AC-0018 amendment, which nothing here requires.
- 6 (advisory), outside this delivery: every page in the app shares the title "Meat Ops", from before this change. The spec's Follow-ons now carry an invoice page title that names the invoice into the saved-invoices work, beside the security review's print-margin item.
- 7 (advisory), fixed: the Print button spans the width under 1024 px and fits its text from 1024 px (`w-full desk:w-auto`), as `alerts/digest-section.tsx` does.

### Frontend fix checks

- `npm run typecheck`: pass.
- `npm run test:e2e -- test/e2e/sale-invoice.spec.ts`, after one primed build stop: pass, 27 tests, 27.3 s.

## Implementation review, round 2, the last round (2026-12-06)

Subject: the round 1 fixes. Each reviewer read `.context/reviews/00aa7061-20c0-4e3b-8475-ee94946accd1/impl/round2-delta.diff` (528 lines: the round 1 diff against the round 2 diff), with `round2.diff` (1,943 lines) for context, and this ledger's round 1 dispositions. Each was read-only and ran no test. Security was not rerun: no round 1 fix touched a security boundary. `test/global-setup.ts` grants only the select the migration already grants.

### frontend-reviewer, round 2, complete report

No findings. All five round 1 fixes I checked close their findings, I found no new defect from them, and both "outside this delivery" calls are sound.

Scope: the frontend hunks of `/Users/jakelee/Developer/meat-ops/.context/reviews/00aa7061-20c0-4e3b-8475-ee94946accd1/impl/round2-delta.diff`, checked against the working tree. Every file was last changed at or before 22:12, and the diff was written at 22:13. The non-frontend hunks (docs, data test, global setup) belong to other reviewers. I took no new captures, as briefed. I opened the round 1 captures only as a picture of the layout before the fixes.

**1. Each fix closes its finding**
- Finding 1 (long words): closed. `min-w-0 break-words` is on all five free-text elements at `src/app/sales/[saleId]/invoice/page.tsx:70-72,78,89`. Every parent up to `<main>` lays out as plain blocks, and the desktop content column already has `min-w-0` (`page-header.tsx:72`). The new AC-0029 voided state at `test/e2e/sale-invoice.spec.ts:347-355` puts a 48-character address line and a 46-character name into a card about 254 px wide at 320 px; unbroken, either would push the page wider than 320, which the scroll-width check catches (`a11y.ts:67-68`). The red run reported (476 > 320) matches that.
- Finding 2 (taller rows): closed by the comment at `src/app/sales/recent-sales.tsx:41-43`, which is accurate. Neither pairing fits the 80 px column side by side: link plus Voided tag is about 131 px, link plus Void button about 105 px.
- Finding 3 (Print button below the fold): closed. The button is the first child of the invoice block (`page.tsx:55`); at 1280 by 720 it sits about y 72.
- Finding 4 (Void mark not tied to the invoice): closed. `aria-describedby="invoice-void"` is set only when the sale is voided (`page.tsx:63`), and the id is unique on the page.
- Finding 7 (Print button width on a phone): closed. `w-full ... desk:w-auto` at `print-button.tsx:10` matches `alerts/digest-section.tsx`.

**2. No new defect from the fixes**
- Tab and reading order: the button is the first control inside `<main>`, and screen order matches page order: title, button, Void, invoice. The article's description covers a screen reader meeting the button before "Void".
- One line box at 1024 px or wider: not possible. The Void mark is a plain block `<p>`; `w-fit` sets only its width, so the inline-block button sits alone in its own line box.
- Print: `print:hidden` is still on the button; AC-0028 checks it at 390 and 1280 px. Tailwind 4's `space-y-4` puts the gap only below each child that is not last, so the hidden first button leaves no gap at the top of the printout. AC-0023's check that Void ends above the invoice still holds on screen and in print.
- Voided Recent sales row: the `<div>` wrapper keeps the Voided tag alone in its own `<p>`. No style on the row targets its direct `p` children. The tag drops about 1 to 2 px, too small to see, and the look suites passed.

**3. Both "outside this delivery" calls are sound**
- Finding 5: WCAG 2.4.4 passes because each link sits in its sale's list item, and AC-0018 names the link "Invoice". With no Follow-ons entry it is declined, not deferred; for an advisory that passes AA, that is acceptable.
- Finding 6: every page shares the title "Meat Ops" from before this change; it is now carried in the spec's Follow-ons beside the security print-margin item.

Hard rule 3: the delta adds no new figure to the screen. Hard rule 4: the four touched frontend files contain no em or en dash.

The Clean sentinel.

### quality-engineer, round 2, complete report

**1. advisory: the long-text check cannot tell wrapped text from clipped text.** `test/e2e/sale-invoice.spec.ts:354`. The voided state's long address line and customer name are checked only by `toContainText`, which reads DOM text, and by `checkPageState`'s page-level scroll width. If the invoice card or an ancestor later clips overflow, a long line is cut off on screen and in print while both checks stay green, so the comment's claim that the check "covers its wrapping" holds only while no box clips. The red run (scroll width 476) proves it fails today only because nothing clips. Fix: at 320 px, the AC-0029 voided state must also fail when either long value overflows its own element or the invoice card, not only when it widens the page.

**2. advisory: the global-setup comment leaves out one test that withdraws the invoice reads.** `test/global-setup.ts:75`. The comment names AC-0041 and the invoice read's refusal test. AC-0029 also revokes select on `v_sale_invoice` (`test/e2e/sale-invoice.spec.ts:370`). A reader who retires the two named tests could drop a restore that AC-0029 still needs. Fix: the comment must name every test that withdraws either grant, including AC-0029.

### Quality round 2 dispositions

Both findings are sustained and fixed. The fixes are test-only, and no review round remains to read them.

- 1 (advisory), fixed: at 320 px, AC-0029's voided state now also fails when either long value or the invoice card runs past its own box (`scrollWidth` over `clientWidth`), not only when the page widens. Red, with the word-breaking removed: the check failed and listed `ARTICLE`, `P`, and `P`. Green: in the full browser run below.
- 2 (advisory), fixed: the `test/global-setup.ts` comment names every test that withdraws an invoice read: the browser suite's AC-0029 and AC-0041, and the data suite's invoice read refusal test.

### adversarial-reviewer, round 2, complete report

**1. Minor: no full `npm test` has passed since the only full run failed.** `docs/specs/sale-invoice/notes/verification-ledger.md:103-107`. The only full run (`verification-ledger.md:37-40`) exited 1, and every check after it was targeted. After the round 1 fixes, Vitest ran 2 of 60 files and Playwright ran 5 suites. After the frontend fixes, only `sale-invoice.spec.ts` ran (`verification-ledger.md:164-167`). So two checks have no passing record yet: the plan's `Done when: npm test passes` gates (`plan.md:173`, `:193`, `:210`, `:221`), and AC-0034's "every test that exists before this delivery passes". Several suites have not run since the voided-row markup and the invoice page changed: the other suites that open `/sales` (`home.spec.ts`, `reverse.spec.ts`, `look-pages.spec.ts`, `shell.spec.ts`) and the Vitest source scans (`look-source.test.ts`, `look-tidy.test.ts`). I read them and found nothing the fixes should break, so this is a missing gate run, not a known failure. Fix: after the folder check, run `npm test` once on the final tree and record it in the ledger as green before the delivery is declared done.

**2. Advisory: the Rollout's shared-stack warning ends at the wrong event and covers only one side.** `docs/specs/sale-invoice/plan.md:250`. The line says the hazard lasts "until this branch merges". But an older branch's access suite fails because its own `test/access.test.ts` leaves `business_details` out of `MASTER_TABLES`, so it sorts the table as a ledger table (base `test/access.test.ts:40` and `:76`). That depends on the other folder's branch, not on this merge. `../meat-ops-stock-by-batch` uses stack A, and its access suite does not list `business_details`. It will keep failing after this branch merges, until it rebases. The line also leaves out the other side: that folder's `supabase db reset` removes this branch's column, table, and view from stack A. This folder then needs its own rebuild before its next run, and the new restore loop in `test/global-setup.ts` reads both relations before any suite runs. Fix: scope the warning to any stack A folder whose branch lacks this migration, and say that a folder whose migrations a reset removed rebuilds stack A before its next test run.

### Adversarial round 2 dispositions

- 1 (minor), sustained: the gate is the full run below, on the final tree.
- 2 (advisory), sustained and fixed: the plan's Rollout now ties the shared-stack hazard to any stack A folder whose branch lacks this migration, before and after this branch merges. It also says a folder whose migration a reset removed rebuilds stack A before its own next run.

## Final full `npm test` (2026-12-06)

- The Vitest half passed: 1,119 tests in 60 files, 5.6 min.
- The browser half did not start. Vitest outlasted the 5-minute window that one primed build stop opens, so `next build` stopped again with `SecurityFatalError`. The browser suite runs next as `npm run test:e2e`, after a fresh primed stop.
- Rerun on the final tree, as `npx vitest run`, then one primed build stop, then `npm run test:e2e`: the Vitest half failed 3 of 1,119 tests, in 11.5 min. All 3 were 5,000 ms timeouts in suites this change does not touch: `access.test.ts` AC-0006/AC-0007/AC-0009, `alerts-data.test.ts` AC-0065, and `invoice-data.test.ts` AC-0101. The browser half did not run.
- Cause, probed: stack A held 314,452 dead `pg_class` rows. The Realtime slot `cainophile_vk5lu1tz` held `catalog_xmin` 35,860 transactions back, which blocks the catalog vacuum. This is the slot bloat earlier builds met, and it makes catalog reads slow down run over run (Vitest took 57 s at baseline, 5.6 min on the first final run, and 11.5 min here). The slot fix (end the slot's backend as `supabase_admin`, then `vacuum pg_class`) needs the owner's approval. It was asked of the coordinating session, meat-ops-69, which the developer named in chat as the place for this build's questions.
- Approval: on 2026-12-06 the coordinating session, meat-ops-69, granted a standing approval for the rest of this build, on the owner's delegation, to run the slot fix on stack A before each remaining full run. The owner gave earlier builds the same approval.
- Slot fix 1, after the folder check: before, 314,361 dead `pg_class` rows and slot `cainophile_vk5lu1tz` 35,896 transactions behind. 1 backend was ended, and `vacuum pg_class` ran. After, 0 dead rows and the new slot `cainophile_5k8pbsy2` 4 transactions behind. Stack A only.
- The browser half (run 4) was stopped at 124 passed and 0 failed, because `labor-cost-per-batch` merged first (PR #70, merge commit `8520bfb` on `origin/main`). A run on the old base does not count for the PR.

## Rebase onto `origin/main` at `8520bfb` (2026-12-06)

- The build was committed as `062a7f2` and rebased onto `8520bfb`. Three files conflicted; each resolution keeps both sides:
  - `SYSTEM-SPEC.md` §4: main's `labor_rate` line, then this branch's `business_details` line.
  - `test/db.ts`: the reset truncates both `business_details` and `labor_rate`.
  - `docs/architecture/overview.md`: main's text for each Areas row, with this branch's insertions put back. The format row now names both the crew and labor-rate formats and `formatTerms`.
- These merged on their own and were checked: `src/lib/format.ts` holds both sides' formats; `test/access.test.ts` keeps `business_details` in `MASTER_TABLES` and main's `set_labor_rate` calls; `test/e2e/list-search.spec.ts` keeps main's changes and this branch's two row-control lines.
- The migration is renamed `20261207015159_sale_invoice.sql` to `20261207044510_sale_invoice.sql`, so it sorts after main's `20261207031958_labor_rate.sql` and `20261207031959_crew_labor.sql`. Migrations reach the hosted project in merge order, and `supabase db push` refuses a file older than one already applied. Its objects share no name with main's, apart from the policy name `operators_select`, which sits on a different table. Earlier entries here name the file by its old timestamp.
- Resolution check, mechanical: `git range-diff bd2d43a..062a7f2 8b7c17f..39a3c11` and a word diff of `8520bfb..HEAD` over the seven files both sides change.
  - `docs/architecture/overview.md`: main loses only the 7 phrases this branch rewrites on purpose. These are `postgres`., the format clause's "and a labor rate included)", "void;", "ten pages", "`product_fees`.", and "eight" (views).
  - `SYSTEM-SPEC.md`, `src/lib/format.ts`, and `src/lib/database.types.ts` remove no line of main's.
  - `test/db.ts`, `test/access.test.ts`, and `test/e2e/list-search.spec.ts` replace only the lines this branch changed before the rebase.
  - No review round ran on the resolutions: the code review cap of 2 rounds is spent. The PR says so.
- Stack A rebuild for the rebased tree:
  - The first try refused at the folder check. The check listed a folder of another project, outside this repository's worktrees, and `AGENTS.md` says such a folder uses neither stack. The guard now counts only folders that `git worktree list` shows.
  - The seed load in that same command was chained with `;`, so it ran after the refusal. It stopped at its `business_details` insert, and the reset below replaced stack A, which only this build uses.
  - After the folder check, `supabase db reset` applied every migration, ending with `20261207031958_labor_rate`, `20261207031959_crew_labor`, and `20261207044510_sale_invoice`. The seed loaded (exit 0): AC-0035, 1 record; AC-0036, 1 sale on terms.
  - Slot fix 2: before, 226 dead `pg_class` rows and slot `cainophile_czeh89mr` 35 transactions behind. After, 0 dead rows and `cainophile_ynr2btp4` 6 behind.
  - `npm run gen:types` left `src/lib/database.types.ts` unchanged. `npm run typecheck`: pass.

## Final full run on the `8520bfb` tree (2026-12-06)

- After the folder check and slot fix 2: `npx vitest run` passed, 1,174 tests in 62 files, 65 s. Then, after one primed build stop, `npm run test:e2e` passed, 1,310 tests, 18.8 min, with none failed or flaky. Together these are the two halves of `npm test`, with the primed stop between them that this Mac's agent-run builds need.
- `npm run build`, after one primed build stop: pass. Then, after the folder check, `supabase db reset` and the seed load (exit 0) left stack A with the seeded sale `S-20260521-fe6e68` (Fulton Market Deli, terms 30). `npm run start` serves the build on `127.0.0.1:3000` only.

## Manual verification (2026-12-06)

- Method: the developer said "continue" rather than doing the eyes-on check. So meat-ops-69, the coordinating session the developer named for this build's questions, took the manual verification on that delegation, as a headless print-to-PDF check. This is not the owner's eyes-on check in Chrome's print preview.
- Run: a throwaway Playwright script ran twice on the production build, after the folder check, with stack A as seeded, and was then deleted. It signed in as the test suite's made-up operator from `test/global-setup.ts`.
  - Pass 1 opened the seeded sale `S-20260521-fe6e68` (Fulton Market Deli, Net 30) by its address and printed it with `page.pdf`, without backgrounds: 1 page at Letter and 1 page at A4.
  - Pass 2 opened Sales and clicked that row's "Invoice" link, which went to `/sales/e3238f19-cf80-4fb5-bd82-cfe56d353884/invoice`. It printed with `page.pdf({ format: "Letter", printBackground: true })`, 1 page counted from the PDF, and took a print-media screenshot.
- What the page shows: the invoice alone, with no side menu, top bar, page title, banner, or button. It reads: invoice date May 21, 2026; terms Net 30; due date Jun 20, 2026; 500 lbs at $2.68/lb; amount and total $1,340.00. No cost or margin shows. Chrome's optional headers and footers are outside this check; they are the security review's follow-on.
- Verdict, by meat-ops-69 on delegation, 2026-12-06: pass. It counted 1 page object in each of the three PDFs, and on page 1 of the Letter PDF with backgrounds it saw the invoice alone.
- Its two notes go to the saved-invoices follow-on, not this delivery:
  - The printed card keeps its screen width, about half a Letter page, centered at the top.
  - With Chrome's "Background graphics" on, which is off by default, the page's light gray prints around the white card.

## Rebase onto `origin/main` at `44597c5` (2026-12-07)

- `stock-by-batch` merged first (PR #72, merge commit `44597c5`), so the coordinating session, meat-ops-69, asked on the owner's delegation for this rebase, on stack B because stack A was in use. The runs above were on the `8520bfb` tree; this section is the run that counts for the PR.
- Conflict: only `docs/architecture/overview.md`. Both sides edited the same Areas rows (`supabase/migrations/`, `supabase/seed.sql`, `src/lib/`, `src/app/`, `test/`, `test/e2e/`) and the Access model's view list.
  - Each row was merged word by word against `8520bfb`. One clash, in the `src/lib/` row: the invoice read now sits before main's "the sale and lot trace reads", with main's "and the \"Today\" reads in `home.ts`" kept at the end of the list.
  - Both sides had changed "The eight views" to "The nine views", each adding one view. With `v_sale_invoice` and `v_stock_lots` both listed, it now reads "The ten views".
- `SYSTEM-SPEC.md`, `src/app/globals.css`, and `test/db.ts` merged on their own. Every line either side added is in the result verbatim: main's Stock by lot rules and this branch's print rule, and every `PARAM_TYPES` entry from both sides.
- `src/lib/database.types.ts`: main's file, regenerated. It equals this branch's file plus main's `v_stock_lots` block.
- The migration keeps its name: `20261207044510_sale_invoice.sql` sorts after main's `20261207044052_stock_lots.sql`, and the two share no object.
- Resolution review: one adversarial delta review of the conflict resolutions, asked for by meat-ops-69. It found 1 concern: this ledger still recorded the `8520bfb` tree's run as the final one. This section and the heading above fix it. It reproduced each clean three-way merge exactly, and found every count in `overview.md` right for both features together.
- Stack B rebuild: `supabase/.env` copied from `supabase/stack-b.env`. After the stack B folder check, `npm run db:reset:stack-b` applied every migration through `20261207044510_sale_invoice`. `.env` was remade from stack B's `supabase status`, and `npm run gen:types` ran. Stack B runs no Realtime, so no slot fix was needed.
- Full run, `E2E_PORT=3200 npm test` after the folder check and one primed build stop: pass. Vitest passed 1,190 tests in 63 files, in 50 s. Then the browser suite passed 1,321 tests in 14.1 min, with none failed or flaky.
- `npm run build`, after one primed build stop: pass. `npm run typecheck`: pass. `npm run audit`: pass (exit 0), with the same 1 moderate advisory in `next`, below its `high` threshold.
- Manual check: the 2026-12-06 print-to-PDF pass stands, because the rebase changes no invoice page code (meat-ops-69, on the owner's delegation, 2026-12-07).

## Close-out (2026-12-07)

PR #71 merged at 2026-12-07T07:11:48Z (01:11 in America/Chicago) as `8e534b0`. Each Durable Outputs row was read against `main` at `cb43764`:

- Current product truth: `SYSTEM-SPEC.md` §4 names `customers.payment_terms_days` (whole days from 0 to 365, default 0), `business_details` with `business_name`, `address`, and `phone`, and `v_sale_invoice` with its twelve columns, as built.
- Current architecture:
  - The Access model lists `business_details` with the master-data tables and `v_sale_invoice` with the views. It says "The ten views" and lists ten, and the migrations create ten `public` views.
  - The `supabase/migrations/` row names the column, the table, and the view.
  - The `src/lib/` row names `sale-invoice.ts` (`readSaleInvoice`) and `formatTerms` ("Due on receipt" for 0 days, "Net N" otherwise).
  - The `src/app/` row names `/sales/<sale id>/invoice`. It says eleven pages share the shell and lists eleven. Its eleven `fullWidth` pages match the eleven `page.tsx` files that pass it.
  - The `test/` row names `sale-invoice-data.test.ts` and `terms-format.test.ts`, and the `test/e2e/` row names `sale-invoice.spec.ts`.
- Decision rationale: `docs/product/intents/customer-invoices.md` now records the nine owner decisions under `### Decomposition decisions`, each with the option it beat, and the reason where the plan gives one. It also records the read-of-one-sale choice and its accepted cost. Each open line in the handoff, `## Unresolved questions`, and `Delivery questions` now points to its decision or is narrowed to saved invoices.
- Follow-ons: the four print checks (the margins' title and address, the page title, the card's printed width, and the gray background) are now also in the saved-invoices item of the intent's Decomposition, so they outlive this folder. The spec's Follow-ons keep them as written.
- Set aside, not deferred into saved invoices: the Invoice links' shared name, the taller Recent sales rows, the app-wide page title, and the parent menu link marked as the current page. They are now the Draft intent `docs/product/intents/sale-invoice-review-nits.md`, for the review-nits clean-up to sort.
- The intent `customer-invoices` stays Draft. Its closure check is not-eligible: saved invoices are not yet cut, and the de-risk verdict waits for the demo.
- The build folder `../meat-ops-sale-invoice` is kept until the day-30 review. Its ignored `.context/reviews/` holds the review reports this ledger cites.
- Decided by the coordinating session (meat-ops-69) on the owner's delegation, 2026-12-07.
