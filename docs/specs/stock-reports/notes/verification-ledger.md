# Verification ledger: stock-reports

Execution evidence for `docs/specs/stock-reports/`, in the order observed. Every name and figure in the tests and probes is made up.

## Spec-stage reviews, before approval (2026-12-06 to 2026-12-07)

- Reports and each round's dispositions live in the ignored `.context/reviews/stock-reports-spec/` in the main folder. Each disposition file names every finding and its repair. No finding was disputed on its facts, so none went to adjudication.
- Findings by round, as shaping, adversarial, and security:
  - Round 1: 11, 11 with 1 blocker, and 1 nit.
  - Round 2: 5, 5, and Clean.
  - Round 3: 6, 1, and 1. All 8 came from the round 1 and round 2 repairs.
  - Round 4: 6, 2, and Clean. One changed what a criterion requires (AC-0034). The other 7 were wording or record fixes.
- Round 3 was not Clean, so the coordinating session, meat-ops-69, chose on the owner's delegation on 2026-12-07: a round 4 bounded to the round 3 repairs, with a stop rule, and the urgent banner and the "Alerts couldn't be checked." line shown on `/reports` (AC-0045, AC-0046).
- After round 4, meat-ops-69 chose on the owner's delegation on 2026-12-07 that print also hides "Alerts couldn't be checked." (AC-0034), and that no round 5 runs.
- meat-ops-69 approved the spec and plan on 2026-12-07, on the owner's delegation, after reading the last diff and recomputing AC-0004's figures (1.7728, 1.7463, and 1.6989).

## Round 4 repairs, unreviewed (2026-12-07)

The last diff runs from spec `bef9c9f3` and plan `bfb4b7de` (round 4's reviewed revision). It changes 4 spec lines and 3 plan lines, kept as `r5-spec.diff` and `r5-plan.diff` in the review folder.

- AC-0034: print hides the line "Alerts couldn't be checked." too, checked once with an urgent alert open and once with the watch failed. Plan T3's print test gains the failed-watch setup. This is meat-ops-69's decision above.
- The Decision record row and the screens row name the failure line beside the urgent banner.
- The Decision record row's Expected evidence asks for each home's sentence giving its reason, so T4's row-by-row read checks the four reasons before `close-work` does.
- Plan T3's AC-0047 line no longer says the tests "run unchanged". AC-0039 governs any change to them, as for every existing test.
- What Changes names the page shell change for `/reports` only, and the plan says Today and Alerts keep showing no banner.

## Deletion pass (2026-12-07)

- Review added these criteria and tasks:
  - AC-0045, AC-0046, and AC-0047.
  - The error view in AC-0032 and AC-0037.
  - The empty date cases in AC-0018, and AC-0029's data condition.
  - The read-only option in `test/db.ts`.
  - `src/app/reports/error.tsx` and `src/app/page-header.tsx` in T3.
- Each traces to a criterion, a defect a reviewer showed, or a meat-ops-69 decision. None touches a non-goal: sale prices, stock levels over time, a file download, or a menu link. Nothing was cut.

## Probes (rolled back, stack A)

- 2026-12-06: the report query over receipts made through `receive_lot`, `void_receipt`, and `correct_receipt` gave AC-0004's 1.7728 against a plain mean of 1.7463, and 1.6989 after the correction. The plan's Design (LLD) has the full result.
- 2026-12-07: Postgres accepted `set transaction read only` after the session's earlier statements, then refused an `update` inside a PL/pgSQL block with "cannot execute UPDATE in a read-only transaction".

## Notes for the build

- The security pass leaves two checks for the implementation review. AC-0014's test must use the read-only option on `inOperatorTransaction`, not a session of its own. `raw_cost_report`'s body must stay one query with no exception handler.

## Build (2026-12-07, `../meat-ops-stock-reports` on stack B)

- Branch `feat/stock-reports` cut from `origin/feat/sale-invoice` at `a043c7d` (PR #71, not yet merged), by the coordinating session's choice on 2026-12-07 so the build could start before #71 merged. The base freshness check against `origin/feat/sale-invoice` was current. #71 merged as `8e534b0` the same day; the branch is rebased onto `origin/main` before its pull request, so the plan's base rule holds for the pull request.
- Stack B was rebuilt from this folder's migrations with `npm run db:reset:stack-b` after the folder check listed no other stack B folder. `npm run gen:types` then matched the committed types.
- The migration is `20261207064920_raw_cost_report.sql`, after #71's latest (`20261207044510`).

### T1: the function

- Red first: all 14 tests of `test/raw-cost-report.test.ts` failed because `raw_cost_report` did not exist. After `supabase migration up` and `npm run gen:types`, all 14 passed, and `test/access.test.ts` passed with the function in its fixture and argument map (26 tests across the two files). `npm run typecheck` passed.
- The tests catch a broken function: on stack B, a `create or replace` with the tie order's `receipt_seq desc` turned ascending failed AC-0006 only. A version with a plain `avg` of the costs and voided receipts counted failed AC-0002 and AC-0004. The migration's own function was then restored, and all 14 passed again.
- AC-0014 uses the new `readOnly` option on `inOperatorTransaction`, which runs `set transaction read only` before the callback. A `receive_lot` through the same `call` after the report was refused with "cannot execute", and the lots were unchanged. This is the security pass's first build check.
- The function body is one query with no exception handler, the security pass's second build check.

### T2: the period and the read

- Red first: both test files failed to load because `src/lib/reports.ts` did not exist. With the module in place, `test/reports.test.ts` and `test/raw-cost-report.test.ts` passed (20 tests), and `npm run typecheck` passed.
- The plan's `implementation-discovered` read: `rpc("raw_cost_report", ..., { count: "exact" })` with `.order("code")` and `.range()` returns an exact count for the set-returning function on stack B. AC-0015 read 1,001 rows (`max_rows` 1,000, plus RAW-TOM) through three pages, in the order the function's own rows run. The kill condition did not fire.

### T3: the page

- `test/e2e/reports.spec.ts` passed on its first run against the production build on stack B: 25 tests in 13.1 s (with the two sign-in setup tests).
- `test/e2e/home.spec.ts`, `test/e2e/alerts.spec.ts`, and `test/e2e/sale-invoice.spec.ts` then passed against the same build: 112 tests in 2.8 min. That includes AC-0047's three named tests, unchanged, and the invoice's print tests, unchanged, under the widened print rule.
- The page shell's change is a `banner` option on `PageShell` that defaults to "not Today". Only `/reports` passes it, so Today and Alerts behave as before.
- Visual check of the real build, with a throwaway spec that was deleted after use. It took screenshots of `/reports` with an urgent alert open, RAW-TOM's AC-0004 receipts, a product with no receipt, an inactive product with a receipt, and AC-0036's long values, at 390 px and 1280 px, on screen and in print, plus the refused period and Today. What showed:
  - Each entry is a card headed by code and description, with the five labelled values. "Lowest paid" and "Highest paid" each show the cost, then the vendor and the date on the next line.
  - The 60-character vendor breaks inside its own line, and the costs, lbs, and dates stay whole.
  - Print shows only the section heading, the period line, and the cards.
  - The refused period shows the form and the message, with no button.
  - Today's "Sales and stock value" ends with the "Reports" link, under the tiles.

### T4: the durable docs, read row by row against the code

- Reads (`SYSTEM-SPEC.md` §4): the `raw_cost_report` entry names its two dates, all twelve columns by name, the products it lists (raw products that are active or have a period receipt), the receipts it counts (not voided, received in the period, both ends included, at current weight and cost), and the tie rule (latest by received date, then entry order). It gives the reasons for a function and for the latest receipt on a tie, and says what the count shows.
- Money figures (`docs/costing.md`): the opening lists name `raw_cost_report` and `test/raw-cost-report.test.ts`. The new section "Cost paid over a period" gives the formula, its rounding to 4 places, why it is weighted (the stock-reports intent's 90-day measure reads it, and the sentence states that measure), why it never divides by 0, and AC-0004's example: 1.77275 rounds to 1.7728 against a plain mean of 1.7463, then 1.6989 after the correction.
- Screens (overview `src/app` row) names:
  - `/reports`, its form, and its date defaults;
  - the refusal message and the report's parts;
  - its error view, and the "Reports" link at the end of Today's first section;
  - the menu marking Today, and the banner and failure line kept there, with the reason;
  - the print rule covering a report, and the shared `print-button.tsx`.
- Database and access: the `supabase/migrations/` row names `raw_cost_report` as a read function that runs as the caller and writes nothing, with EXECUTE for `authenticated` only. The Access model table names it in the `anon`, non-operator, operator, and `service_role` rows. The paragraph under the table says it works as `price_what_if` does.
- Data layer: the `src/lib/` row names `reports.ts`, `reportPeriod`, and `getRawCostReport`'s complete paged read, its lines, and its check that a product with a period receipt has every figure.
- Test suites: the `test/` row names `raw-cost-report.test.ts` and `reports.test.ts`. The `test/e2e/` row names `reports.spec.ts` and `reports-page.ts`.
- Decision record: the four reasons sit in their homes. The function and the tie reasons are in §4, the count in §4, the average in `docs/costing.md`, and the banner and line in the `src/app` row.

### Implementation review, round 1 (2026-12-07)

Subject: the staged build against `456c5fd`, the spec commit before the rebase (it is `af4c685` on the pushed branch), with T1 to T4 green and the full run in progress. Raw reports are in `.context/reviews/stock-reports-build/` (ignored), one `1-post-gates-<role>-raw.md` per reviewer.

- security-reviewer: Clean. It confirmed both build checks: AC-0014 uses the `readOnly` option, and the body is one query with no exception handler. Its Not checked list names runtime probes, the hosted project, pg_graphql exposure, dependency CVEs, a whole-history query's cost, and a line-by-line read of the doc prose. None is a finding.
- experience-reviewer: not installed, so not run. design-reviewer: not warranted, since no architecture artifact changed.
- adversarial-reviewer, quality-engineer, and frontend-reviewer: 11 findings. The dispositions follow. No finding was disputed, so none went to adjudication.

| Reviewer | Finding | Disposition |
| --- | --- | --- |
| adversarial 1 (Concern) | The base and the AC-0039 read | Fixed. The plan's Constraints and the Build entry name the real base and who chose it. T5's AC-0039 read uses `origin/main...HEAD` after the rebase. |
| adversarial 2 (Concern) | AC-0016 used a stand-in | Fixed. AC-0016's test is in `test/raw-cost-report.test.ts` and gets a real refusal: a non-operator's call, which the function refuses with no grant change. |
| adversarial 3 (Nit) | §4 left four columns unnamed | Fixed. The entry names all twelve. |
| adversarial 4 (Nit) | "the intent" unnamed | Fixed. The sentence names the stock-reports intent and states its measure. |
| quality 1 (Concern) | Voids tested only for the count | Fixed. AC-0002's two voided receipts carry their own weight, cost, vendor, and date, and the test checks every figure. AC-0001 adds an inactive product whose only period receipt is voided, which gets no row. |
| quality 2 (Concern) | Lowest and highest vendor and date untested at the function | Fixed. A new AC-0006 test has the lowest and highest at different vendors on different dates. |
| quality 3 (Concern) | Null checks in the page | Fixed. `getRawCostReport` returns lines whose `figures` is null for a product with no period receipt. A null figure, vendor, or date on a product with a receipt fails the read with "getRawCostReport failed:". A pure test in `test/reports.test.ts` proves that check. The page holds no null checks. |
| quality 4 (Nit) | The plain-mean query tested Postgres | Fixed. It is now a comment. |
| frontend 1 (Concern) | The refusal was plain text | Fixed. The message is an alert in the error color, and both dates carry `aria-invalid` and point at it. The refused-period browser tests check both. The report test checks that neither date is marked. |
| frontend 2 (Nit) | A printed entry could split | Fixed. An entry avoids a page break inside it in print. |
| frontend 3 (Nit) | Today carries `aria-current="page"` on `/reports` | Not changed: AC-0021 requires it. The coordinating session agreed on 2026-12-07 and put it on the review-nits clean-up list, to cover every page that marks a parent menu link. |


Checks after the fixes (2026-12-07, stack B):

- The pre-fix full run (`E2E_PORT=3200 npm test`) passed: 1,210 Vitest tests in 65 files and 1,344 browser tests in 13.8 min.
- `test/raw-cost-report.test.ts`, `test/reports.test.ts`, and `test/access.test.ts` pass after the fixes: 34 tests. `npm run typecheck` passes.
- The strengthened tests catch the wrong functions the quality review named. On stack B, a `create or replace` that counted voided period receipts in every figure and in which products show, while still leaving them out of `receipts`, failed AC-0001 and AC-0002. One that put the highest receipt's vendor and date beside the lowest cost failed the new AC-0006 test only. The migration's own function was then restored, its body's md5 matched the migration's (`c1f8fe5d...`), and all 17 tests passed.

### T5: the full run and the test diff

- Rebased onto `origin/main` at `cb43764` on 2026-12-07, which holds #71 (`8e534b0`, `sale-invoice`) and #72 (`stock-by-batch`). No conflict. The migration list did not change, so stack B kept this folder's migrations and needed no reset. `docs/architecture/overview.md` keeps both the branch's rows and #73's added sentence in "Re-check after a push".
- AC-0039, read on 2026-12-07 from the branch point with `origin/main` (`cb43764`): `git diff origin/main...HEAD -- test/` changes 7 files. The four new files are `test/raw-cost-report.test.ts`, `test/reports.test.ts`, `test/e2e/reports.spec.ts`, and `test/e2e/reports-page.ts`. In the three existing files every line is an addition except one comment line reworded:
  - `test/access.test.ts`: the operator fixture's `raw_cost_report` call with its `expect(...).toBeNull()` and `exercised.add`, and the argument map entry. These are a fixture call and a list entry.
  - `test/db.ts`: `"raw_cost_report"` in `OperationName`, `p_from` and `p_to` in `PARAM_TYPES`, and the `readOnly` option on `inOperatorTransaction`, whose comment gained a sentence. No assertion changed.
  - `test/global-setup.ts`: the restore of the function's EXECUTE grant after a killed run.
  `git status --short test/` is empty. No expectation in an existing test file changed, so no Ask first approval was needed.
- AC-0038: on the rebased branch, after the folder check, `E2E_PORT=3200 npm test` passed on 2026-12-07 from 07:24 to 07:38 UTC: 1,212 Vitest tests in 65 files and 1,344 browser tests in 13.4 min.

### Implementation review, round 2 (2026-12-07)

Subject: the fixes since round 1, diffed from round 1's subject rebuilt as a commit (`1fcc7e0`, on no branch) to `efb7e76` over the branch's files. Raw reports are `2-post-gates-<role>-raw.md` in the same folder.

| Reviewer | Finding | Disposition |
| --- | --- | --- |
| adversarial 1 (Concern) | T2's `Tests` still named the stand-in for AC-0016 | Fixed. T2's `Tests` names the non-operator test against the stack and the pure test of the read's check. No plan line names a stand-in for AC-0016. |
| adversarial 2 (Nit) | Round 1's subject commit is on no branch after the rebase | Fixed. Round 1's subject line says `456c5fd` is the pre-rebase copy of `af4c685`. |
| quality 1 (Concern) | No fixture pinned the highest cost's own ranking | Fixed. The new AC-0006 test's highest cost is the earliest receipt, its lowest a middle one, and its latest receipt costs between them. On stack B, a function that ranked the highest by date before cost failed that test only; the real function was then restored (body md5 `c1f8fe5d...` again). |
| quality 2 (Concern) | No passing case for the read's lines in Vitest | Fixed. A pure test in `test/reports.test.ts` turns a complete row and a no-receipt row into the expected lines, with a different vendor, cost, and date at each extreme. A read that filled the lowest from the highest columns failed it. |
| security | Clean | Its Not checked list names runtime probes, error redaction, logging (a repo-wide pattern), and the round 1 items. None is a finding. |

- After these fixes, `test/raw-cost-report.test.ts` and `test/reports.test.ts` pass (23 tests), and `npm run typecheck` passes.
| frontend | Clean | It read the fixed page against the fresh captures of the report, print, and both refused periods at 390 px and 1280 px. |

- Round 2 was the last round the review cap allows. Its four findings were fixed after it, in tests and docs only. On 2026-12-07 the coordinating session (meat-ops-69), on the owner's delegation, accepted those fixes on their evidence without a third round: `2cc31e0` touches only the ledger, the plan, and the two Vitest files, two of its fixes are new tests that fail against a wrong version, and Vitest on that commit passed 1,213 tests in 65 files.

## Finish (2026-12-07)

- Every acceptance criterion is checked against its proof above: AC-0001 to AC-0016 in the function and read suites, AC-0017 to AC-0019 in the pure suite, the browser criteria in `test/e2e/reports.spec.ts` with AC-0047's named tests in `home.spec.ts` and `alerts.spec.ts`, AC-0038 in the final full run, and AC-0039 in the T5 read.
- The spec is Shipped and the plan Done. `lint-spec-status` and `lint-graph-pointers --base-ref origin/main` report no violation, and `lint-priority-field` prints nothing.
- `npm run audit` exits 0. Its one moderate report is the Next.js advisory that `main` already ships; this branch changes no dependency, and the upgrade is the owner's call.
- The final diff holds only made-up names and figures, and no file from `private/`.

## Rebase onto `35c81e4` (2026-12-07)

- Rebased onto `origin/main` at `35c81e4`, which holds #77 (`edb264b`, `lot-count-and-write-off`) and the close-outs #75 and #76. Only the feature commit changed (`ffacfe4` became `729fdcc`). #77 adds no migration, so `20261207064920_raw_cost_report.sql` stays the latest.
- Two conflicts, each resolved by keeping both sides:
  - `test/global-setup.ts`: #77's grant heals for `lots` and `lot_adjustments`, then this branch's heal of EXECUTE on `raw_cost_report`.
  - `docs/architecture/overview.md`: the `src/lib/`, `src/app/`, `test/`, and `test/e2e/` rows, merged word by word against `cb43764`. A script confirmed each merged row differs from `main`'s row by exactly this branch's word changes, and from this branch's old row by exactly #77's.
- The folder moved to stack A by the coordinating session's choice, since stack B is the lot-locations build. `supabase/.env` was deleted. After the folder check, a guarded `supabase db reset` rebuilt stack A from this folder's migrations. `.env` was remade from stack A (port 54321). `npm run gen:types` changed nothing, and `npm run typecheck` passes.
- AC-0039, read again from the branch point `35c81e4`: `git diff origin/main...HEAD -- test/` changes the same 7 files with the same lines as the T5 read, and `git status --short test/` is empty.
- One delta adversarial review of the resolutions (`.context/reviews/rebase-35c81e4/1-delta-adversarial-reviewer-raw.md`, ignored):

| Finding | Disposition |
| --- | --- |
| Concern 1: the overview's `src/app/` row said no page keeps the 34rem cap, but `/reports` does not pass `fullWidth` | Fixed. The row says `/reports` alone keeps the cap. |
| Concern 2: this ledger still named `cb43764` as the branch point | Fixed by this section. |
| Nit 3: the `test/e2e/` row says only `home.spec.ts` fails a read by revoking a grant, though `reports.spec.ts` and `sale-invoice.spec.ts` do too | Left for the review-nits clean-up. The sentence is `main`'s and was already false there. |
| Nit 4: `stock-by-batch-review-nits.md` names three reads that wrap `readAllPages` alike, and `getRawCostReport` is a fourth | Left for the review-nits clean-up, which reads that item. |
| Nit 5: `lot-count-and-write-off.md` says `stock-reports` owns reports, while `stock-reports.md` leaves out counts and write-offs, so a report of past adjustments has no owner | Left for the stock-reports close-out, which edits that intent. |

- The coordinating session (meat-ops-69), on the owner's delegation on 2026-12-07, gave a standing approval for the Realtime slot fix on this build's full runs on stack A until it merges.

- AC-0038, first run on the rebased head `04d162d`, after the folder check: plain `npm test` on stack A from 08:14 to 08:34 UTC. Vitest passed 1,270 tests in 67 files, and the browser suite passed 1,365 of 1,366 in 18.7 min. The one failure was `test/e2e/receiving.spec.ts:316` ("the form after an AC-0010 refusal of a blank weight meets the page-state checks"), where axe found no `document-title`. That file is `main`'s and outside this branch's diff. Stack A then held 190,364 dead `pg_class` rows, with the Realtime slot 18,355 transactions behind. Alone, `npm run test:e2e -- test/e2e/receiving.spec.ts` passed 66 of 66 in 55.4 s.
- The slot fix before the final run, after the folder check: 196,223 dead `pg_class` rows with the slot 18,679 transactions behind before it, and 0 dead rows with the new slot 5 transactions behind after it.
- AC-0038, final run on `13066af`, after the folder check: plain `npm test` on stack A passed on 2026-12-07 from 08:36 to 08:59 UTC: 1,270 Vitest tests in 67 files and 1,366 browser tests in 21.8 min. `receiving.spec.ts:316` passed both alone and in this run, so its first-run failure was a flake.

## Close-out (2026-12-07)

PR #74 merged at 2026-12-07T16:52:32Z (10:52 in America/Chicago) as `847c662`. Each Durable Outputs row was read against `main` at `034ab13`:

- The reads: `SYSTEM-SPEC.md` §4 has the `raw_cost_report(p_from, p_to)` entry. It names the two dates, all twelve columns, the products it lists (each active raw product and any with a period receipt, in code order), the receipts it counts (not voided, received in the period, at current weight and cost), and the tie rule (the latest by received date, then entry order). That matches `supabase/migrations/20261207064920_raw_cost_report.sql`.
- The money figures: `docs/costing.md` names `raw_cost_report` in its opening list of functions and `test/raw-cost-report.test.ts` in its list of suites. Its "Cost paid over a period" section gives the average paid's formula, rounded to 4 places, and AC-0004's worked example.
- The screens: the overview's `src/app/` row names `/reports`, what it shows, its date defaults, its refusal message, Today marked in the menu with the urgent banner and the "Alerts couldn't be checked." line still shown, the "Reports" link on Today, the empty texts, its error view, and the print rule that covers the invoice and the report.
- The database and access: the `supabase/migrations/` row and all four rows of the Access model's table name `raw_cost_report`, which runs as the caller and writes nothing, with EXECUTE granted to `authenticated` only, operators allowed, and every other caller refused.
- The data layer: the `src/lib/` row names `reports.ts`, with `reportPeriod`, the period check, and `getRawCostReport`, the complete read page by page.
- The test suites: the `test/` row names `raw-cost-report.test.ts` and `reports.test.ts`, and the `test/e2e/` row names `reports.spec.ts` and its page object `reports-page.ts`.
- Decision record: each choice is current behavior in its home, and the four reasons are stated there. The function and the tie rule are in the §4 entry, the receipt count is there too, the average paid is in `docs/costing.md` (its 90-day measure), and the banner and the line are in the overview's `src/app/` row.
- Accepted risk: the intent still holds the "Owner's choice" line and the `validation_hook` in De-risk.
- Delivery coordination: the navigator's record query shows `spec:stock-reports` under `intent:stock-reports` with no delivery diagnostic.

The open Assumptions have homes. The Defaulted labels and texts are the code's and its tests'. The hosted push is covered by `hosted-real-data-load` and the overview's "The hosted project". The business owner's own meaning of the range is in the intent's Unresolved questions. The missing experience-design pack is a tooling gap that leaves no product fact to keep. The accepted risk is in the intent's De-risk section. The base-commit assumption ended with the merge. The intent's Delivery questions now point to where each was settled.

What the reviews set aside, and the coordinating session's (meat-ops-69) choices on the owner's delegation, 2026-12-07:

- Two items went to a new Draft intent, `docs/product/intents/stock-reports-review-nits.md`, for a later review-nits clean-up (they are outside the `review-nits-2026-12` cut): the `test/e2e/` row's error-view sentence (delta review, Nit 3), and `getRawCostReport` as a fourth paged read (Nit 4).
- Round 1's frontend Nit 3, Today's `aria-current="page"` on `/reports`, was already in `docs/product/intents/sale-invoice-review-nits.md`, which names `/reports`. Nothing was added.
- A report of past counts and write-offs (Nit 5): the stock-reports intent's Boundary now says it is a follow-on of that intent once the owner asks, as `lot-count-and-write-off` already says. Recording them stays with `lot-count-and-write-off`.
- The first full run's one failure, `test/e2e/receiving.spec.ts:316`, went into `docs/product/intents/local-stack-catalog-bloat.md` as a dated sighting.

The intent is Fulfilled with its closure record. Its validation hook, its 90-day measure, and the by-hand check stay open in the intent. `docs/lifecycle/stock-reports.json` enrols the spec as `cool-30-days`, review on 2027-01-06.

The build folder `../meat-ops-stock-reports` stays until 2027-01-06. Its ignored `.context/reviews/stock-reports-build/` and `.context/reviews/rebase-35c81e4/` hold the review reports this ledger cites. It goes at the day-30 review.
