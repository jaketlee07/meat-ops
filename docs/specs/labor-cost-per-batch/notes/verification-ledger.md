# Verification ledger: labor-cost-per-batch

Execution observations, newest last. Each entry names the task, the command,
and the observed result. Work runs in the `meat-ops-labor-cost-per-batch` folder
on this Mac, on branch `feat/labor-cost-per-batch`, on stack B.

## Gates before EXECUTE

- Pre-EXECUTE reviews closed on 2026-12-06 after four rounds. The raw and adjudication reports are under the ignored `.context/reviews/5ad2467d-212a-4b37-a5ac-d7a8785b8899/` in the main `meat-ops` folder.
  - Round 1: shaping-reviewer 12 findings; security-reviewer 2, both sustained; adversarial-reviewer 14, of which adjudication sustained 12 and refuted 2. All repaired.
  - Round 2: security-reviewer Clean; shaping-reviewer 5 low; adversarial-reviewer 4 nits, each also a shaping finding. All repaired.
  - Round 3: security-reviewer and shaping-reviewer Clean; adversarial-reviewer 1 concern (AC-0035's typed "abc" could not hold on the page, since Pricing's forms run the field rule in the browser first). AC-0035 moved to the server-side save step.
  - Round 4, AC-0035 only: security-reviewer and adversarial-reviewer Clean.
- The coordinating session (meat-ops-69) approved the spec and the plan on the owner's delegation on 2026-12-06, and accepted the wrong-rate risk and the copy changes. It assigned this folder and stack B, and committed the spec and plan as `f8f6b08`.
- Carried to the implementation-stage security review: does the real Pricing action pass `checkCaller`'s own answer into the labor-rate save step? The spec-stage test uses a fake caller, so it cannot show that.

## Setup and baseline

- 2026-12-06. `supabase/.env` is an exact copy of `supabase/stack-b.env`. `npm ci --ignore-scripts` exited 0. `supabase start` started stack B. The folder check listed no folder, and `npm run db:reset:stack-b` applied every migration through `20261110031106_home_figures.sql`. The `.env` was made from stack B.
- The first `npm run build` stopped with the Next.js `SecurityFatalError` notice, as expected in a fresh folder.
- `E2E_PORT=3200 npm test` exited 0 before any change: Vitest 58 files and 1,101 tests passed in 36 s, then the browser suite passed 1,271 tests in 13.2 minutes.

## T1 and T2: the rate, the crew columns, and `produce_batch`

- 2026-12-06. Both migrations came from `supabase migration new`: `20261207031958_labor_rate.sql` and `20261207031959_crew_labor.sql`.
- Red first: with the migrations written but not applied, and `test/db.ts` truncating `labor_rate`, `npx vitest run test/crew-labor.test.ts` failed every test with `relation "labor_rate" does not exist`.
- `supabase migration up` applied both files to stack B (the folder check listed only `meat-ops-sale-invoice`, which is on stack A). `npm run gen:types` added `labor_rate`, `set_labor_rate`, the four crew columns, and the two crew arguments to `src/lib/database.types.ts` (54 lines).
- `npx vitest run test/crew-labor.test.ts test/costing.test.ts`: 2 files, 24 tests passed. The golden numbers AC-0001 to AC-0007, AC-0009, and AC-0037 passed with the figures the spec gives.
- `test/access.test.ts` gained the rate in its fixture and `set_labor_rate` in `validArgs` (AC-0032's list): 12 tests passed.
- `npm run test:costing`: 3 files, 46 tests passed. `npx vitest run test/receipt-corrections.test.ts test/batch-reversal.test.ts test/crew-labor.test.ts`: 3 files, 113 tests passed.
- `npm run typecheck` first failed: the hand-built `ProductionBatch` row in `test/save-batch.test.ts` lacked the four crew columns. It gained them as null (AC-0032's typed fixture rows), and the typecheck exited 0.

## T3: the rules, reads, writes, and texts

- 2026-12-06. `produceBatch` sends `p_crew_size` and `p_crew_hours`; `setLaborRate` and `getLaborRate` write and read the rate; `listRecentBatches` selects the four crew columns; `parseBatchForm` gains the crew pair; `parseLaborRate` sits beside `parseListPrice`; `format.ts` gains `formatHours` and `formatRatePerHour`. The Crew and Crew labor texts live in `src/app/production/crew-text.ts`, and `form-fields.ts` gains both crew fields in `FIELD_ORDER` and `readFields`.
- `npx vitest run test/production-rules.test.ts test/pricing-rules.test.ts test/format.test.ts test/production-data.test.ts`: 4 files, 131 tests passed. The test inputs in `test/production-rules.test.ts` and `test/save-batch.test.ts` gained blank crew fields (AC-0032's blank-field inputs).

## T4: Production takes, checks, and shows the crew

- 2026-12-06. The crew pair sits after Notes in the form's number-pair layout and empties after a save, as Raw lbs, Finished lbs, and Notes do (the spec is silent on this; a crew belongs to one batch). The check step gains Crew after Finished lbs, the panel gains Crew and Crew labor after Raw cost, and each Recent batches item gains a wrapper `div` holding a `dl` of Crew and Crew labor after its figures, so `:scope > dl` stays the five figures.
- `npx vitest run test/save-batch.test.ts`: 13 tests passed, the new crew case among them.
- The browser run of `production-crew.spec.ts`, `production.spec.ts`, `look-floor-pages.spec.ts`, and `list-search.spec.ts` passed 257 of 259. Two failures were in the new spec:
  - AC-0024: the spec seeded a 5,000-lb lot for three 2,000-lb batches, and the third was refused as a shortfall. The lot is now 10,000 lbs at 1.68; the costs are the same.
  - AC-0023: at 1024 px with 20 px text, a Recent batches card broke "$648,688.3247/lb" across two lines, because a card's value is capped at 60% of its row. The crew line's values now drop under their label when they do not fit beside it, as the panel's do.
- AC-0023's check is a fit check, not `expectWhole`: `expectWhole` also needs each value on one line, which AC-0023 does not ask and which "Per-lb fees used, no labor rate when saved" cannot meet at 390 px with 20 px text. The check reads each Crew and Crew labor value's overflow, keeps every line of it inside its pair's row and its card, and refuses a word split across lines.

## T5: Pricing sets the labor rate

- 2026-12-06. The Labor rate section follows the what-if in the list view only. Its save step, `decideLaborRate` in `src/app/pricing/save-labor-rate.ts`, settles the caller, then runs `parseLaborRate`, then writes. The server action `saveLaborRate` in `src/app/pricing/actions.ts` passes the same `caller` the price actions use, which returns `checkCaller()`'s answer and its session client, and the write uses that client.
- The section's saved and refused regions are live regions by `aria-live`, not by role: the list's own `[role=status][tabindex=-1]` and `[role=alert][tabindex=-1]` regions are what `savedRegion` and `refusedRegion` in `test/e2e/pricing-page.ts` find, and a second region of each role would make those locators match two elements.
- `npx vitest run test/save-labor-rate.test.ts test/pricing-rules.test.ts test/save-change.test.ts`: 3 files, 76 tests passed.

## T6: the durable docs

- 2026-12-06. `docs/costing.md` gains `test/crew-labor.test.ts`, `test/e2e/production-crew.spec.ts`, and `test/e2e/labor-rate.spec.ts` in its opening lists; the crew labor rule and the `labor` fee it replaces in the cost build-up; a Crew labor section with AC-0002 to AC-0007's numbers, the rate a batch keeps, the correction, and both accepted risks with their dates; and, in the Rounding note, the crew hours, labor rate, and crew labor rows and the Crew, Crew labor, and Labor rate texts. No existing statement or golden number changed: the only changed lines are the two suite lists, which gained names.
- `SYSTEM-SPEC.md` §4 gains `labor_rate` and the four crew columns, and its finished-lot and sale-line cost wording includes crew labor; §5's Produce a batch gains the optional crew and its costing, and Correct a receipt keeps crew labor beside the fees.
- `docs/architecture/overview.md`: the `supabase/migrations/`, `src/lib/`, `src/app/`, `test/`, and `test/e2e/` rows and the Access model name `labor_rate`, `set_labor_rate`, the crew, the Labor rate section, and the new suites.

## Coordination notes from meat-ops-69

- 2026-12-06. On this branch, the intent's `Related intents: capability:batch-stages-and-scanning` edge dangles, because that intent is not on `main`; it resolves when the stock-by-batch PR merges. The PR body notes it, and this branch does not add that intent or `warehouse-locations`.
- If sale-invoice merges first, this branch rebases onto `main` and adds its `business_details` table beside `labor_rate` in `test/access.test.ts`'s lists. If this branch merges first, sale-invoice does the reverse.

## First full run, and the changes approved under Ask first

- 2026-12-06. `E2E_PORT=3200 npm test` exited 1: Vitest 60 files and 1,155 tests passed, then the browser suite passed 1,281 and failed 4 in 14.5 minutes.
  - `test/e2e/look-pages.spec.ts:220` (AC-0002 of the tiles) and `test/e2e/pricing.spec.ts:249` and `:320` failed on the Labor rate section: the list's Tab walk has one more button (Save rate), and `groupHeadings` in `test/e2e/pricing-page.ts` read the "Labor rate" h2 as a fourth group.
  - `test/e2e/look-floor-pages.spec.ts:395` (the Sales table at 1280 px) failed once: the sale number "S-20261008-644864" did not fit its cell.
- The coordinating session (meat-ops-69) approved three changes under Ask first, on the owner's delegation, on 2026-12-06. They join AC-0032's list:
  - `test/e2e/look-pages.spec.ts:220` and `test/e2e/pricing.spec.ts:272` count `1 + 4 + 2` buttons instead of `1 + 4 + 1`, with a comment naming Save rate.
  - `groupHeadings` in `test/e2e/pricing-page.ts` leaves out the "Labor rate" heading, as it leaves out the what-if heading. The section keeps its h2.
- The Sales layout failure is a flake, not caused by this change. A rerun of `look-floor-pages.spec.ts:395` alone, with `pricing.spec.ts`, `look-pages.spec.ts`, `labor-rate.spec.ts`, and `production-crew.spec.ts`, passed 117 tests in 55.8 s. From the branch point `4ec980b`, the branch changes nothing under `src/app/sales/`, nor `globals.css`, `facts.tsx`, `form-parts.ts`, `list-search.tsx`, `page-header.tsx`, `status-tag.tsx`, `form-column-grid.ts`, or `layout.tsx`. `format.ts` only gains two functions. `/sales` imports only `listFinishedProducts` from `production.ts`, which is unchanged. Neither `/sales` nor its test changes in this branch.

## Implementation review, round 1

- 2026-12-06. Subject: the working tree against `f8f6b08`, cut as one diff (3,174 lines) after the approved test-line changes. Four reviewers ran in parallel, read only. Their complete reports are under the ignored `.context/reviews/labor-impl/` in this folder (`1-<reviewer>-raw.md`), with the shared brief (`packet.md`) and 18 full-page captures of `/production?product=502` and `/pricing` at 390, 1024, and 1280 px with 16 and 20 px text (`captures/`, with `observations.md`).
- Reviewers chosen from `review-rules.json`: adversarial-reviewer (always); security-reviewer (a new table, a new and a changed `SECURITY DEFINER` function, and a new server action; modules `access-control` and `exceptional-conditions`); quality-engineer (high-risk: a stateful migration; modules `state-and-idempotency` and `drift-and-rollback`); frontend-reviewer (the diff's main output is page markup and classes). experience-reviewer was not run: its rule never makes it mandatory, and the frontend pass read the rendered captures.
- security-reviewer: Clean. It answered the carried question from the code: `saveLaborRate` passes the same `caller` the price actions use, which returns `checkCaller()`'s own answer and its session client; `decideLaborRate` returns on ended, not-operator, and failed before it parses or writes, and writes only with that client; `set_labor_rate` runs `private.assert_caller` first besides. A rolled-back catalog read on stack B confirmed the grants, RLS, policy, `SECURITY DEFINER`, and empty `search_path` of `labor_rate`, `set_labor_rate`, and the eight-argument `produce_batch`, and that no six-argument `produce_batch` remains. Its notes say no browser replay drives `saveLaborRate` with a non-operator; the spec routes AC-0035 to the save-step test and AC-0014 to the database, so none is added.
- frontend-reviewer: Clean. It read the rendered captures and the markup. It left the existing Cost per finished lb figure, which breaks inside "/lb" at the spec's stress values (1280 px table, 1024 px cards at 20 px), out of scope: the diff does not change that column, and AC-0023 covers Crew and Crew labor text only.
- quality-engineer: 2 nits, both fixed.
  1. `test/save-batch.test.ts`: the crew save-step test's fake `readBefore` returned a hand-built crew whatever the fields said, so it could not fail. The fake now runs the fields through `parseBatchForm`, as `saveBatch`'s own `readBefore` does, and the title says what it proves.
  2. `test/save-labor-rate.test.ts`: the failure cases silenced the log and checked nothing. Each case now pins its one log line (`saveLaborRate failed at before-write: ...` or `... at write: ...`), and the ended and non-operator cases pin that nothing is logged.
  - Mutation check, each undone from a backup copy: with the crew line removed from `parseBatchForm`, the save-batch crew test failed (1 of 13); with the log line removed, 5 of 9 labor-rate tests failed; with the log naming `saveListPrice`, 5 of 9 failed.
- adversarial-reviewer: 1 concern and 2 nits, all fixed.
  1. `plan.md` T4's Tests named `expectWhole` for AC-0023, and T5's Touches and Done when left out `test/e2e/look-pages.spec.ts`. Both now match what was built and cite this ledger.
  2. `docs/architecture/overview.md` said `_server/caller.ts` settles the caller for "the three pricing actions"; it now says four, `saveLaborRate` among them.
  3. `crew-text.ts` showed the stored crew size by plain interpolation, against the overview's rule that batch figures show through `src/lib/format.ts`. `format.ts` gains `formatCrewSize` ("1 person", "4 people"), which `crewText` uses; `test/format.test.ts` covers 1, 4, and 999.
- After the fixes: `npx vitest run test/format.test.ts test/save-batch.test.ts test/production-rules.test.ts`: 3 files, 80 tests passed; `test/save-labor-rate.test.ts` and `test/save-batch.test.ts`: 22 passed; `npm run typecheck` exited 0.
- Other gates on 2026-12-06: `npm run audit` exited 0 at its `high` level; it lists one moderate set of Next.js advisories (next 16.0.0 to 16.4.4), which this branch does not change, since it adds and upgrades no dependency. `lint-spec-status.py`, `lint-graph-pointers.py --base-ref origin/main`, and `lint-priority-field.py` reported no violation.

## Implementation review, rounds 2 and 3

- 2026-12-06, round 2, scoped to the round 1 fixes: quality-engineer Clean. adversarial-reviewer 2 nits, both fixed: the plan's Quality attributes line still said the layout checks reuse `expectWhole`, and the plan's Interfaces line and the overview's `src/lib/` row named two crew formats in `format.ts`, not three.
- 2026-12-06, round 3, scoped to those two fixes: adversarial-reviewer 2 nits.
  1. The plan's T3 Tests line listed format cases for two formats only. It now names the crew size cases at 1, 4, and 999.
  2. The spec's What Changes line names "The hours and rate formats: `src/lib/format.ts`." It stays as approved: the spec and plan were approved by the coordinating session, and this line names the file the formats live in, which is right. The crew size format came from round 1's review fix to keep a stored figure on `format.ts`, as the overview's rule asks, and it changes no criterion or text on screen. The plan, the overview, and this ledger name it.
- Reports: `.context/reviews/labor-impl/2-*-raw.md` and `3-adversarial-reviewer-raw.md`.

## Standing approval: the Realtime slot fix on stack B

- 2026-12-06. The coordinating session (meat-ops-69) gave a standing approval for this build, on the owner's delegation: if a full run on stack B slows well past the baseline (13.2 minutes for the browser suite), or the catalog-reading suites time out at 5 s, then before each remaining full run, run the folder check; as `supabase_admin` in `supabase_db_meat-ops-b` only, terminate the backend of the `cainophile_*` replication slot; run `vacuum pg_class`; and log the dead `pg_class` rows and the slot lag before and after. Stack A's container and the hosted project are never touched.

## T7: the full suite and the diff read

- 2026-12-06, AC-0031. The folder check listed only `/Users/jakelee/Developer/meat-ops-sale-invoice`, which is on stack A. After a priming `npm run build` stopped once with the Next.js notice, `E2E_PORT=3200 npm test` exited 0 on stack B: Vitest 60 files and 1,156 tests passed in 54 s, then the browser suite passed 1,285 tests in 17.4 minutes. The run covers the code after the round 1 review fixes; rounds 2 to 4 changed only `plan.md`, `docs/architecture/overview.md`, and this ledger. The browser suite took 4.2 minutes longer than the 13.2-minute baseline, with no time-out, so the Realtime slot fix was not run.
- 2026-12-06, AC-0032. Read from the branch point `4ec980b` with `git diff 4ec980b -- test/` and `git status --short test/`. 13 existing test files changed; 4 are new (`test/crew-labor.test.ts`, `test/save-labor-rate.test.ts`, `test/e2e/production-crew.spec.ts`, `test/e2e/labor-rate.spec.ts`). The 13 removed lines and the added lines match the criterion's list and the three approved changes:
  - `test/e2e/production-page.ts`: `FORM_CONTROLS` gains `input #crew-size` and `input #crew-hours` before Save; `fields()` gains the two crew locators (a helper, not an expectation).
  - `test/e2e/list-search.spec.ts`: the batch facts gain "Crew: Not entered" and "Crew labor: Per-lb fees used, no crew entered" after Cost per finished lb.
  - `test/e2e/pricing-page.ts`: `WHAT_IF_CONTROLS` gains `LABOR_RATE_CONTROLS` (`input #labor-rate`, `button Save rate`) at its end; `groupHeadings` leaves out "Labor rate" (approved 2026-12-06).
  - `test/e2e/look-pages.spec.ts` and `test/e2e/pricing.spec.ts`: `1 + 4 + 1` becomes `1 + 4 + 2` (approved 2026-12-06).
  - `test/access.test.ts`: the fixture sets a rate of 20 and marks `set_labor_rate` exercised; `validArgs` gains `set_labor_rate`.
  - `test/db.ts`: the truncate list gains `labor_rate`. Its other changes are harness: `NON_OPERATOR_EMAIL` imported, `set_labor_rate` and three parameter types added, `crewCall`, `setLaborRateCall`, and `callAsNonOperator` added, `openOperatorSession` takes an optional user, and a failed call's outcome carries its SQLSTATE as `code`.
  - `test/save-batch.test.ts` and `test/production-rules.test.ts`: test inputs gain blank crew fields and the typed batch row gains null crew columns; the rest are new tests.
  - `test/costing.test.ts`, `test/format.test.ts`, `test/pricing-rules.test.ts`, and `test/production-data.test.ts`: new tests, and new names in two import lines.
- No other existing expectation changed.

## Close-out

- 2026-12-07. PR #70 merged as `8520bfb6f190240b3c0d786fb76db3a62b5a2073` at 2026-12-07T04:42:09Z, which is 2026-12-06 in America/Chicago.
- Each Durable Outputs row was read against `main` at `44597c5`: `docs/costing.md` (the opening list names `test/crew-labor.test.ts`; the cost build-up, the Crew labor section with its figures and both fixes with their dates, and the Rounding note's crew, hours, rate, and no-rate texts); `SYSTEM-SPEC.md` §4 and §5; the overview's `supabase/migrations/`, `src/lib/`, `src/app/`, `test/`, and `test/e2e/` rows and its Access model. Each states what the row asks for. The navigator's record query shows `spec:labor-cost-per-batch` under `intent:labor-cost-per-batch` with no delivery diagnostic.
- The open Assumptions have homes: the hosted push in the overview's "The hosted project" section, the `labor` fee code in `hosted-real-data-load`, and how the plant counts labor in the intent's Unresolved questions.
- What the reviews set aside, and the coordinating session's (meat-ops-69) choices on the owner's delegation, 2026-12-07:
  - The frontend reviewer's out-of-scope note, a long Cost per finished lb splitting inside "/lb", went to a new Draft intent, `docs/product/intents/labor-cost-per-batch-review-nits.md`.
  - The quality reviewer's unchecked hosted schema-cache reload after `20261207031959_crew_labor.sql` drops and recreates `produce_batch` became one general sentence in the overview's "Re-check after a push" bullet.
- The intent is Fulfilled with its closure record. `docs/lifecycle/labor-cost-per-batch.json` enrols the spec as `cool-30-days`, review on 2027-01-05.
- The build folder `../meat-ops-labor-cost-per-batch` stays until 2027-01-05: its ignored `.context/reviews/labor-impl/` holds the review reports this ledger cites. It goes at the day-30 review.
