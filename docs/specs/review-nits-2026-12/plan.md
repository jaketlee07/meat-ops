# Plan: review-nits-2026-12

- **Spec:** [`spec.md`](spec.md)
- **Status:** Executing <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the `src/app/`, `test/`, and `test/e2e/` rows of `docs/architecture/overview.md`, and "Run two folders' tests at once" in `AGENTS.md`. Base: `origin/main` once PRs #74 (`stock-reports`) and #78 (the `lot-count-and-write-off` close-out) have merged; this plan was written against #74's head `af2e087` with #78's files laid on top. Analogous production work: the held-save tests in `test/e2e/correct.spec.ts` (`page.route` on the page's own POST), the shared page helpers in `test/e2e/receiving-page.ts`, `sales-page.ts`, `production-page.ts`, and `home-page.ts` (`revokeDailySalesRead`, `WIDTHS`, `TEXT_SIZES`), the look helpers in `test/e2e/look-checks.ts` (`withTextSize`), the pure own-stack tests in `test/own-stack.test.ts`, a spec-labelled test in another spec's file (`test/e2e/pricing.spec.ts`, "menu-pricing-review AC-0001"), and the red-check records in `docs/specs/menu-pricing-review/notes/verification-ledger.md`.

## Approach

Most tasks touch their own files. The shared ones: T5 and T6 both change `page-header.tsx`, so T6 follows T5; T2, T4, T5, T6, and T7 each add tests to `test/e2e/review-nits.spec.ts`; and T7's AC-0019 fault edits `src/app/menu/menu-list.tsx`, which T4 changes, and is undone before the next run. T9 and T10 come last. Every new browser test goes in one new file, `test/e2e/review-nits.spec.ts`, which imports the shared page helpers, so existing files change only where AC-0032 allows. A fix follows a red test. Where the base already behaves (the mid-save dialogs, perhaps the three-line vendor), the test is written, passes on the base, and no code changes.

## Constraints

- The spec's Agent Rules bind every task.
- `NUMBER_TEXT`'s two SQL copies stay as they are; AC-0005 keeps the TypeScript rule's answers the same, so `test/invoice-data.test.ts`'s agreement tests keep holding.
- Every test name carries only the criteria its own assertions check.

## Construction tests

Per-task tests are under each task. One check spans every task: after T1 to T8, the full suite on stack A (AC-0030), in T10.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| `docs/architecture/overview.md`, the `src/app/` row | T9 | The row's text, read against the T5 and T6 code and the Menu card classes | `close-work` reads the row whole against the code |
| `docs/architecture/overview.md`, the `test/` and `test/e2e/` rows; `AGENTS.md`, "Run two folders' tests at once" | T9 | The rows and the sentence, read against `test/env.ts` and the test tree | `close-work` reads them against `test/env.ts` and the test tree |
| `docs/specs/stock-reports/spec.md`, its `Status` line | T9 | The line as the spec's Durable Outputs gives it | `close-work` reads the line |
| `docs/product/intents/customer-invoices.md`, the invoice title line | T9 | The line as the spec's Durable Outputs gives it | `close-work` reads the line |
| `notes/verification-ledger.md` | every task that records a red check, a measurement, or a run | Ledger entries | `close-work` finds every routed observation |
| Intent closeout, lifecycle record, reusable learning | after merge | none in the build | `close-work` and the `work-loop` capture gates |

## Design (LLD)

### Design decisions

- **Titles from the shell.** `PageShell` renders one `<title>` from the `title` prop every page already passes; `PageError` renders one from its `heading`; `NotAllowed` renders "Not allowed - Meat Ops"; `/sign-in` renders "Sign in - Meat Ops". React 19 hoists a `<title>` into the document head. `src/app/layout.tsx`'s `metadata` drops `title`, so Next.js renders none of its own, keeps `icons`, and adds the `apple-mobile-web-app-title` meta with "Meat Ops" (AC-0040), so an iPhone install keeps the name the app-hosting spec gives it. `src/app/page.tsx` stays untouched, and any later page that uses the shell gets a title. Means: `implementation-discovered`. Kill condition: if AC-0017's test finds two `title` elements or none on any page, the build stops and asks the coordinating session for a spec amendment. A per-route `metadata` title cannot give the not-allowed view its own title on `/` without changing `src/app/page.tsx`, which AC-0031 holds, so no fallback meets AC-0017 and AC-0031 together.
- **The parent mark.** `PageShell` takes one optional prop that says its `current` entry is the section, not the page (name `implementation-discovered`); the invoice page and `/reports` pass it. `PrimaryNav` then sets `aria-current="true"` on that link, and `"page"` as before otherwise. The link's classes style any `aria-current` value as they now style `page`. `phone-menu.tsx`'s widening handler focuses the side menu's `a[aria-current]`.
- **The number rule.** `/^(\d+(\.\d*)?|\.\d+)$/`. It accepts what the base accepts: digits, then an optional point and digits, or a point and digits. A failing match tries each start once. The file's note says the SQL copies must give the same answers, not that all three change together. Timings and the agreement count are in the ledger's spec-stage entries.
- **"/lb".** In the figure's text, the only line-break chance the text itself offers is after the "/", so a narrow cell splits "/lb". The fix keeps "/lb" one unbreakable piece and lets the line break before it, so a figure too wide for its cell runs onto a second line instead of past the cell. A route that keeps `Facts`' value a string comes first (the fifth cell's classes or column sizing in `recent-batches.tsx`). If markup is needed, `Facts` (`src/app/facts.tsx`) widens its value type to accept a node, every existing string call unchanged, and the figure renders "/lb" as an inline-block piece. Means: `implementation-discovered`, measured at the six sizes AC-0007 names.
- **Stock and prices.** The card's two columns switch on its own width (a Tailwind container query on a wrapper inside `product-region.tsx`) instead of the 1280 px `wide` variant. Every other container switch in the app is a named `@custom-variant` in `src/app/globals.css`; this one is written inline only because `globals.css` is held for `lot-locations` (AC-0031), and its derivation sits in a comment beside the class. The spec's Follow-on moves it into `globals.css` later. The threshold is the narrowest width that still gives two columns at 1280 px with 16 px text (AC-0009), measured in the browser and recorded in the ledger.
- **Menu card price.** `font-bold menu-table:font-medium` becomes `font-medium`; the size classes stay.
- **Three-line vendor.** Measure first: AC-0011's test runs on the base. If it passes, nothing else changes. If not, the vendor cell's grid placement in `recent-receipts.tsx` changes (for example, a third row it can span) so its height no longer stretches the date's row. The `receipt-table` threshold in `globals.css` stays.
- **The guard.** Two checks, in this order:
  - `ownStackFileRefusal(text, envLocal)` reads only files: `supabase/.env.local` exists (AC-0025), then any character outside the allowed set (AC-0026), then a quote on a non-comment line (AC-0027). Both callers call it before `resolveStackEnv()`, so the Supabase CLI, whose parse errors print file text, never reads a `supabase/` file these checks refuse (AC-0029). Both pass `envLocal` from a new read beside `readOwnStackFile`.
  - `ownStackRefusal(text, env, fromEnvironment = false, rootEnv = null)` keeps its first three inputs, so every existing call stays valid. It runs `ownStackFileRefusal(text, false)` first, so a direct caller still gets the in-file checks. Then the `DB_URL` check, for every folder (AC-0041): a space or a `%` not followed by two hex digits refuses, with a message that keeps the form the base test at line 95 matches but no longer holds "names its own Supabase stack", for example "Whatever this folder's supabase/.env names, this run's DB_URL has a space or a stray % that Postgres reads differently, so the run cannot confirm which stack it reaches. Refusing to run." The same check refuses a last `port` query parameter that is not all digits, with its own message, for example "Whatever this folder's supabase/.env names, this run's DB_URL has a port value that is not a plain number, which Postgres reads differently, so the run cannot confirm which stack it reaches. Refusing to run." Then the ports: the run's Postgres port is that parameter, else the URL's port, so every port a message prints is digits or `none`. A file that names its own stack keeps the existing check against its own settings; a missing file, or one that names none, is checked against stack A's ports (AC-0039). Those ports are constants in `test/env.ts`, and a Vitest test reads `supabase/config.toml`'s `[api]` and `[db]` ports and expects the same numbers. Last, `rootEnv`, the folder-root `.env`'s text, which both callers pass from a third read (AC-0042, AC-0043): where the text `SUPABASE_URL` appears, it must appear once, on a line (split at `\n`, a `\r` before it removed) matching `^SUPABASE_URL=("?)http://(127\.0\.0\.1|localhost):([0-9]+)/?\1$`, and that port must be the run's API port. The Next.js env loader can set the name only where its text appears, so allowing that text once, in one exact form, fails closed whatever whitespace, line breaks, or `export` forms the loader accepts. This check runs after `supabase status`, which reads the root `.env` too; the CLI's errors on that file print what any `supabase` command in the folder prints. The browser suite hands the app its own `SUPABASE_URL` (`playwright.config.ts`), so this check guards the folder's day-to-day app, which reads `.env`, against pointing at another stack, as a folder moved from stack B to stack A by deleting only its `supabase/.env` would.
  - Messages say which file, which line, and what kind of character, never a value or the line itself; for example: "This folder's supabase/.env has a quote on line 3, which the Supabase CLI may read differently, so the run cannot confirm which stack it reaches. Refusing to run."
- **The switch check.** A computed `translate` may keep a percentage; the helper resolves a percentage against the knob's own height (vertical) or width (horizontal), as CSS does, before adding it.

### Interfaces & contracts

- `ownStackRefusal` keeps its name and its first three inputs; `ownStackFileRefusal` is new beside it in `test/env.ts`; every message keeps the form "... Refusing to run."
- `PageShell` gains one optional prop; every existing call compiles unchanged.
- `Facts` changes only if the "/lb" route needs a node; then its value type widens and every existing call compiles unchanged.

### Component / module decomposition

No new module under `src/`. New test files: `test/number-text.test.ts` and `test/e2e/review-nits.spec.ts`.

### Failure, edge cases & resilience

- Mid-save tests hold the save's request with `page.route` and release it with `route.continue()`. The refusal path makes the operation refuse for a real reason while the request is held (for a void, the row is voided first through `pg`, which the operation refuses as already void; for a batch, its raw input is made inactive), so no reply is forged. Exact means: `implementation-discovered`.
- With a save waiting, Chromium keeps a dialog open after the first Escape and closes it on a second Escape in a row, as the `lot-count-and-write-off` ledger's Escape probes found on 2026-12-07 for the Correct and Reverse dialogs. The three dialogs here use the same `cancel` handling.
- `checkPageState` resizes to 320 px but keeps the root text size, so the page-state checks run only at 16 px text in this spec's layout tests.
- AC-0029's three scratch lines are `NOT-A-NAME=review-nits-scratch` (`supabase/.env.local`), `NOT-A-NAME=review-nits-scratch` followed by `é` (U+00E9) (`supabase/.env`, AC-0026), and `NOT-A-NAME="review-nits-scratch"` (`supabase/.env`, AC-0027). The CLI's env reader should reject each for the `-` in its name; its error quotes text with escapes, so the runs search their output for the words AC-0029 defines, `NOT-A-NAME` and `review-nits-scratch`, not the whole line. If the control run of `supabase status -o env` neither fails nor prints one of those words, the build picks another made-up line that the CLI rejects and records both. The control's output never reaches the session's output, the transcript, or the ledger, because a run that succeeds prints the stack's keys, the service-role key among them. Run each control as `tmp=<a new file under the session's scratchpad folder, outside the repository>; supabase status -o env >"$tmp" 2>&1; echo "exit $?"; grep -q -e NOT-A-NAME -e review-nits-scratch -- "$tmp" && echo hit || echo miss; rm -f "$tmp"`, with the words changed to match if the build picks another line; only the exit line and `hit` or `miss` are recorded.
- AC-0043's added comment line makes the text `SUPABASE_URL` appear twice, so AC-0042 refuses it whatever the run's ports are, while neither the app nor the CLI reads it into any value; a missed restore therefore points nothing at another stack. What the replays found when the step meets a broken last line is in the ledger's spec review rounds 5 and 6; every change they found fails closed. The copy goes to a new folder under the system's temporary folder, outside the repository, and is deleted once the checksums match.

## Tasks

### T1: The Escape notes and tests say a second Escape

**Depends on:** none
**Touches:** `src/app/receiving/correct-dialog.tsx`, `src/app/production/reverse-control.tsx`, `test/e2e/reverse.spec.ts`, `test/e2e/correct.spec.ts`, `notes/verification-ledger.md`

**Tests:** the three changed tests pass with two presses (AC-0001).

**Approach:** reword the four comments and three titles; each loop presses twice; the comment in `correct.spec.ts` says Chromium lets the first Escape be cancelled, so the second closes the dialog.

**Done when:** the three tests pass; `git grep -n -i third -- src/app/receiving/correct-dialog.tsx src/app/production/reverse-control.tsx test/e2e/reverse.spec.ts test/e2e/correct.spec.ts` finds nothing; and the ledger records a read of each of the six places `lot-count-and-write-off-review-nits` lists.

### T2: The mid-save dialogs are tested, and fixed only if red

**Depends on:** none
**Touches:** `test/e2e/review-nits.spec.ts`, `notes/verification-ledger.md`; `src/app/sales/void-dialog.tsx`, `src/app/receiving/void-dialog.tsx`, `src/app/production/check-step.tsx`, or `src/app/production/production-form.tsx` only for a dialog whose test is red on the base

**Tests:** AC-0002, AC-0033, AC-0034 (sale void); AC-0003, AC-0035, AC-0036 (receipt void); AC-0004, AC-0037, AC-0038 (check step). Requests to the page's own POST are counted while held.

**Done when:** all nine tests pass; the ledger says which were red on the base and what changed for each.

### T3: The number rule is linear

**Depends on:** none
**Touches:** `src/lib/number-text.ts`, `test/number-text.test.ts`, `notes/verification-ledger.md`

**Tests:** AC-0005 (every string over the six characters, against the base rule written in the test), AC-0006 (red on the base rule first).

**Done when:** `test/number-text.test.ts` and `test/invoice-data.test.ts` pass, `npm run typecheck` passes, and `npm test` passes (hard rule 6).

### T4: Layout: "/lb", Stock and prices, the Menu card price, and the three-line vendor

**Depends on:** none
**Touches:** `src/app/production/recent-batches.tsx`, `src/app/facts.tsx` (only if the "/lb" route needs a node), `src/app/receiving/product-region.tsx`, `src/app/menu/menu-list.tsx`, `src/app/receiving/recent-receipts.tsx` (only if AC-0011 is red), `test/e2e/review-nits.spec.ts`, `notes/verification-ledger.md`

**Tests:** AC-0007 over `WIDTHS` and `TEXT_SIZES`, AC-0008, and AC-0010 red on the base first; AC-0009 green on the base and after; AC-0011 run on the base first, with its measurement recorded. AC-0007 and AC-0008 also run the page-state checks at 16 px text.

**Done when:** the five tests pass, and so do the suites that cover these pages: `look-floor-pages.spec.ts`, `look-polish-tables.spec.ts`, `menu.spec.ts`, `production.spec.ts`, and `receiving.spec.ts`.

### T5: The parent mark

**Depends on:** none
**Touches:** `src/app/page-header.tsx`, `src/app/phone-menu.tsx`, `src/app/sales/[saleId]/invoice/page.tsx`, `src/app/reports/page.tsx`, `test/e2e/reports.spec.ts`, `test/e2e/review-nits.spec.ts`

**Tests:** AC-0012 and AC-0013 red on the base first, with `reports.spec.ts`'s two AC-0021 tests relabelled `review-nits-2026-12 AC-0013; stock-reports AC-0022, AC-0040, AC-0041, AC-0024` and `review-nits-2026-12 AC-0013; stock-reports AC-0018, AC-0030, AC-0043, AC-0022, AC-0040`, each title's words after the label unchanged, and expecting `true`. AC-0014, AC-0015, and AC-0016 pass on the base; once the pages pass the new prop, AC-0014 and AC-0015 go red until the link classes and the widening selector follow.

**Done when:** those tests pass, and so do `reports.spec.ts`, `shell.spec.ts`, and the suites that pin `aria-current="page"`: `alerts.spec.ts`, `ask.spec.ts`, `home.spec.ts`, `invoices.spec.ts`, `menu.spec.ts`, `pricing.spec.ts`, `production.spec.ts`, and `sales.spec.ts`.

### T6: Page titles and the installed name

**Depends on:** T5 (both change `page-header.tsx`)
**Touches:** `src/app/page-header.tsx`, `src/app/page-error.tsx`, `src/app/not-allowed.tsx`, `src/app/layout.tsx`, `src/app/sign-in/page.tsx`, `test/e2e/review-nits.spec.ts`

**Tests:** AC-0017 over every side menu link plus `/reports`, the invoice page, `/sign-in`, the not-allowed view, and one side-menu navigation; AC-0018 with `revokeDailySalesRead`; AC-0040 on the same pages as AC-0017. All red on the base first.

**Done when:** those tests pass, and so do `auth.spec.ts`, `shell.spec.ts`, `hosting.spec.ts`, and every suite with a non-operator `checkPageState` call on the not-allowed view, among them `alerts.spec.ts`, `ask.spec.ts`, `invoices.spec.ts`, `menu.spec.ts`, `pricing.spec.ts`, `production.spec.ts`, and `trace.spec.ts`.

### T7: Test strength

**Depends on:** none
**Touches:** `test/e2e/look-polish-tables.spec.ts`, `test/e2e/home.spec.ts`, `test/e2e/hosting.spec.ts`, `test/ask-actions.test.ts`, `test/network.test.ts`, `test/e2e/review-nits.spec.ts`, `notes/verification-ledger.md`; temporary faults, never committed, in `src/app/menu/menu-list.tsx`, `test/e2e/home.spec.ts`, `next.config.ts`, `src/app/ask/ask-question.ts`, and `test/network.ts`

**Tests and faults:**
- AC-0019: `switchParts` reads the knob's top as the design says; red with a vertical translate that puts the knob below the track's bottom; green with the knob centred by a 50% top and a -50% vertical translate.
- AC-0020: in `review-nits.spec.ts`, with `revokeDailySalesRead` and `restoreDailySalesRead`.
- AC-0021: the fixture leaves a low-stock alert open in place of the yield alert (exact means `implementation-discovered`); the changed test goes red at its title check, and the base's test passes under the same fixture.
- AC-0022: the reply checks come before the session counts; red at a reply check with `serverActions.allowedOrigins` set to the two foreign hosts in `next.config.ts` and the app rebuilt; then the edit is undone and the app rebuilt.
- AC-0023: red when `decideLookup` in `src/app/ask/ask-question.ts` reads the answer twice.
- AC-0024: new tests labelled `review-nits-2026-12 AC-0024`; red when `executableOf` in `test/network.ts` checks only the first pair.

**Done when:** each changed or added test passes, and each red check is in the ledger with its fault undone.

### T8: The test guard fails closed

**Depends on:** none
**Touches:** `test/env.ts`, `test/own-stack.test.ts`, `test/global-setup.ts`, `playwright.config.ts`, `notes/verification-ledger.md`; temporary, never committed: scratch `supabase/.env.local` and `supabase/.env` files, and a comment line in the folder-root `.env`, restored from a copy

**Tests:** new tests labelled `review-nits-2026-12 AC-00NN`. AC-0025, AC-0026, AC-0027, AC-0039, AC-0041, and AC-0042 red first, each with a case on a file that names no stack of its own, including the probed forms word for word: `SUPABASE_PROJECT_ID`, a carriage return, `=meat-ops-b`; the same with a NEL character (U+0085) in place of the carriage return; a quoted value that closes on a `#` line followed by `SUPABASE_PROJECT_ID=meat-ops-b`; a `.env.local` with no `supabase/.env`; a folder with no own stack whose run reports ports 55321 and 55322; no `supabase/.env` with a root `.env` whose `SUPABASE_URL` is `"http://127.0.0.1:55321"`, on stack A; a root `.env` with `SUPABASE_URL` on 54321 followed by `export SUPABASE_URL=http://127.0.0.1:55321`; the same followed instead by `SUPABASE_URL:` at a line's end and the 55321 address on the next line; a root `.env` that starts with a byte-order mark before a 55321 line; one whose only `SUPABASE_URL` line starts with a no-break space; one with a comment that names `SUPABASE_URL`; a root `.env` whose value holds `${X}`; and no `supabase/.env` with each of the `DB_URL` forms `postgresql://postgres:postgres@127.0.0.1:54322/postgres?port=55322` and `postgresql://postgres:postgres@127.0.0.1:55322/postgres?x=%zz&p%6Frt=54322`, on stack A's API URL; and a `DB_URL` whose last `port` value is `55322abc`, refused with the plain-number message, which does not hold `abc`. One case per refusal checks that a value shaped like a key in the file is absent from the message. The test that `test/env.ts`'s stack A ports match `supabase/config.toml`. AC-0028 green on the base and after. The three base assertions AC-0032 names move into these tests.

**Done when:** `test/own-stack.test.ts` passes, `npm run typecheck` passes, AC-0029's controls and runs for the three scratch files and AC-0043's runs are in the ledger, `ls supabase/.env.local supabase/.env` then reports no such files, the root `.env`'s checksum matches the one taken before AC-0043, and AC-0043's copy is gone.

### T9: The durable docs describe what shipped

**Depends on:** T2-T8
**Touches:** `docs/architecture/overview.md` (the `src/app/`, `test/`, and `test/e2e/` rows), `AGENTS.md`, `docs/specs/stock-reports/spec.md` (its `Status` line), `docs/product/intents/customer-invoices.md` (the invoice title line)

**Done when:** each row and sentence matches the code and the test tree, and the stock-reports and customer-invoices lines read as the spec's Durable Outputs gives them.

### T10: The full suite and the diff reads are recorded

**Depends on:** T1-T9
**Touches:** `notes/verification-ledger.md`

**Done when:** `npm test` passes on stack A (AC-0030); `git diff --name-only <base>...HEAD` holds no file AC-0031 lists; a read of each changed existing test against AC-0032's list finds no other title, step, or assertion change; all recorded in the ledger.

## Rollout

- **Delivery:** one app build. Nothing in the database changes.
- **Infrastructure:** none.
- **External-system integration:** none.
- **Deployment sequencing:** none. The hosted app takes the build at its next deploy.

## Risks

- The overview's rows are single lines, so this branch's row edits and `lot-locations`' T6 conflict as text. Whichever merges second re-applies its edits.
- `lot-location-at-entry` later changes `check-step.tsx` and the Receiving, Production, and invoice pages, and rebases after this branch.
- AC-0039 refuses a stack A folder whose run would use other ports, from a shell `SUPABASE_*` setting or any env file the Supabase CLI reads. On 2026-12-07 no meat-ops worktree set one (the ledger's spec-stage entries), so no current folder starts refusing.

## Changelog

<!-- Approvals only. -->

- 2026-12-07: spec approved by the coordinating session (meat-ops-69) on the owner's delegation
- 2026-12-07: plan approved by the coordinating session (meat-ops-69) on the owner's delegation
