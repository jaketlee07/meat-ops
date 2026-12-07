# Spec: review-nits-2026-12

- **Status:** Implementing <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Boundary items this spec takes from eight Draft intents, each named in Durable Outputs: [`lot-count-and-write-off-review-nits`](../../product/intents/lot-count-and-write-off-review-nits.md), [`labor-cost-per-batch-review-nits`](../../product/intents/labor-cost-per-batch-review-nits.md), [`sale-invoice-review-nits`](../../product/intents/sale-invoice-review-nits.md), [`polish-tables-status-review-nits`](../../product/intents/polish-tables-status-review-nits.md), [`app-hosting-review-nits`](../../product/intents/app-hosting-review-nits.md), [`ask-your-data-review-nits`](../../product/intents/ask-your-data-review-nits.md), [`local-ports-review-nits`](../../product/intents/local-ports-review-nits.md), and [`parallel-builds-review-nits`](../../product/intents/parallel-builds-review-nits.md); the intent [`customer-invoices`](../../product/intents/customer-invoices.md), which keeps a title that names the invoice; the stock-reports spec [`../stock-reports/spec.md`](../stock-reports/spec.md), whose AC-0021 this spec supersedes; the installed app's name in the app-hosting spec's Assumptions ([`../app-hosting/spec.md`](../app-hosting/spec.md)); the choices the coordinating session (meat-ops-69) made on the owner's delegation on 2026-12-07; the hard rules in [`AGENTS.md`](../../../AGENTS.md); [`SYSTEM-SPEC.md`](../../../SYSTEM-SPEC.md) §11
- **Brief:** none
- **Discovery:** none
- **Depends on:** spec:stock-reports, spec:lot-count-and-write-off
- **Contract:** none (no published interface changes; the test guard is local tooling)
- **Shape:** mixed
- **Risk triggers:** security-boundary, multi-feature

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

The owners the `Constrained by` line names state the rules this work follows. The sections below are this spec's own limits.

## Outcome

The owner gets sixteen small fixes from earlier reviews in one change: dialogs that keep a save in view after Escape, number fields that stay fast on long input, figures and cards that wrap cleanly, a menu that marks the section a sub-page belongs to, a title on every page, tests that check what they claim, and a test run that refuses a folder whose stack it cannot confirm. Every page otherwise shows the same figures, words, and controls as before.

## What Changes

- The Escape notes: `src/app/receiving/correct-dialog.tsx`, `src/app/production/reverse-control.tsx`, `test/e2e/reverse.spec.ts`, `test/e2e/correct.spec.ts`.
- Mid-save Escape tests for the sale void, the receipt void, and Production's check step, in a new `test/e2e/review-nits.spec.ts`. A dialog's component changes only if one of its tests is red on the base.
- The number rule: `src/lib/number-text.ts`, with a new `test/number-text.test.ts`.
- Layout: `src/app/production/recent-batches.tsx` (and `src/app/facts.tsx` if the "/lb" fix needs markup), `src/app/receiving/product-region.tsx`, `src/app/menu/menu-list.tsx`, and `src/app/receiving/recent-receipts.tsx` if its measurement shows a gap.
- The menu mark and titles: `src/app/page-header.tsx`, `src/app/phone-menu.tsx`, `src/app/page-error.tsx`, `src/app/not-allowed.tsx`, `src/app/layout.tsx`, `src/app/sign-in/page.tsx`, the invoice page, and `src/app/reports/page.tsx`, with `test/e2e/reports.spec.ts`'s AC-0021 tests.
- Tests: `test/e2e/look-polish-tables.spec.ts`, `test/e2e/home.spec.ts`, `test/e2e/hosting.spec.ts`, `test/ask-actions.test.ts`, `test/network.test.ts`.
- The test guard: `test/env.ts`, `test/own-stack.test.ts`, `test/global-setup.ts`, and `playwright.config.ts`.
- Docs: the `src/app/`, `test/`, and `test/e2e/` rows of `docs/architecture/overview.md`, the test-refusal sentence in `AGENTS.md`'s "Run two folders' tests at once", the stock-reports spec's `Status` line, and the invoice title line in `docs/product/intents/customer-invoices.md`.

## Durable Outputs

This spec, its plan, and its verification ledger are kept under `docs/specs/review-nits-2026-12/`. At closeout, the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current architecture: the shell and its pages | The overview's `src/app/` row says how the shell marks the menu, what each page and view is titled, and how Menu's cards show a price. | `docs/architecture/overview.md`, the `src/app/` row | `work-loop` implementer | The row says: each page's and error view's title is its heading and " - Meat Ops", and the Not allowed view's is "Not allowed - Meat Ops"; every head names the installed app "Meat Ops" (`apple-mobile-web-app-title`); a page below a menu entry (the invoice page under Sales, `/reports` under Today) marks that entry with `aria-current="true"`, drawn as the current page's link is; Menu's cards show the list price at medium weight, as the table does. | `close-work` reads the row whole against the code. |
| Current architecture: the suites | The overview's `test/` and `test/e2e/` rows list each suite file and what it covers. | `docs/architecture/overview.md`, the `test/` and `test/e2e/` rows | `work-loop` implementer | The `test/` row names `number-text.test.ts`; the `test/e2e/` row names `review-nits.spec.ts` and what it covers. | `close-work` reads both rows against the test tree. |
| Current architecture and maintainer procedure: the test guard | The overview's `test/` row describes the own-stack check, and `AGENTS.md` tells a maintainer when the tests refuse. | `docs/architecture/overview.md`, the `test/` row; `AGENTS.md`, "Run two folders' tests at once" | `work-loop` implementer | Both name the new refusals: a `supabase/.env.local`; a character in `supabase/.env` other than printable ASCII, a tab, a line feed, or a carriage return directly before a line feed; a quote on a line of it that is not a comment; a `DB_URL` that Postgres re-reads, or whose last `port` query parameter is not all digits, whatever the folder names; a folder that names no stack of its own whose run would not use stack A's ports; and a folder-root `.env` that holds the text `SUPABASE_URL` more than once, or anywhere other than one plain `SUPABASE_URL=` line with a local address on the run's API port. Both say the three `supabase/` file checks run before the Supabase CLI reads the folder, and the other checks run after it. | `close-work` reads both against `test/env.ts`. |
| Superseded criterion | Stock-reports AC-0021 pins `aria-current="page"` on `/reports`. AC-0013 replaces it. The repository keeps no ADR folder, so the pointer names this spec. | `docs/specs/stock-reports/spec.md`, its `Status` line only | `work-loop` implementer | `Shipped (superseded in part by spec:review-nits-2026-12 AC-0013: on /reports the Today link carries aria-current="true"; everything else stands)` | `close-work` reads the line. |
| Hand-off: the invoice page's title | The customer-invoices intent asks for an invoice page title that names the invoice, and says every page is titled "Meat Ops". This spec gives that page "Invoice - Meat Ops". | `docs/product/intents/customer-invoices.md`, the line on the invoice page's title | `work-loop` implementer | The line says the page's title is now "Invoice - Meat Ops", from this spec, and that a title naming the invoice stays open there. | `close-work` reads the line. |
| Intent closeout | Each item this spec delivers closes its Boundary bullet. The cut itself, which items are in, is recorded here. | `docs/product/intents/`: the eight files the `Constrained by` line names first | `close-work` | Fulfilled, with a Closure section: `lot-count-and-write-off-review-nits` (all four items), `labor-cost-per-batch-review-nits` (its one item), `app-hosting-review-nits` (its one item), `ask-your-data-review-nits` (the AC-0080 test; the status space recorded as decided to stay, with no code), and `local-ports-review-nits` (its one item). Kept Draft, with each delivered item marked done: `sale-invoice-review-nits` (the menu marking and page titles done; the Invoice link names recorded as dropped; row height open), `polish-tables-status-review-nits` (the Menu card price, three-line vendor, switch test, Try again, and repeated check done; Ask's status space recorded as decided to stay; the rest open; plus the Follow-on below as a new open bullet), and `parallel-builds-review-nits` (the three CLI forms done, with the wider forms the guard now refuses; the `AGENTS.md` other-project check open; plus the second Follow-on below as a new open bullet). | `close-work` reads each file against this row. |
| Decision record | The coordinating session's choices of 2026-12-07 on the owner's delegation: the title form, the `aria-current="true"` mark and its look, the card price weight, the guard failing closed, and Ask's status space staying. | This spec's criteria; the overview rows above as current behavior | Owner | AC-0010, AC-0012 to AC-0018, AC-0025 to AC-0029, AC-0039 to AC-0043; the overview rows | `close-work` confirms the overview states them as current behavior. |
| Execution record | The red checks, the measurements, the guard runs, gate results, and review rounds need a home outside the contract. | `docs/specs/review-nits-2026-12/notes/verification-ledger.md` | `work-loop` | Ledger entries | The ledger holds every observation the Testing Strategy routes to it. |
| Lifecycle closeout | Delivered work is recorded when it ships. | `docs/lifecycle/review-nits-2026-12.json` | `close-work` | none | `close-work` enrols the spec. |
| Reusable learning | When the build teaches something that would change a future approach. | The `project-knowledge` capture gates in `work-loop` | `work-loop` | A capture receipt, or a named no-diff outcome | Captured, or recorded as unavailable. |
| Master brief, costing truth, schema, and hosted rollout | None. No engine rule, golden number, table, view, function, or migration changes. | None | None | None | None |
| User documentation | None. Meat Ops has no user guide. | None | None | None | None |
| Release history | None. The app has no version. | None | None | None | None |

## Agent Rules

### Always do

- Keep every figure, word, control name, role, and Tab stop each page shows on the base, except where an acceptance criterion below changes one.
- Build on `fix/review-nits-2026-12`, cut from `origin/main` after PRs #74 and #78 merge, on stack A. Run the folder check and the test commands `AGENTS.md` gives for stack A. The coordinating session approved the slot fix for this build's full runs: after the folder check, end the `cainophile_*` backend and run `vacuum pg_class`, and log each use in the ledger. Neither step is a database change or the stopping of a service under the rules below.
- Name this spec in the label of each test it adds or relabels in a file that also holds other specs' tests, as `review-nits-2026-12 AC-0013`. Where such a label also carries another spec's criteria, every ID in it names its spec, as `review-nits-2026-12 AC-0013; stock-reports AC-0022, AC-0040`.
- Make each red check's temporary edit alone in the working tree, undo it before the next run, and never commit it.
- Stop any app or test server you start by its own PID.

### Ask first

- Changing an existing test's title, steps, or assertions beyond what AC-0032 allows.
- Changing a dialog's component when all of its mid-save tests (AC-0002 to AC-0004, AC-0033 to AC-0038) pass on the base. A change made because one of them is red on the base needs no ask.
- Stopping any service of a local Supabase stack.

### Never do

- Add a dependency or a migration, or change the database's schema or any data outside a test run.
- Anything `AGENTS.md` hard rule 8 forbids.
- Work on an item this spec does not take: any Boundary item of its eight intents that no criterion names, and any item of another Draft review-nits intent.

## Testing Strategy

- **TDD in Vitest (AC-0005, AC-0006, AC-0025, AC-0026, AC-0027, AC-0028, AC-0039, AC-0041, AC-0042).** Each is a pure function's answer to a given input: the number rule or the own-stack check.
- **Visual / manual QA exercised by the end-to-end (E2E) browser suite (AC-0002, AC-0003, AC-0004, AC-0007, AC-0008, AC-0009, AC-0010, AC-0011, AC-0012, AC-0013, AC-0014, AC-0015, AC-0016, AC-0017, AC-0018, AC-0020, AC-0033, AC-0034, AC-0035, AC-0036, AC-0037, AC-0038, AC-0040).** Each is a dialog, a box, a computed style, an attribute, a title, a head tag, or focus that only the built app in a real browser shows. A mid-save test holds the save's request until the test lets it go.
- **Manual QA of a test, recorded in the verification ledger (AC-0019, AC-0021, AC-0022, AC-0023, AC-0024).** A test can only be shown to catch a fault by adding that fault. The ledger records each fault the plan names, the failing assertion, and the green run after the fault is undone.
- **Manual QA of both runners, recorded in the verification ledger (AC-0029, AC-0043).** Only a real run in the build folder shows what each runner hands the check and when it calls it. The runs use scratch files and a restored root `.env` the ledger describes.
- **Goal-based checks, recorded in the verification ledger (AC-0001, AC-0030, AC-0031, AC-0032).** A read of named places, the full suite, and reads of the branch's diff against the criteria's lists.

## Acceptance Criteria

In these criteria, "the base" is `main` at this branch's branch point. "At 1280 px with 32 px text" means a 1280 px wide viewport with a 32 px root text size; other widths and sizes read the same way.

### Dialogs and Escape

- [ ] **AC-0001.** No comment or test title under `src/` or `test/` says a third Escape closes a dialog, and no test presses Escape three times in a row. The two comments in `src/app/receiving/correct-dialog.tsx`, the one in `src/app/production/reverse-control.tsx`, and the one in `test/e2e/correct.spec.ts` say a second Escape in a row can close the dialog while the save waits. The AC-0131 test in `test/e2e/reverse.spec.ts` and the two AC-0104, AC-0106, AC-0176 tests in `test/e2e/correct.spec.ts` say "second Escape" in their titles and press Escape twice; each keeps its criterion labels and assertions.
- [ ] **AC-0002.** On `/sales`, while a sale's void waits, two Escapes in a row close the "Void this sale?" dialog. Until the void answers, pressing that sale's "Void sale" button and then the dialog's "Void sale" sends no second void request.
- [ ] **AC-0033.** After AC-0002's two Escapes, when the void answers done, the sale shows as voided with no Void button, and focus is on the "Recent sales" heading.
- [ ] **AC-0034.** After AC-0002's two Escapes, when the void answers with a refusal, the refusal shows under the sale and takes focus.
- [ ] **AC-0003.** On `/receiving`, while a receipt's void waits, two Escapes in a row close the "Void this receipt?" dialog. Until the void answers, pressing that receipt's "Void lot" button and then the dialog's "Void receipt" sends no second void request.
- [ ] **AC-0035.** After AC-0003's two Escapes, when the void answers done, the receipt shows as voided with no Void button, and focus is on the "Recent receipts" heading.
- [ ] **AC-0036.** After AC-0003's two Escapes, when the void answers with a refusal, the refusal shows under the receipt and takes focus.
- [ ] **AC-0004.** On `/production`, while a batch's save waits, two Escapes in a row close the "Check this batch" dialog. Until the save answers, pressing Save, and then "Save batch" if the check step shows, sends no second save request.
- [ ] **AC-0037.** After AC-0004's two Escapes, when the save answers saved, the result shows the batch and its heading takes focus.
- [ ] **AC-0038.** After AC-0004's two Escapes, when the save answers with a refusal, the message above Save shows and takes focus.

### The number rule

- [ ] **AC-0005.** `NUMBER_TEXT` in `src/lib/number-text.ts` gives the same answer as the base's rule, `/^(\d+\.?\d*|\.\d+)$/`, for every string of 0 to 6 characters drawn from `0`, `1`, `.`, `-`, `a`, and a space.
- [ ] **AC-0006.** One call of `NUMBER_TEXT.test` on 200,000 digits followed by a letter, timed with `performance.now()` in the Vitest process, returns false in under 100 ms.

### Layout

- [ ] **AC-0007.** On `/production`, for a batch whose Cost per finished lb reads `$648,688.3247/lb`, at 390, 1024, and 1280 px, each with 16 px and with 20 px text: "/lb" sits whole on one line; the figure ends inside its cell where Recent batches is a table, and inside its card where it is cards; and the figure's text is unchanged.
- [ ] **AC-0008.** On `/receiving`, with a product chosen that has two finished products, at 1280 px with 32 px text, no word in the Stock and prices card breaks inside itself: each line ends at a space or after a hyphen. Every word in the test's product codes, descriptions, and figures has at most 12 characters, and each tile value, as written with its unit, has at most 12 characters. Nothing in the card extends past its edges.
- [ ] **AC-0009.** On `/receiving` with a product chosen, at 1280 px with 16 px text, the Stock and prices card shows "Suggested price per lb" to the right of the On hand and Average cost tiles, as on the base.
- [ ] **AC-0010.** On `/menu` at 390 px with 16 px text, where each product is a card, a card's list price has a computed font weight of 500 and a computed font size of 20 px. "No list price yet" in a card with no list price keeps its base weight, 400, and size, 20 px.
- [ ] **AC-0011.** On `/receiving`, in Recent receipts as a table at 1280 px with 16 px text, a receipt whose vendor takes three lines has its lot number directly under its date. The space between the date's box and the lot number's box is the same, within 1 px, as for a receipt whose vendor takes one line.

### Menu marks and titles

- [ ] **AC-0012.** On `/sales/<sale id>/invoice`, in each Primary navigation (the side menu's and the phone menu's), the Sales link is the only link with an `aria-current` attribute, and its value is `true`. The top bar's Alerts link has no `aria-current`.
- [ ] **AC-0013.** While `/reports` shows a report or refuses the period, in each Primary navigation the Today link is the only link with an `aria-current` attribute, and its value is `true`. The top bar's Alerts link has no `aria-current`. This replaces stock-reports AC-0021.
- [ ] **AC-0014.** The link AC-0012 or AC-0013 marks draws the same as the link to the page being shown. In the side menu at 1280 px and in the open phone menu at 390 px, its computed background color, text color, font weight, and box shadow equal those of the same link on `/sales` (for Sales) and on `/` (for Today).
- [ ] **AC-0015.** On the invoice page and on `/reports`, with the phone menu open at a width under 1024 px, widening the viewport to 1024 px or more closes the phone menu and moves focus to the side menu's marked link: Sales on the invoice page, Today on `/reports`.
- [ ] **AC-0016.** On every page the side menu links to, in each Primary navigation, the link to that page carries `aria-current="page"` and is the only link there with an `aria-current` attribute.
- [ ] **AC-0017.** Each page's document title is its heading, a space, a hyphen, a space, and "Meat Ops", and the document has exactly one `title` element. This holds on every page the side menu links to, on `/reports`, on `/sales/<sale id>/invoice` ("Invoice - Meat Ops"), on `/sign-in` ("Sign in - Meat Ops"), on the view a signed-in user who is not an operator sees in place of a page ("Not allowed - Meat Ops"), and after following a side menu link from one page to another.
- [ ] **AC-0018.** While Today shows its error view (home-screen AC-0035's state), the document title is "Today - Meat Ops" and the document has exactly one `title` element.
- [ ] **AC-0040.** The head of every page AC-0017 names holds exactly one `<meta name="apple-mobile-web-app-title">`, and its content is "Meat Ops".

### Test strength

- [ ] **AC-0019.** In `test/e2e/look-polish-tables.spec.ts`, the switch check reads the knob's top from its `top`, `margin-top`, vertical translate, and the vertical part of its transform, as it reads its left. The Menu switch tests pass on the base's knob. Recorded in the ledger, they go red when the knob's classes in `src/app/menu/menu-list.tsx` gain a vertical translate that puts the knob below the track's bottom, and they pass when the knob is centred by a 50% top and a -50% vertical translate instead of top and bottom 0 with auto margins.
- [ ] **AC-0020.** With Today's daily sales read refused, `/` shows Today's error view. Once the read is restored, pressing Try again shows Today with its "Sales and stock value" section and no Try again button.
- [ ] **AC-0021.** In `test/e2e/home.spec.ts`, the test "an open alert that is not urgent is listed with no urgent-alert line" checks the title of the alert the Open alerts list shows, where it counted the list a second time. Its other assertions stay. Recorded in the ledger, it goes red at the title check when its fixture leaves a different alert open that is not urgent, and the base's test passes under that same fixture.
- [ ] **AC-0022.** In `test/e2e/hosting.spec.ts`, the AC-0014 test also checks each replay's reply, before its session counts. The control replay's reply carries an `x-action-redirect` header. Each foreign-Origin replay's reply has status 500 and no `x-action-redirect` header. Its session-count checks stay. Recorded in the ledger, it goes red at a reply check when the built app accepts both foreign Origins.
- [ ] **AC-0023.** In `test/ask-actions.test.ts`, the AC-0080 test "a lookup whose read throws gives lookup-failed with the choice, logged as lookUpAnswer" counts the read that throws, and expects exactly one read and no other call. Recorded in the ledger, it goes red when the lookup reads twice.
- [ ] **AC-0024.** In `test/network.test.ts`, the port check refuses with a message that starts "Could not read the program serving port 54322, " for each of two program lookups whose pid line and first pair are well formed: one with a later pair labelled other than `ftxt`, and one with a later pair whose path is not absolute. Recorded in the ledger, each new case goes red when the parser checks only the first pair.

### The test guard

In these criteria, a message "holds no file text" when it is made only of fixed words written in `test/env.ts` and, where a criterion asks for them, file names, setting names, line numbers, and port numbers read as digits. Nothing else read from `supabase/.env`, `supabase/.env.local`, or the folder-root `.env` appears in it. Every port a message gives is in digits, or the word `none`.

- [ ] **AC-0025.** When the folder holds a `supabase/.env.local` file, whatever it holds, the own-stack check refuses with a message that names `supabase/.env.local`, holds no file text, and ends "Refusing to run."
- [ ] **AC-0026.** When `supabase/.env` holds any character other than printable ASCII (space to `~`), a tab, a line feed, or a carriage return directly before a line feed, the own-stack check refuses, whether or not the file names a stack of its own. The message names `supabase/.env` and the line number, holds no file text, and ends "Refusing to run."
- [ ] **AC-0027.** When a line of `supabase/.env` whose first character other than a space or tab is not `#` holds a `"`, a `'`, or a `` ` ``, the own-stack check refuses, whether or not the file names a stack of its own. The message names `supabase/.env`, the line number, and that the line holds a quote, holds no file text, and ends "Refusing to run."
- [ ] **AC-0039.** The own-stack check reads the run's Postgres port as `pg` does: the last `port` query parameter in `DB_URL` wins over the URL's own port. When `supabase/.env` is missing or names no stack of its own, the check refuses unless the run's API port and Postgres port are the `[api]` port and `[db]` port in `supabase/config.toml` (54321 and 54322). The message gives both pairs of ports, holds no file text, and ends "Refusing to run."
- [ ] **AC-0041.** Whatever `supabase/.env` holds, the own-stack check refuses a run whose `DB_URL` holds a space or a `%` not followed by two hex digits, or whose last `port` query parameter is not all digits. The message does not hold the words "names its own Supabase stack", holds no file text, and ends "Refusing to run."
- [ ] **AC-0042.** Whatever `supabase/.env` holds, the own-stack check reads the folder-root `.env` as lines split at line feeds, with a carriage return directly before a line feed removed. Where the text `SUPABASE_URL` appears in it, the check refuses unless it appears exactly once, on a line that is exactly `SUPABASE_URL=` followed by an address, bare or between two double quotes; the address is `http://`, then `127.0.0.1` or `localhost`, then `:` and digits, with an optional trailing `/`; and that port is the run's API port. So a folder with no `supabase/.env` whose root `.env` sets `SUPABASE_URL` on port 55321 is refused, and so is a root `.env` that holds `SUPABASE_URL` in any other form or place, a comment included. The message gives the port it found and the port it expected where it read both, holds no file text, and ends "Refusing to run."
- [ ] **AC-0028.** The own-stack check refuses none of these, on the stack each names: a folder with neither `supabase/.env` nor `supabase/.env.local`, on stack A; a `supabase/.env` that is an exact copy of `supabase/stack-b.env`, on stack B; and that copy with CRLF line endings, on stack B. Each passes with no folder-root `.env`, and with one in the form the `AGENTS.md` command writes: the two lines `SUPABASE_URL="http://127.0.0.1:<that stack's API port>"` and `SUPABASE_ANON_KEY="<a made-up key>"`.
- [ ] **AC-0029.** Both runners refuse what AC-0025, AC-0026, or AC-0027 refuses before they call `supabase status`. Here a word of a line is a run of ASCII letters, digits, and `-` with none of those characters directly before or after it. Recorded in the ledger, in the build folder, with each of three scratch files in turn, each holding one made-up line the Supabase CLI cannot read: a `supabase/.env.local`; a `supabase/.env` whose line holds a character AC-0026 refuses and no quote; and a `supabase/.env` whose line holds a quote. For each file, `supabase status -o env` run alone first fails or prints a word of that line, and its record holds only its exit status and whether any word of the line appears in its output. Then a Vitest run and `npx playwright test --list` each stop with that file's message, from AC-0025, AC-0026, or AC-0027, before any test runs, and neither run's output holds any word of the made-up line. Each scratch file is then deleted.
- [ ] **AC-0043.** Both runners hand the check the folder-root `.env`. Recorded in the ledger, in the build folder: the root `.env`'s checksum is taken and the file copied to a temporary folder outside the repository; a comment line, `# SUPABASE_URL review-nits check`, is added to it on a line of its own, after a line feed added first if the file does not end with one, so neither the Next.js env loader nor the Supabase CLI reads it into any value; a Vitest run and `npx playwright test --list` each stop with AC-0042's message before any test runs; the file is restored from the copy, its checksum matches the first, and the copy is deleted. The record holds the added line and the two checksums, and no other text of the file.

### Regressions

- [ ] **AC-0030.** The full suite passes. Every criterion shipped before this spec still holds, except stock-reports AC-0021, which AC-0013 replaces.
- [ ] **AC-0031.** Against the base, the branch changes none of these: `src/app/globals.css`, `src/app/page.tsx`, `src/app/home/stock-by-lot.tsx`, `src/lib/home.ts`, `src/lib/rpc.ts`, `src/lib/failures.ts`, `src/lib/database.types.ts`, `test/db.ts`, `test/access.test.ts`, `test/home-reads.test.ts`, `SYSTEM-SPEC.md`, and any file under `supabase/`.
- [ ] **AC-0032.** The branch changes an existing test's title, steps, or assertions only where AC-0001, AC-0013 (the two AC-0021 tests in `test/e2e/reports.spec.ts`, whose titles change only in their labels, to `review-nits-2026-12 AC-0013; stock-reports ` and their other IDs), AC-0019, AC-0021, AC-0022, or AC-0023 says, and in `test/own-stack.test.ts`: the base's assertions that feed a quote on a non-comment line or a bare carriage return (lines 51, 87, and 89 on the base) move into this spec's AC-0026 and AC-0027 tests and expect those refusals. Every other change to an existing test file adds a test or a helper.

## Follow-ons

- Move the Stock and prices card's two-column threshold, which this spec writes inline in `src/app/receiving/product-region.tsx` because `src/app/globals.css` is held for `lot-locations`, into a named `@custom-variant` in `globals.css` once `lot-locations` merges. Owner: the owner. Home: a new open bullet in `polish-tables-status-review-nits` at close-out.
- AC-0042 reads only the folder-root `.env`, but Next.js also reads a `SUPABASE_URL` from the root `.env.local` and, for `npm run start`, `.env.production` and `.env.production.local`, or, for `npm run dev`, `.env.development` and `.env.development.local`; any of them wins over `.env`. No worktree held one on 2026-12-07. Owner: the owner. Home: a new open bullet in `parallel-builds-review-nits` at close-out, as the coordinating session asked on 2026-12-07.

## Assumptions

- Process (defaulted): `lot-locations` may merge before this branch is cut. Default: the branch is still cut from `origin/main` after #74 and #78 merge, and AC-0031's list stands. If wrong (it merges after): nothing here changes, and whichever branch merges second re-applies its `docs/architecture/overview.md` row edits (settled by: the order in which the coordinating session merges the two branches).
