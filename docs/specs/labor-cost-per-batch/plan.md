# Plan: labor-cost-per-batch

- **Spec:** [`spec.md`](spec.md)
- **Status:** Done <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the Access model and the Areas table in `docs/architecture/overview.md`, and the cost build-up in `docs/costing.md`. Analogous production work: `set_target_margin` in `supabase/migrations/20261009070619_menu_pricing.sql` (a caller-checked setter with revoke and grant), the alert tables in `supabase/migrations/20261016204845_alerts.sql` (a table written only through functions, with row level security and one `operators_select` policy), `produce_batch` and `correct_receipt` in `supabase/migrations/20261018053447_receipt_corrections.sql` (the batch cost and its fee recovery), `src/app/pricing/save-change.ts` with `src/app/pricing/actions.ts` (a Pricing save step behind a caller check), and `src/app/production/result-view.ts` with `src/app/production/recent-batches.tsx` (the saved-batch lines and the batch list). Their tests: `test/costing.test.ts`, `test/receipt-corrections.test.ts`, `test/access.test.ts`, `test/production-rules.test.ts`, `test/pricing-rules.test.ts`, `test/save-change.test.ts`, `test/e2e/production.spec.ts`, `test/e2e/pricing.spec.ts`, and `test/e2e/look-floor-pages.spec.ts`. Named uncertainty: none.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open.
> Execution observations belong in `docs/specs/labor-cost-per-batch/notes/verification-ledger.md`.
>
> **Not every field is contract.** `Touches`, `Tests` and `Done when` are what a
> completion gate reads. `Design`, `Approach`, `Grounding` and `Risks` are working
> material the controller corrects in place while no attempt is open.

## Approach

The rate comes first: one migration adds `labor_rate` and `set_labor_rate`, and the access suite proves who reads and writes it before anything uses it. A second migration adds the crew columns and replaces `produce_batch`, and the golden suite proves the crew costs, the kept rate, and the receipt correction before any page changes. The data layer then gains the crew and rate rules, the reads, and the texts, all pure or thin, with Vitest tests. Production and Pricing change last, because those steps move the Tab lists and line lists that existing browser tests pin. The durable docs and the recorded runs close the work. The riskiest part is the cost formula: crew labor must be added after the rounded raw-plus-fees figure, or `correct_receipt`'s fee recovery drifts by 0.0001.

## Constraints

- `AGENTS.md` hard rules 1 to 4 and 6 to 8, and `SYSTEM-SPEC.md` §11.
- The Access model in `docs/architecture/overview.md`: a new table revokes all from `public`, `anon`, `authenticated`, and `service_role`, turns row level security on, and grants back only what the model names. A new function revokes the default privileges before it grants.
- Test setup writes the ledger only through the operations (`test/db.ts`). Master data, such as a `labor` fee on 502, may be written through pg.
- Every install is `npm ci --ignore-scripts`. Before any reset or test run, run the folder check in `AGENTS.md`, and use the test command it gives for the folder's stack.
- The build starts only when the coordinating session assigns it a folder and a stack, and never while a build of `batch-stages-and-scanning` or `warehouse-locations` runs (the intent's Projection).
- Tailwind v4 scans the docs, so this plan and the spec name no utility class.

## Construction tests

Most construction tests live under each task's `Tests:`.

**Integration tests:** `test/access.test.ts` walks every relation and function in `public`, so once its fixture sets a rate and `validArgs` holds `set_labor_rate`, its existing checks cover the new table and function for every role.

**Manual verification:** AC-0032's diff read, in T7.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| `docs/costing.md`: the places the spec's costing and accepted-risk rows name | T6 | The edited sections, as those rows' expected evidence gives them | `close-work` reads them against the migrations and the passing tests. |
| `SYSTEM-SPEC.md`: the places the spec's data-model row names | T6 | The edited entries, as that row's expected evidence gives them | `close-work` reads them against the migrations. |
| Overview `supabase/migrations/` row and Access model | T6 | The rows naming `labor_rate` and `set_labor_rate` | `close-work` reads each row whole. |
| Overview `src/lib/`, `src/app`, `test/`, and `test/e2e/` rows | T6 | The edited rows | `close-work` reads each row whole. |
| Decision record | T2, T4, T5, T6 | AC-0002 to AC-0007, AC-0015, and AC-0026 green; the costing section and the overview's `src/app` row | `close-work` confirms both. |
| Delivery coordination | T1 | The spec's `Discovery` line | The navigator's record query for `intent:labor-cost-per-batch` |

The design facts below that the code cannot show (why crew labor is added after rounding, why the rate table takes no direct write, and why a batch keeps its rate) are owned at closeout by the `docs/costing.md` crew labor section and the overview's Access model.

## Design (LLD)

### Design decisions

- `labor_rate` holds one row and changes only through `set_labor_rate`, as the alert tables change only through their functions. It is not a master-data table, because `service_role` reads it and never writes it. Traces to AC-0010 to AC-0014.
- `produce_batch` reads the rate once, after its argument checks, and stores it on the batch beside the crew. A later rate change touches no batch. It rests on the batch row being the only place a batch's cost is read from. Traces to AC-0002 and AC-0006.
- Crew labor per finished lb is rounded to 4 decimals and added after the rounded raw-plus-other-fees figure. `correct_receipt` recovers a batch's fee as its cost minus `round(raw / finished, 4)`, so it then recovers the other fees plus crew labor exactly, and `correct_receipt` needs no change. A pure arithmetic probe in the local database on 2026-12-06 found that identity on 200,000 random cases, and AC-0002 to AC-0007's figures. Traces to AC-0004 and AC-0007.
- The fee crew labor replaces is matched by `fee_types.code = 'labor'`, the seeded code. Traces to AC-0003.
- `p_crew_size` is `numeric`, so a fraction reaches the engine's own check and message rather than a cast error; the column is `integer`. Traces to AC-0008.
- The Crew and Crew labor texts are picked from the stored columns alone: a null crew size is no crew, a null crew labor with a crew is no rate, and otherwise the batch was costed with crew labor. Traces to AC-0020 and AC-0021.

Owned by: T1, T2, T3

### Data & schema

- `public.labor_rate`: `id boolean primary key default true check (id)`, `rate_per_hour numeric(5,2) not null check (rate_per_hour > 0)`, `updated_at timestamptz not null default now()`. Row level security on, one `operators_select` policy using `private.is_operator()`, `revoke all ... from public, anon, authenticated, service_role`, then `grant select ... to authenticated, service_role`.
- `public.set_labor_rate(p_rate numeric) returns public.labor_rate`: `security definer`, `set search_path = ''`, `private.assert_caller('set_labor_rate')` first, then the checks AC-0011 names (null, NaN, infinite, at most 0, at least 1000, more than 2 decimals), then `insert ... on conflict (id) do update` setting the rate and `updated_at`. `revoke all on function ... from public, anon, authenticated, service_role`, then `grant execute ... to authenticated`.
- `production_batches` gains `crew_size integer`, `crew_hours numeric(5,2)`, `labor_rate_per_hour numeric(5,2)`, and `labor_per_finished_lb numeric(12,4)`, all nullable, with checks: crew size from 1 to 999, crew hours above 0, crew size and crew hours both set or both null, labor rate and crew labor both set or both null, and a labor rate only beside a crew.
- `produce_batch` is dropped at its six-argument signature and created with `p_crew_size numeric default null` and `p_crew_hours numeric default null` after `p_notes`, still `security definer` with `set search_path = ''` and `private.assert_caller` first, then revoked and granted as the six-argument one was. An overload would leave two candidates for one named call. Its body is the current one plus:
  - the crew checks, before any lock, each raising `produce_batch: invalid crew ...`;
  - after the batch's finished lbs are known, `select rate_per_hour from public.labor_rate`;
  - when a crew and a rate are both present, the processing fee sum leaves out `ft.code = 'labor'`, crew labor is `round(p_crew_size * p_crew_hours * v_rate / v_finished_out, 4)`, and the cost is `round(v_raw_cost_total / v_finished_out + v_proc_fee, 4) + v_labor`;
  - the insert stores the crew, and the final update stores the rate and crew labor when they apply.
- `test/db.ts`'s truncate list gains `labor_rate`, so no rate outlives a test.
- Traces to AC-0001 to AC-0014, AC-0033, AC-0034, and AC-0037.

Owned by: T1, T2

### Interfaces & contracts

- `produceBatch` in `src/lib/rpc.ts`: `ProduceBatchInput` gains `crewSize?: number` and `crewHours?: number`, sent as `p_crew_size` and `p_crew_hours`.
- A rate read and a rate write for the Pricing page in `src/lib/pricing.ts` and `src/lib/rpc.ts`: the read returns the rate or null, and the write calls `set_labor_rate` and returns the stored row. Their names are `implementation-discovered`.
- `BatchFields` in `src/lib/batch-input.ts` gains `crewSize` and `crewHours` (text), and `BatchInput` gains an optional crew of size and hours (numbers).
- A labor-rate parse in `src/lib/price-input.ts`, shaped like `parseListPrice`.
- `listRecentBatches` in `src/lib/production.ts` also selects the four crew columns, and its batch type carries them as numbers or null.
- Three formats in `src/lib/format.ts`: a crew size as people ("1 person", "4 people"), hours with 0 to 2 decimals, and a rate as dollars and cents per hour ("$20.00/hr"). The crew size format came from the implementation review (verification ledger, round 1).
- Traces to AC-0015 to AC-0030.

Owned by: T2, T3

### Component / module decomposition

- A pure module in `src/app/production/` turns a crew and a batch's crew columns into the Crew and Crew labor texts. The check step, `result-view.ts`, and `recent-batches.tsx` all call it, so the three surfaces cannot disagree.
- `production-form.tsx` gains the crew pair after Notes, each field built from the same parts as the weight fields. `form-fields.ts`'s `FIELD_ORDER` and `readFields` gain both fields, so a refusal focuses the first field in error.
- `check-step.tsx` gains the Crew row after Finished lbs. `save-batch.ts`'s saved batch carries the four crew columns from the returned row. `recent-batches.tsx` gives each batch a crew line below its figures that spans every column in the table look: a wrapper `div` holding a `dl` of the Crew and Crew labor pairs, so the batch's `:scope > dl` stays its five figures for `test/e2e/look-checks.ts`, and `recordRow` reads the two pairs as facts, not lines. `TABLE_COLUMNS`, `COLUMN_NAMES`, and the figure cells stay as they are.
- On Pricing, a Labor rate section after the what-if, in the page's list view only, with its own save step beside `save-change.ts` and its own server action in `actions.ts`. The action gets the caller through `checkCaller` in `src/app/_server/caller.ts`, as the price actions do, and the save step settles it before the rate rule runs, as `decideChange` does, mapping each caller outcome to AC-0035's messages. The section may also run the rate rule in the browser first, as the price forms do; AC-0035 holds at the save step either way.
- Traces to AC-0015 to AC-0030, AC-0035, AC-0036, AC-0038, and AC-0039.

Owned by: T3, T4, T5

### Behavior & rules

- Crew rules, first match wins in each field: a size with blank hours puts its message on hours, hours with a blank size puts its message on size, and only then does each field run its own format, zero, and limit rules. Crew size must be digits only, so "4.0" takes the whole-number message.
- The rate rules run in the order AC-0027 lists, as `parseListPrice` runs its own.
- People read "1 person" or "N people", and hours read "1 hour" or "N hours", with the number from the hours format.
- "Per-lb fees used" names the product's processing fees as a whole, so the text is true whether or not the product has a `labor` fee.
- Traces to AC-0017, AC-0020, AC-0021, and AC-0027.

Owned by: T3

### Failure, edge cases & resilience

- An engine refusal reaches the page through the existing save failure messages, behind "The batch wasn't saved." and "The labor rate wasn't saved.".
- A crew within the limits on a batch with a tiny finished weight can push crew labor past `numeric(12,4)`. Postgres then refuses the batch with a numeric overflow, and nothing is saved, as an overlarge raw cost does today.
- A rate saved while a batch is being saved: the batch takes whichever rate was committed when it read the table.
- Traces to AC-0008, AC-0011, and AC-0028.

Owned by: T2, T5

### Quality attributes (NFRs)

- Layout and access checks reuse `expectNoSidewaysScroll`, `setLook`, `WIDTHS`, and `TEXT_SIZES` from `test/e2e/home-page.ts`, and `checkPageState` from `test/e2e/a11y.ts`. AC-0023's values are checked by `expectCrewFits` in `test/e2e/production-crew.spec.ts` (T4).
- The crew fields reuse the form's existing control parts, which give each control its 44 px height.

Owned by: T4, T5

## Tasks

### T1: The labor rate is stored, refused, and guarded as the criteria say

**Depends on:** none
**Touches:** `supabase/migrations/*_labor_rate.sql`, `src/lib/database.types.ts`, `test/crew-labor.test.ts`, `test/access.test.ts`, `test/db.ts`

**Tests:**
- TDD against the local stack. A new Vitest file, `test/crew-labor.test.ts`.
- AC-0010: the row count and rate read with SQL after each call, and each call's returned row.
- AC-0011 and AC-0014: `tableFingerprints` from `test/db.ts` before and after each refused call; NaN and Infinity are sent as text through pg, since JSON cannot carry them. AC-0014's non-operator calls go through a session that takes the non-operator's JWT claims, as `callAsOperator` takes the operator's.
- AC-0012 and AC-0013: the role reads and catalog queries `test/home-figures.test.ts` runs for its views, pointed at a table and a function.
- `test/access.test.ts`: its fixture sets a rate through the operator, and `validArgs` gains `set_labor_rate` (AC-0032's list).
- `test/db.ts`: the truncate list gains `labor_rate`.

**Approach:**
- Generate the migration's timestamp with the Supabase CLI, and run `npm run gen:types` after `supabase migration up`, so the types come from the database.

**Done when:** `test/crew-labor.test.ts` and `test/access.test.ts` pass, and `npm run typecheck` passes.

### T2: `produce_batch` costs, stores, and refuses crews as the criteria say

**Depends on:** T1
**Touches:** `supabase/migrations/*_crew_labor.sql`, `src/lib/database.types.ts`, `src/lib/rpc.ts`, `test/db.ts`, `test/costing.test.ts`, `test/crew-labor.test.ts`

**Tests:**
- TDD against the local stack.
- AC-0001, AC-0002, AC-0003, AC-0004, AC-0005, AC-0006, AC-0007, AC-0009, and AC-0037: a new `describe` block in `test/costing.test.ts`, seeded with `resetTestData`, a 5,000-lb RAW-TOM lot through `receive_lot` (at 1.68, or at 1.80 for AC-0004), and, where a criterion says so, a `labor` fee of 0.10 on 502 written through pg. Figures are read as text with SQL.
  - AC-0004 and AC-0007 together pin the rounding order: AC-0004's fresh batch from a lot at 1.80 costs 3.0220, which adding the unrounded labor first would make 3.0219, and AC-0007's restated batch must equal that 3.0220.
  - AC-0006, AC-0007, and AC-0037: the sale through `record_sale`, the correction through `correct_receipt`, and the rate through `set_labor_rate`, then the batch, finished lot, and sale line read with SQL.
  - AC-0009: two runs in one test, reset between them, each reading the pricing view's row and the what-if's rows as JSON, compared whole.
- AC-0008: `test/crew-labor.test.ts`, each refused crew sent through pg as the operator, with `tableFingerprints` before and after. NaN is sent as text. `PARAM_TYPES` in `test/db.ts` gains `p_crew_size` and `p_crew_hours` as `numeric`, so `sqlOf` can cast them.
- AC-0034: the same crews, and the valid one, sent as the non-operator, as T1 sends its rates.
- AC-0033: `prosecdef` and `proconfig` read from `pg_proc` for both functions, as `test/zero-stock.test.ts` reads them for `void_receipt`.
- The existing tests in `test/costing.test.ts`, `test/receipt-corrections.test.ts`, and `test/batch-reversal.test.ts` pass unchanged.

**Done when:** `npm run test:costing`, `test/crew-labor.test.ts`, `test/receipt-corrections.test.ts`, and `test/batch-reversal.test.ts` pass, and `npm run typecheck` passes.

### T3: The rules, reads, writes, and texts the pages use are in place

**Depends on:** T2
**Touches:** `src/lib/batch-input.ts`, `src/lib/price-input.ts`, `src/lib/production.ts`, `src/lib/pricing.ts`, `src/lib/rpc.ts`, `src/lib/format.ts`, `src/app/production/*.ts`, `test/production-rules.test.ts`, `test/pricing-rules.test.ts`, `test/format.test.ts`, `test/production-data.test.ts`

**Tests:**
- TDD on the pure rules, plus TDD against the local stack for the read.
- AC-0017: one case per row of the criterion's table in `test/production-rules.test.ts`, each asserting the field's message and that no other crew field has one, plus the two accepted cases.
- AC-0027: the rate cases in `test/pricing-rules.test.ts`.
- AC-0020 and AC-0021: the text module's cases, driven by batch rows shaped like the generated type, including a batch with a crew and no rate.
- `test/format.test.ts`: crew sizes at 1, 4, and 999, hours at 1, 7.7, and 999.99, and rates at 20 and 999.99. The crew size cases came with `formatCrewSize` in the implementation review (verification ledger, round 1).
- `test/production-data.test.ts`: `listRecentBatches` returns the four crew columns for a crew batch and nulls for a batch with no crew.

**Done when:** the named suites pass, and `npm run typecheck` passes.

### T4: Production takes, checks, and shows the crew

**Depends on:** T3
**Touches:** `src/app/production/*`, `src/app/globals.css`, `test/e2e/production-page.ts`, `test/e2e/production.spec.ts`, `test/e2e/look-floor-pages.spec.ts`, `test/e2e/list-search.spec.ts`, `test/e2e/production-crew.spec.ts`, `test/save-batch.test.ts`

**Tests:**
- Manual QA exercised by the browser suite, plus TDD for the save step.
- AC-0015: `FORM_CONTROLS` in `test/e2e/production-page.ts` gains the two crew stops before Save, so the existing Tab-order tests check the new order.
- AC-0038: `fields()` in `test/e2e/production-page.ts` gains the two crew fields found by `getByLabel` with the exact label text, and `test/e2e/production-crew.spec.ts` fills them through those locators.
- AC-0016, AC-0018, AC-0019, AC-0020, AC-0021, AC-0022, AC-0023, and AC-0024: a new `test/e2e/production-crew.spec.ts`, seeded through the operations and dated from the app's today, as `test/e2e/production.spec.ts` seeds, with rates set through `set_labor_rate`.
  - AC-0017: one browser case, "4" with blank hours, showing the message under Crew hours and no batch in Recent batches.
  - AC-0023: `expectCrewFits`, a check in `test/e2e/production-crew.spec.ts` that keeps each Crew and Crew labor value free of overflow, keeps every line of it inside its pair's row and its card, and refuses a word split across lines, with `expectNoSidewaysScroll`, at each width and text size. It replaces `expectWhole`, which also needs each value on one line, which AC-0023 does not ask (verification ledger, T4).
- `test/save-batch.test.ts`: the crew typed in the fields reaches the write through `parseBatchForm`, and the returned crew columns reach the saved batch and its panel lines.
- The existing line and row lists in `test/e2e/production.spec.ts` gain Crew and Crew labor in their place (AC-0032's list). The header, names, and figures `batchList` in `test/e2e/look-floor-pages.spec.ts` pins stay as they are (AC-0022). The batch facts `test/e2e/list-search.spec.ts` records gain Crew and Crew labor after Cost per finished lb, and its recorded lines stay as they are (AC-0032's list).

**Done when:** `test/e2e/production-crew.spec.ts`, `test/e2e/production.spec.ts`, `test/e2e/look-floor-pages.spec.ts`, `test/e2e/list-search.spec.ts`, and `test/save-batch.test.ts` pass.

### T5: Pricing sets the labor rate

**Depends on:** T3
**Touches:** `src/app/pricing/*`, `src/lib/failures.ts`, `test/e2e/pricing-page.ts`, `test/e2e/pricing.spec.ts`, `test/e2e/look-pages.spec.ts`, `test/e2e/labor-rate.spec.ts`, `test/save-labor-rate.test.ts`

**Tests:**
- Manual QA exercised by the browser suite, plus TDD for the save step.
- AC-0025, AC-0026, AC-0029, AC-0030, AC-0036: a new `test/e2e/labor-rate.spec.ts`. AC-0029 extends the `/pricing` Tab list in `test/e2e/pricing-page.ts`.
- AC-0027: one browser case, "0", showing its message and leaving the section's text as it was.
- The `/pricing` list's button count in `test/e2e/pricing.spec.ts` and `test/e2e/look-pages.spec.ts` becomes `1 + 4 + 2`, and `groupHeadings` in `test/e2e/pricing-page.ts` leaves out the "Labor rate" heading. Approved under Ask first on 2026-12-06 (verification ledger, "First full run").
- AC-0028, AC-0035, and AC-0039: a new `test/save-labor-rate.test.ts` drives the save step with a fake caller and a fake write, as `test/save-change.test.ts` drives the price save: a write that throws a refusal, a write that throws with no answer, and each of the three caller outcomes with a write that records its calls. The texts live in `src/lib/failures.ts` beside the change texts.

**Done when:** `test/e2e/labor-rate.spec.ts`, `test/e2e/pricing.spec.ts`, `test/e2e/look-pages.spec.ts`, and `test/save-labor-rate.test.ts` pass.

### T6: The durable docs describe what shipped

**Depends on:** T4, T5
**Touches:** `docs/costing.md`, `SYSTEM-SPEC.md`, `docs/architecture/overview.md`

**Tests:**
- Goal-based: each row of the spec's Durable Outputs table holds its expected evidence, read against the migrations and the code.

**Done when:** the verification ledger records that read, row by row.

### T7: The full suite and the diff read are recorded

**Depends on:** T6
**Touches:** `docs/specs/labor-cost-per-batch/notes/verification-ledger.md`

**Tests:**
- Goal-based check, recorded in the verification ledger.
- AC-0031: the full suite, run as `AGENTS.md` gives for the folder's stack, after the folder check.
- AC-0032: `git diff main...HEAD -- test/` and `git status --short test/`, each changed expectation matched to the criterion's list.

**Done when:** the verification ledger records each result with its date.

## Rollout

- **Delivery:** two migrations and one app build, applied together on the local stacks. A batch saved with no crew, and every batch saved before, is costed as today, so nothing changes until a crew is saved under a set rate. Rollback is a later migration and app build that stop taking a crew; the costs of batches already saved with crew labor stay as recorded.
- **Infrastructure:** none.
- **External-system integration:** none.
- **Deployment sequencing:** the migrations reach a stack before an app build that sends a crew. The hosted project gets them later, with the owner's approval, in the order the overview's "The hosted project" section gives. When real master data is loaded there, the owner confirms the labor fee's code is `labor` (the spec's Assumptions).

## Risks

- Replacing `produce_batch` drops and recreates it, so a missed revoke, grant, security mode, or `search_path` changes who may call it and how it resolves names. `test/access.test.ts` walks every function and role, so it catches a grant; AC-0033 catches the security mode and the `search_path`.
- The crew line adds height to each batch in Recent batches. AC-0023's layout checks catch a clipped value, and `test/e2e/look-floor-pages.spec.ts` keeps checking the table look.
- The golden tests share the folder's stack with any other run on it. The folder check in `AGENTS.md` comes before every run.

## Changelog

- 2026-12-06: spec approved by the coordinating session (meat-ops-69) on the owner's delegation
- 2026-12-06: plan approved by the coordinating session (meat-ops-69) on the owner's delegation
- 2026-12-06: T1 to T7 done on `feat/labor-cost-per-batch`; the implementation review closed clean after four rounds (verification ledger)
