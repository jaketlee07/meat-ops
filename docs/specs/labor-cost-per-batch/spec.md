# Spec: labor-cost-per-batch

- **Status:** Approved <!-- Draft | Approved | Implementing | Shipped | Archived -->
- **Owner:** jaketlee07
- **Plan:** [`plan.md`](plan.md)
- **Constrained by:** the Outcome Guardrail, Boundary, Non-goals, and De-risk limits in the intent [`docs/product/intents/labor-cost-per-batch.md`](../../product/intents/labor-cost-per-batch.md); the hard rules in [`AGENTS.md`](../../../AGENTS.md); [`SYSTEM-SPEC.md`](../../../SYSTEM-SPEC.md) §4, §5, §6, and §11; [`docs/costing.md`](../../costing.md) (the cost build-up, the seven invariants, the `correct_receipt` and `reverse_batch` sections, and the Rounding note); the Access model in [`docs/architecture/overview.md`](../../architecture/overview.md)
- **Brief:** none
- **Discovery:** intent:labor-cost-per-batch
- **Depends on:** none
- **Contract:** none (two engine functions and one table that only this app reads; no published interface)
- **Shape:** mixed
- **Risk triggers:** security-boundary, structural-interface, persistent-representation, multi-feature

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

The coordinating session (meat-ops-69) made this spec's product choices on the owner's delegation on 2026-12-06, and signed off three technical rules: the crew labor formula and its rounding, who reads and writes the rate, and keeping today's golden numbers. The owners the `Constrained by` line names state the rules this work follows. The sections below are this spec's own limits.

## Outcome

When the business owner saves a batch with the crew that worked it, Meat Ops costs that batch's labor from the crew's hours at the one hourly labor rate set on Pricing, so two batches of one product run by different crews show different costs per finished lb. Success is naming a period's costliest batches, and each batch's crew, from Production's Recent batches alone, while every batch saved with no crew, every suggested price, and every golden number in `docs/costing.md` stay exactly as they are.

## What Changes

- The table `labor_rate`, which holds the one labor rate, and the function `set_labor_rate`: a new migration in `supabase/migrations/`.
- Four crew columns on `production_batches` (crew size, crew hours, the labor rate used, and crew labor per finished lb), and `produce_batch` taking an optional crew: a second new migration.
- The generated types: `src/lib/database.types.ts`.
- The crew rules and the rate rules: `src/lib/batch-input.ts` and `src/lib/price-input.ts`.
- The produce call, the rate read and write, and the Recent batches read: `src/lib/rpc.ts`, `src/lib/pricing.ts`, and `src/lib/production.ts`.
- The hours and rate formats: `src/lib/format.ts`.
- The labor-rate save texts: `src/lib/failures.ts`.
- Two optional crew fields, a Crew row in the check step, and Crew and Crew labor lines in the saved-batch result and in Recent batches: `src/app/production/`.
- A Labor rate section on `/pricing`: `src/app/pricing/`.
- The test reset clears the rate: `test/db.ts`. The crew golden numbers join `test/costing.test.ts`.
- The cost build-up, the data model, the Produce contract, and the overview's rows: `docs/costing.md`, `SYSTEM-SPEC.md`, and `docs/architecture/overview.md`.

## Durable Outputs

This spec, its plan, and its verification ledger are kept under `docs/specs/labor-cost-per-batch/`. At closeout, the documents below, the code, and the tests hold every lasting fact, and the folder cools through `close-work`.

| Semantic role | Applicability | Destination | Owner | Expected evidence | Closeout condition |
| --- | --- | --- | --- | --- | --- |
| Current product truth: the costing math | The costing reference owns the cost build-up, every golden number, and every display format and missing-value text. | `docs/costing.md`: its opening lists of suites, the cost build-up section, a crew labor section, and the Rounding note | `work-loop` implementer | The cost build-up gives the crew labor rule and the `labor` fee it replaces. The crew labor section gives AC-0002 to AC-0007's numbers, the rate a batch keeps, and that a receipt correction keeps crew labor. The Rounding note gives the hours and rate formats, crew labor as a cost per lb, the Crew and Crew labor texts, and the Labor rate section's no-rate text, with the suites that assert them. The opening lists name `test/crew-labor.test.ts`. | `close-work` reads each statement against the migration and the code, and each figure against a passing test. |
| Current product truth: the data model and the engine | SYSTEM-SPEC lists every table's columns and each operation's contract. | `SYSTEM-SPEC.md`: §4 (`production_batches`, `finished_goods`, `sale_items`, and a `labor_rate` entry) and §5 (Produce a batch, and Correct a receipt) | `work-loop` implementer | §4 names the four crew columns and `labor_rate`, and its finished-lot and sale-line cost wording includes crew labor. §5 gives the optional crew and how it costs a batch, and that a receipt correction keeps a batch's crew labor beside its fees. | `close-work` reads both against the migrations. |
| Current architecture: the database and access | The overview's `supabase/migrations/` row and Access model list every table, function, and role rule. | `docs/architecture/overview.md`: the `supabase/migrations/` row and the Access model | `work-loop` implementer | Both name `labor_rate`, `set_labor_rate`, and who reads and writes them. | `close-work` reads both against the migrations. |
| Current architecture: the data layer and the screens | The overview's `src/lib/` and `src/app` rows describe each read, write, and page. | `docs/architecture/overview.md`: the `src/lib/` and `src/app` rows | `work-loop` implementer | The rows name the rate read and write, the crew fields, the Crew and Crew labor lines, and the Labor rate section. | `close-work` reads both rows whole against the code. |
| Current architecture: the test suites | The overview's `test/` and `test/e2e/` rows list each suite. | `docs/architecture/overview.md`: the `test/` and `test/e2e/` rows | `work-loop` implementer | The rows list this spec's new suites. | `close-work` reads both rows whole. |
| Accepted risk | A wrong crew is fixed only by reversing the batch and saving it again. A labor rate typed wrong is fixed only by setting the right rate, then reversing each batch it costed and saving it again. Each reversal voids every sale made from that batch. The coordinating session (meat-ops-69) accepted the wrong-crew case on the owner's delegation on 2026-12-06. The wrong-rate case follows from a batch keeping its rate and is accepted with this spec's approval. | `docs/costing.md`, the crew labor section | `work-loop` implementer | The section states both fixes and their cost as current behavior, with the date each was accepted. | `close-work` confirms the section states them. |
| Decision record | The coordinating session's choices of 2026-12-06: the rate on Pricing, the crew as size and hours, the per-lb fees kept when no rate is set, the rate a batch keeps, and the fix by reversal. | This spec's criteria; `docs/costing.md` and the overview's `src/app` row as current behavior | Owner | AC-0002 to AC-0007, AC-0015, and AC-0026; the costing section and the overview row | `close-work` confirms both state them as current behavior. |
| Delivery coordination | The intent's Projection names one spec. | This spec's `Discovery` line | Lifecycle: `new-spec`, then `work-loop` | `navigate-intents` shows `spec:labor-cost-per-batch` under `intent:labor-cost-per-batch` with no delivery diagnostic. | `close-work` runs the navigator's record query for the intent. |
| User documentation | None. Meat Ops has no user guide. | None | None | None | None |
| Release history | None. The app has no version. | None | None | None | None |

## Agent Rules

### Always do

- Keep every figure, label, line, and Tab stop that Production and Pricing show today, except where a criterion below changes one.
- Stop any app or test server you start by its own PID.

### Ask first

- Changing or removing an existing assertion or golden number in `test/costing.test.ts` or `docs/costing.md`.
- Changing an expectation in an existing test beyond what AC-0032 allows.
- A new route, or any change to `v_product_pricing`, `price_what_if`, `correct_receipt`, or `reverse_batch`.

### Never do

- Seed, commit, or invent a real labor rate. Tests and demo data use made-up rates.
- Compute labor, cost, or a rate in TypeScript.
- Edit an existing migration.
- Add a dependency to `package.json`, or a top-level directory.

## Testing Strategy

- **TDD against the local stack in Vitest (AC-0001, AC-0002, AC-0003, AC-0004, AC-0005, AC-0006, AC-0007, AC-0008, AC-0009, AC-0010, AC-0011, AC-0012, AC-0013, AC-0014, AC-0033, AC-0034, AC-0037)**: each is a stored value, a cost, a refusal, a privilege, or a read the database returns, checked against worked examples, each role, and the catalog. The golden numbers (AC-0001 to AC-0007 and AC-0009) join `test/costing.test.ts`, so `npm run test:costing` runs them.
- **TDD on the pure rules in Vitest (AC-0017, AC-0027, AC-0028, AC-0035, AC-0039)**: each is a message or a state a rule or a save step returns for a typed input, with no database.
- **Manual QA exercised by the end-to-end (E2E) browser suite (AC-0015, AC-0038, AC-0016, AC-0018, AC-0019, AC-0020, AC-0021, AC-0022, AC-0023, AC-0024, AC-0025, AC-0026, AC-0029, AC-0030, AC-0036)**: each is a control, a line, a text, an order, or a layout the owner meets, read from the page's roles, text, and element boxes and from the rows the test seeded.
- **Goal-based check over the whole suite (AC-0031)**: the full suite passes.
- **Recorded in the verification ledger (AC-0032)**: a read of the branch's test diff.

## Acceptance Criteria

In these criteria:

- A **crew** is a crew size, a whole number of people, and crew hours, the hours each of them worked on the batch. A batch is saved with a crew or with none.
- The **labor rate** is the one hourly rate set in the app, in dollars and cents.
- **Crew labor per finished lb** is crew size times crew hours times the labor rate, divided by the batch's finished lbs out, rounded half away from zero to 4 decimals.
- A batch is **costed with crew labor** when it is saved with a crew while a labor rate is set. Its cost per finished lb is the raw cost total divided by the finished lbs out, plus the product's processing fees other than its `labor` fee (fee type code `labor`), rounded to 4 decimals, plus its crew labor per finished lb. Every other batch is costed as the cost build-up in `docs/costing.md` gives.
- The **reference batch**: with RAW-TOM received as one 5,000-lb lot at $1.68/lb, and product 502 as the seed gives it (shrink 23%; processing fees direct material 0.05, freezing 0.03, and overhead 0.37 per lb; no `labor` fee), a batch of 502 from 2,000 raw lbs, which makes 1,540 finished lbs. Every figure here is made up.

### The engine

- [ ] **AC-0001.** A batch saved with no crew stores a null crew size, crew hours, labor rate, and crew labor per finished lb, and costs what the cost build-up gives: the reference batch costs 2.6318 per finished lb with no labor rate set, and again with a labor rate of 20.00 set.
- [ ] **AC-0002.** With a labor rate of 20.00 set, the reference batch saved with a crew of 4 for 7.7 hours stores crew size 4, crew hours 7.70, labor rate 20.00, and crew labor per finished lb 0.4000, and the batch and its finished lot each cost 3.0318 per finished lb.
- [ ] **AC-0003.** Crew labor replaces the product's `labor` fee for that batch only: with 502 given a `labor` fee of 0.10 per lb and a labor rate of 20.00 set, the reference batch costs 3.0318 per finished lb when saved with a crew of 4 for 7.7 hours, and 2.7318 when saved with no crew.
- [ ] **AC-0004.** Crew labor per finished lb is rounded to 4 decimals and added after the rest of the cost is rounded: with RAW-TOM received at $1.80/lb in place of $1.68 and a labor rate of 18.50 set, the reference batch saved with a crew of 3 for 6.5 hours stores crew labor per finished lb 0.2343 (360.75 divided by 1,540 is 0.23425...) and costs 3.0220 per finished lb. Adding the unrounded labor before rounding would give 3.0219.
- [ ] **AC-0005.** With no labor rate set, a batch saved with a crew keeps its crew and is costed as a batch with no crew: with 502 given a `labor` fee of 0.10 per lb, the reference batch saved with a crew of 4 for 7.7 hours stores crew size 4 and crew hours 7.70, a null labor rate and crew labor per finished lb, and costs 2.7318 per finished lb.
- [ ] **AC-0006.** A batch keeps the rate it was costed with: after AC-0002's batch is saved and a 300-lb sale is recorded from it, setting the labor rate to 25.00 leaves that batch's labor rate, crew labor per finished lb, and cost per finished lb, its finished lot's cost per lb, and the sale line's cost per lb unchanged. A second batch of 2,000 raw lbs saved next with a crew of 4 for 7.7 hours stores labor rate 25.00 and crew labor per finished lb 0.5000.
- [ ] **AC-0037.** Setting the first labor rate re-costs no batch: after AC-0005's batch is saved and a 300-lb sale is recorded from it, setting the labor rate to 20.00 leaves that batch's labor rate and crew labor per finished lb null, and its cost per finished lb, its finished lot's cost per lb, and the sale line's cost per lb at 2.7318.
- [ ] **AC-0007.** A receipt correction keeps a batch's crew labor: after the reference batch is saved with a crew of 3 for 6.5 hours under a labor rate of 18.50 (crew labor per finished lb 0.2343, cost 2.8661) and a 300-lb sale is recorded from it, correcting the lot's cost from 1.68 to 1.80 restates the batch, its finished lot, and the sale line to 3.0220 per finished lb, AC-0004's cost. The batch's labor rate and crew labor per finished lb stay 18.50 and 0.2343.
- [ ] **AC-0008.** `produce_batch` refuses each crew below with a message that starts `produce_batch: invalid crew`, and every table stays as it was: a crew size with no crew hours, crew hours with no crew size, a crew size of -1, 0, 2.5, or 1,000, and crew hours of -1, 0, 1,000, 7.555, or NaN. With a labor rate of 20.00 set, the reference batch saved with a crew of 999 for 999.99 hours is accepted.
- [ ] **AC-0009.** Crew labor changes no suggested price: with 502 given a `labor` fee of 0.10 per lb, after the reference batch is saved with a crew of 4 for 7.7 hours under a labor rate of 20.00, `v_product_pricing`'s row for 502 and `price_what_if`'s rows for RAW-TOM at 2.00 equal, column for column, the rows read after the same fee, receipt, and batch with no crew and no rate set.

### The labor rate

- [ ] **AC-0010.** `set_labor_rate` stores the one labor rate: from no rate, setting 20.00 and then 18.50 leaves `labor_rate` holding exactly one row, whose rate is 18.50, and each call returns the row it stored.
- [ ] **AC-0011.** `set_labor_rate` refuses each rate below with a message that starts `set_labor_rate: invalid rate`, and every table stays as it was: null, NaN, Infinity, -1, 0, 1,000, and 18.505. Rates of 0.01 and 999.99 are accepted.
- [ ] **AC-0012.** `anon`'s read of `labor_rate` is refused, a signed-in non-operator reads no row, and an operator and `service_role` each read the one row once a rate is set.
- [ ] **AC-0013.** In the catalog, neither `anon` nor `public` holds any privilege on `labor_rate`, `authenticated` and `service_role` each hold SELECT and no other privilege on it, `anon`, `public`, and `service_role` hold no EXECUTE on `set_labor_rate`, and `authenticated` holds it.
- [ ] **AC-0014.** A signed-in non-operator's call of `set_labor_rate`, with 20.00 and with each rate AC-0011 refuses, fails with SQLSTATE `42501`, `anon`'s and `service_role`'s calls are refused, and every table stays as it was after each.
- [ ] **AC-0033.** In the catalog, `set_labor_rate(numeric)` and `produce_batch` at its eight-argument signature each run as `SECURITY DEFINER` with `search_path` set to empty.
- [ ] **AC-0034.** A signed-in non-operator's call of `produce_batch` on the reference batch, with a crew of 4 for 7.7 hours and with each crew AC-0008 refuses, fails with SQLSTATE `42501`, and every table stays as it was after each.

### The Production form

- [ ] **AC-0015.** With an active product chosen, Tab on `/production` reaches the stops it reaches today, in the same order, with `#crew-size` and then `#crew-hours` right after `#notes` and before the Save button.
- [ ] **AC-0038.** The field `#crew-size` is labelled "Crew size (optional)", and `#crew-hours` is labelled "Crew hours (optional)".
- [ ] **AC-0016.** At 390 px and 1280 px wide, each crew field's box is at least 44 px tall.
- [ ] **AC-0017.** Production refuses each crew input below with its message under the named field, and saves no batch. With both crew fields blank, the batch saves with no crew, and with "999" and "999.99" it saves with that crew.

  | Crew size | Crew hours | Field | Message |
  | --- | --- | --- | --- |
  | "4" | blank | Crew hours | "Enter the crew hours, or clear the crew size." |
  | blank | "7.5" | Crew size | "Enter the crew size, or clear the crew hours." |
  | "2.5", "four", or "-4" | "7.5" | Crew size | "Enter the crew size as a whole number, like 4." |
  | "0" | "7.5" | Crew size | "Crew size must be above 0." |
  | "1000" | "7.5" | Crew size | "Crew size must be below 1,000." |
  | "4" | "seven" or "-1" | Crew hours | "Enter the crew hours, like 7.5." |
  | "4" | "7.555" | Crew hours | "Use at most 2 decimal places for hours." |
  | "4" | "0" | Crew hours | "Crew hours must be above 0." |
  | "4" | "1000" | Crew hours | "Crew hours must be below 1,000." |

- [ ] **AC-0018.** The check step lists a "Crew" row after "Finished lbs", reading as AC-0020 gives for the crew typed.

### The crew on a saved batch

- [ ] **AC-0019.** The "Batch saved" panel keeps its lines in today's order, with Crew and then Crew labor right after Raw cost and before Cost per finished lb.
- [ ] **AC-0020.** The Crew text reads "4 people for 7.7 hours" for a crew of 4 for 7.7 hours, "1 person for 1 hour" for a crew of 1 for 1 hour, and "Not entered" for no crew, in the check step's Crew row, the panel's Crew line, and each batch's Crew in Recent batches.
- [ ] **AC-0021.** The Crew labor text reads "$0.4000/lb at $20.00/hr" for AC-0002's batch, "Per-lb fees used, no labor rate when saved" for AC-0005's batch, before and after a rate is set, and "Per-lb fees used, no crew entered" for a batch with no crew, in the panel's Crew labor line and in each batch's Crew labor in Recent batches.
- [ ] **AC-0022.** In Recent batches, each batch shows Crew and then Crew labor below its figures, on a line of its own that spans the batch where the list reads as a table, and the table's header and five figure columns stay as they are.
- [ ] **AC-0023.** With the long crew set (a crew of 999 for 999.99 hours on the reference batch under a labor rate of 999.99, whose crew labor reads "$648,688.3247/lb at $999.99/hr"), at 390 px, 1024 px, and 1280 px, at the default text size and with the browser's text size at 20 px, `/production` does not scroll sideways, and no Crew or Crew labor text in the panel or in Recent batches is wider than the element that holds it.
- [ ] **AC-0024.** The browser suite's page-state check (`checkPageState`) reports no violation on `/production` with the check step open showing a crew, with the panel showing each of AC-0021's three Crew labor texts, and with Recent batches listing those three batches.

### The Labor rate section

- [ ] **AC-0025.** With no labor rate set, `/pricing` with no product chosen shows a "Labor rate" section after "What if raw cost changes?", reading "No labor rate set. Batches saved with a crew use each product's per-lb fees until one is set.", with a "Labor rate per hour" field and a "Save rate" button.
- [ ] **AC-0026.** Saving "20" as the labor rate shows "Labor rate saved.", and the section then reads "$20.00/hr. Batches saved with a crew are costed at this rate.", as it does after a reload.
- [ ] **AC-0027.** The Labor rate section refuses each input below with its message under the field, and saves nothing: blank and "abc" give "Enter the labor rate per hour, like 18.50.", "18.505" gives "Use at most 2 decimal places for a rate.", "0" gives "Labor rate must be above 0.", and "1000" gives "Labor rate must be below 1,000.". "0.01" and "999.99" save.
- [ ] **AC-0028.** When the database refuses a rate the section passed, the section shows "The labor rate wasn't saved." followed by the reason, and the rate it shows stays as it was.
- [ ] **AC-0039.** When the save's call to `set_labor_rate` gets no answer, the section shows "The labor rate may not have been saved. Reload this page to see the rate.".
- [ ] **AC-0035.** The labor-rate save step, the server side of the section's save, settles who is calling before it checks the rate it is given: given "abc", for each caller below it returns the message given and not AC-0027's, and calls `set_labor_rate` not at all: an ended session gets "You're signed out. Sign in again to save the labor rate.", a signed-in non-operator gets "The labor rate wasn't saved. This account isn't allowed to use Meat Ops.", and a caller check with no usable answer gets "The labor rate wasn't saved. Try again in a moment.".
- [ ] **AC-0029.** Tab on `/pricing` with no product chosen reaches the stops it reaches with no Labor rate section, in the same order, then the "Labor rate per hour" field, then "Save rate".
- [ ] **AC-0030.** At 390 px, 1024 px, and 1280 px, at the default text size and with the browser's text size at 20 px, `/pricing` with no product chosen does not scroll sideways, with no rate set and with a rate set.
- [ ] **AC-0036.** `checkPageState` reports no violation on `/pricing` with no product chosen, with no rate set, with a rate set, and with AC-0027's first refusal showing.

### Regressions

- [ ] **AC-0031.** The full suite passes, run as `AGENTS.md` gives for the folder's stack.
- [ ] **AC-0032.** Read from the branch point with `main`, tracked and untracked, the only changed expectations in existing test files are these. The values, names, and orders the changed lines assert are otherwise unchanged. A test added to an existing file, and a test input or typed fixture row that gains blank or null crew fields or columns, are not changed expectations. A change the owner approves under Ask first, recorded in the verification ledger with its date, joins this list.
  - `FORM_CONTROLS` in `test/e2e/production-page.ts` gains `#crew-size` and `#crew-hours` before Save, and the Tab lists built from it follow (AC-0015).
  - Each existing list of the check step's rows, the panel's lines, or a batch's facts in Recent batches gains Crew, or Crew and Crew labor, in AC-0018's, AC-0019's, or AC-0022's place.
  - The `/pricing` Tab list in `test/e2e/pricing-page.ts` gains the field and the button at its end (AC-0029).
  - `validArgs` and the fixture in `test/access.test.ts` gain `set_labor_rate` and a set rate, so its existing checks cover the new table and function.
  - The truncate list in `test/db.ts` gains `labor_rate`.

## Follow-ons

- jaketlee07: [`docs/product/intents/hosted-real-data-load.md`](../../product/intents/hosted-real-data-load.md): when real fee types are loaded, the real labor fee must use the fee type code `labor`, or crew labor counts beside it twice.

## Assumptions

- Defaulted: Product: the copy, the field labels, messages, Crew and Crew labor texts, and the Labor rate section's texts in AC-0015 to AC-0030, AC-0035, AC-0038, and AC-0039. Default: as written there; if wrong: the strings and those criteria change (settled by: the coordinating session, or the owner).
- Defaulted: Product: the crew fields sit after Notes, so the form's Tab order today stays the start of its new order. Default: AC-0015's order; if wrong: AC-0015 and `FORM_CONTROLS` change (settled by: the coordinating session, or the owner).
- Defaulted: Product: the limits. Default: crew size a whole number from 1 to 999, crew hours above 0 and below 1,000 with at most 2 decimals, and a labor rate above 0 and below 1,000 with at most 2 decimals; if wrong: AC-0008, AC-0011, AC-0017, and AC-0027 change (settled by: the coordinating session, or the owner).
- Defaulted: Technical: the hosted project. Default: the build changes only the local stacks, and both migrations reach the hosted project later with the owner's approval, in the order the overview's "The hosted project" section gives; if wrong: a hosted push task joins the plan (settled by: the owner).
- Technical: will the real labor fee carry the fee type code `labor` when real master data is loaded into the hosted project? Crew labor replaces only the fee with that code, so a labor fee under another code would be counted beside crew labor, twice (settled by: the owner, when the real fee types are loaded; the follow-on above carries the check).
- Product: how the plant counts labor today, and its real hourly rate, are unknown (the intent's Unresolved questions). Crew-hours times one rate is the default; if the plant counts labor another way, AC-0002 to AC-0007's formula changes (settled by: the business owner).
- Technical: experience-design pack not installed: design intent for these surfaces is ungrounded. The look of the existing Production and Pricing pages stands in.
