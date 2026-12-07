# Plan: lot-location-at-entry

- **Spec:** [`spec.md`](spec.md)
- **Status:** Executing <!-- Drafting | Approved | Executing | Done -->
- **Repository anchors:** the Access model and Write path in `docs/architecture/overview.md`, and the design [`design.md`](design.md). Base: `main` at `35c81e4`, which already holds PR #77 (`lot-count-and-write-off`, merged as `edb264b`), so Receiving's Adjust control and its tests are part of the base; plus the `lot-locations` spec, plan, and design approved at `aa101a6`, which this builds on once it merges. Analogous production work: `supabase/migrations/20261207031959_crew_labor.sql` (an operation's signature replaced by drop and create, with its grants) and `src/app/receiving/receipt-form.tsx` with `src/app/receiving/save-receipt.ts` (a select fed by a page read, and a save decision apart from its action). Their tests: `test/crew-labor.test.ts` (the catalog check by signature), `test/batch-reversal.test.ts` (the `pg_locks` helper `relationsHeldWhileWaiting`), `test/save-receipt.test.ts`, `test/save-batch.test.ts`, `test/save-draft.test.ts`, and `test/e2e/receiving.spec.ts`. Named uncertainty: the `lot-locations` build's exact helper names (its `test/db.ts` location helper, `listLocations`' module) are `implementation-discovered` once it merges.

> **Plan contract:** this is the implementation strategy. After approval, a
> change needs an **amendment** only when it touches the spec's protected
> sections (contract, scope and non-goals, durable outputs, agent rules, testing
> strategy, acceptance criteria, accepted risk) or its `Terminal Intent`. A change
> to tasks, tests, stubs, design, or approach needs none: the controller makes it
> as an in-envelope working-plan change while no execution attempt is open.
> Execution observations belong in `notes/verification-ledger.md`.

## Approach

The engine goes first, because every form saves through it: one migration replaces the three operations, and its suite proves the rows, refusals, catalog, and old-call compatibility before any page changes. The riskiest part is the lock order, which only the build's own stack can probe, so T1 cannot start until `lot-locations` has merged. Then the shared app pieces (the calls, the failure texts, and one location check every save decision uses), then each form in its own task, so each form's browser tests review on their own. Docs and the regression reads close the work.

## Constraints

- `design.md` settles the signatures, where the first move is written, the lock order, and the invoice's one location.
- `docs/architecture/overview.md`, Write path: an operation checks the caller, then its arguments before any lock, then takes one row lock before it reads stock.
- `AGENTS.md` hard rules 3, 4, 6, 7, and 8: round every figure on screen, no em dashes, `npm test` after a migration or `src/lib/` change, no hosted write without approval, made-up data only.
- The `lot-locations` spec's AC-0028 keeps Today unchanged while no location is loaded; this spec's AC-0012 keeps each form the same way.

## Construction tests

Most construction tests live under **Tasks** below.

**Integration tests:** none beyond per-task tests.
**Manual verification:** none. **Recorded reads:** AC-0027 and AC-0028's diff reads (T7) and T6's destination reads, each recorded in the verification ledger.

## Durable-output map

| Durable output | Tasks | Implementation evidence | Closeout evidence |
| --- | --- | --- | --- |
| `SYSTEM-SPEC.md` §5, "Receive raw" and "Produce a batch" | T6 | The two entries' diff | `close-work` reads them against the migration. |
| Overview Write path and invoice paragraph | T6 | The two paragraphs' diff | `close-work` reads them against the migration. |
| Overview `src/app` row | T6 | The row's diff | `close-work` reads the row against the code. |
| Overview signatures and hosted re-check: the `supabase/migrations/` row, the `labor_rate` paragraph, "Re-check after a push" | T6 | Those three places' diff | `close-work` reads them against the migration. |
| Overview `src/lib/`, `test/`, and `test/e2e/` rows | T6 | The three rows' diff | `close-work` reads each row against the code. |
| Overview Access model, the kill-line read | T6 | The `lot_moves` paragraph's diff, with `design.md` section 6's query | `close-work` runs the query on a local stack. |
| Decision record | T1 to T5 | The criteria's tests | `close-work` confirms the overview states them. |
| Design facts | T1 to T5 | `design.md` sections 2 to 4 map to T1 (engine) and T2 to T5 (app); section 6 maps to T6 | Lasting facts land in the overview rows above; the rest is delivery residue. |

## Design (LLD)

`design.md` holds the architecture change. This section adds only what the tasks need.

### Design decisions

- The location check in the app runs after the caller check and the form's own rules, and only when a location value is posted. Then the save decision reads the location list before the write, so a stale or forged value is refused with no write call, and the result's name comes from the same list (design section 3). A save with no location value reads no list, so it fails only where the base's save fails. It rests on the list read and the engine agreeing, which holds because no role can delete a location. Traces to AC-0021, AC-0031.
- One shared check in `src/lib/location-input.ts`, `postedLocation`, which each save calls before it writes, takes the posted value and the location list read: a blank value returns no location and reads no list, and any other value returns the location the list holds with that id, or "unknown". The three forms' location value is read by one reader there, `readLocation`, beside each form's existing field reader (`readFields` on Receiving and Production, `readSaveFields` on the invoice review). Those readers and parses keep their returns, so their tests, `test/save-draft.test.ts`'s exact `readSaveFields` results among them, stay unchanged. A save with no location returns exactly the base's saved state, with no location key, so the tests that pin each decision's whole saved result (`test/save-receipt.test.ts` and `test/save-draft.test.ts`) stay unchanged too. The location list is a required member of each decision's deps, and T2 wires `listLocations` and the shared `readLocation` into each of the three actions, so no action can skip the check and the typecheck passes before T3 to T5 add the selects. The four existing typed deps literals (`saveDeps` in `test/save-receipt.test.ts`, the two in `test/save-batch.test.ts`, and `spyDeps` in `test/save-draft.test.ts`) each gain a stand-in location list that throws if called; that changes no expectation under AC-0028. Traces to AC-0021, AC-0028. Owned by: T2.
- The invoice's location is one field of the review form, read by `readLocation` beside `readSaveFields`, and goes to `confirmImportDraft` as its own argument, not on each line. Traces to AC-0003, AC-0015. Owned by: T5.

Owned by: T2, T3, T4, T5

### Interfaces & contracts

- `receiveLot`, `produceBatch`, and `confirmImportDraft` in `src/lib/rpc.ts` each take an optional `locationId: string | null`, sent as `p_location_id` only when it is not null, so a call with no location sends exactly the base's arguments. Traces to AC-0005, AC-0006. Owned by: T2.
- The three not-saved messages in `src/lib/failures.ts` map the engine text `That location doesn't exist` to "That location doesn't exist. Reload to see the latest locations." after each form's lead sentence. Traces to AC-0021. Owned by: T2.

Owned by: T2

### Component / module decomposition

- Each form gets a Location select only when its page's location list is not empty, with `id` `location` on Receiving and Production and `draft-location` on the invoice review, apart from the review's per-line `fieldId` ids. Each result's facts list gains a `["Location", name]` row only when the save had a location. Traces to AC-0012 to AC-0014, AC-0017. Owned by: T3, T4, T5.
- The Receiving and Production forms add the select's value to the state each clears after a save (`receipt-form.tsx`'s and `production-form.tsx`'s saved effect), so it returns to "No location yet". Traces to AC-0019, AC-0020. Owned by: T3, T4.

Owned by: T3, T4, T5

### Failure, edge cases & resilience

- A location vanishing between the app's check and the engine's would read as the engine's refusal, mapped to the same text. No role can delete a location, so this is unreachable from the app.
- A list read that fails before the write, which happens only when a location value is posted, is a before-write failure: "<lead> Try again in a moment.", as the forms' other reads. Traces to AC-0021.

Owned by: T2

## Tasks

### T1: The three operations take a location and write the first move, with the refusals, locks, and catalog the criteria name

**Depends on:** spec:lot-locations/T1 (merged to `main`)
**Touches:** `supabase/migrations/*_lot_location_at_entry.sql`, `src/lib/database.types.ts`, `test/db.ts`, `test/lot-location-at-entry.test.ts`, `test/crew-labor.test.ts`

**Tests:**
- A new Vitest file, `test/lot-location-at-entry.test.ts`, against the local stack (TDD). `test/db.ts`: `PARAM_TYPES` keeps the `p_location_id` key `lot-locations` adds, and the receive and produce call builders take an optional location, left out of the arguments when undefined, as `crewCall` does with crew size.
- AC-0001, AC-0002, AC-0003, AC-0005: operator sessions as `test/db.ts` builds them; each `lot_moves` row read back by SQL, its `moved_at` compared with its lot's `created_at` (its batch's for a finished lot); AC-0003 uses `seedInvoiceFixture`.
- AC-0004: the call on a fresh fixture with no location, a dump of every `public` table's rows with the generated columns the criterion names left out, a reset, the same fixture, the call given Cooler A, and the same dump compared with `lot_moves` left out. Fixed lot and batch numbers where the call takes one.
- AC-0006: a signed-in operator supabase-js client, as `test/access.test.ts` builds one, calls each operation through `callAsClient` with the argument names the base's `src/lib/rpc.ts` sends.
- AC-0007, AC-0008: `expectRefused` and `callAsNonOperator`, each refusal compared with `tableFingerprints` before and after. AC-0008's pre-lock cases use each operation's last check before its lock (`receive_lot`'s vendor, `produce_batch`'s raw-input-inactive, `confirm_import_draft`'s received date on the second of two lines, so a check inside the line loop fails), so the location check cannot sit before any earlier one.
- AC-0009: `relationsHeldWhileWaiting` as `test/batch-reversal.test.ts` writes it, moved into `test/db.ts` if a second file needs it. AC-0010 and AC-0029: a `pg` session takes the named lock and holds its transaction while the call runs with a short `statement_timeout`, which a wait would trip.
- AC-0011, AC-0030: a catalog read by `proname` of `prosecdef`, `proconfig`, and the `regprocedure` text, and `has_function_privilege` for each role.
- `test/crew-labor.test.ts`: the catalog test's signature gains `uuid` (AC-0028).

**Approach:**
- Generate the migration's timestamp with the Supabase CLI, keep each body in the order `design.md` section 3 gives, and run `npm run gen:types` after `supabase migration up`.

**Done when:** `test/lot-location-at-entry.test.ts`, `test/crew-labor.test.ts`, `test/access.test.ts`, and `npm run test:costing` pass, and `npm run typecheck` passes.

### T2: The calls carry the location, the failure texts read as AC-0021 gives, and each save decision checks the location

**Depends on:** T1
**Touches:** `src/lib/rpc.ts`, `src/lib/failures.ts`, `src/lib/location-input.ts`, `src/app/receiving/save-receipt.ts`, `src/app/production/save-batch.ts`, `src/app/invoices/save-draft.ts`, `src/app/receiving/actions.ts`, `src/app/production/actions.ts`, `src/app/invoices/actions.ts`, `test/failures.test.ts`, `test/save-receipt.test.ts`, `test/save-batch.test.ts`, `test/save-draft.test.ts`

**Tests:**
- `test/failures.test.ts`: each of the three not-saved messages for an engine error whose text is `That location doesn't exist`, with and without its `<operation>: ` prefix (AC-0021).
- `test/save-receipt.test.ts`, `test/save-batch.test.ts`, and `test/save-draft.test.ts`: with stand-in deps, a location value the stand-in list does not hold (an unknown id, and a value that is not an id) returns the form's AC-0021 text and the stand-in write is never called; a held value reaches the write with its id; a blank value reaches it with none and the stand-in list is never read (AC-0021, AC-0031).

**Done when:** those three suites and `test/failures.test.ts` pass, and `npm run typecheck` passes.

### T3: Receiving offers the Location select and saves the receipt's first move

**Depends on:** T2
**Touches:** `src/app/receiving/**`, `test/e2e/receiving-page.ts`, `test/e2e/lot-location-at-entry.spec.ts`

**Tests:**
- A new browser file, `test/e2e/lot-location-at-entry.spec.ts`, with a helper that loads made-up locations through `pg`, covering Receiving's part of AC-0012, AC-0013, AC-0014, AC-0015, AC-0016, AC-0017, AC-0018, AC-0019, AC-0020, AC-0021, AC-0023, AC-0024, AC-0025, AC-0031, and AC-0032. Each test starts from `resetTestData`, which `lot-locations` extends to empty `lot_moves` and `locations`, so the existing Receiving and Production files still see no location. AC-0012 reuses `FORM_CONTROLS`; AC-0014 builds its list from `FORM_CONTROLS` with `select #location` before `button Save`. AC-0016 opens `/` after the save. AC-0021 sets an option's value in the page before Save, once to an unknown id and once to text that is not an id, and checks the refusal text and that no row was written for each.
- AC-0024, AC-0025: element boxes against the form column and the result's fact element, at each width and text size, as `test/e2e/stock-by-lot.spec.ts` checks wraps.

**Done when:** `test/e2e/lot-location-at-entry.spec.ts`'s Receiving tests and `test/e2e/receiving.spec.ts` pass.

### T4: Production offers the Location select and saves the finished lot's first move

**Depends on:** T2
**Touches:** `src/app/production/**`, `test/e2e/production-page.ts`, `test/e2e/lot-location-at-entry.spec.ts`

**Tests:**
- Production's part of AC-0012, AC-0013, AC-0014, AC-0015, AC-0017, AC-0018, AC-0019, AC-0020, AC-0021, AC-0023, AC-0024, AC-0025, AC-0031, AC-0032, AC-0033, and AC-0034 in `test/e2e/lot-location-at-entry.spec.ts`, its Tab list built from Production's `FORM_CONTROLS` with the select after `input #crew-hours`. AC-0021 posts both values T3's test posts.

**Done when:** that file's Production tests, `test/e2e/production.spec.ts`, and `test/e2e/production-crew.spec.ts` pass.

### T5: The invoice review offers one Location select and saves every lot's first move

**Depends on:** T2
**Touches:** `src/app/invoices/**`, `test/e2e/invoices-page.ts`, `test/e2e/lot-location-at-entry.spec.ts`

**Tests:**
- The invoice review's part of AC-0012, AC-0013, AC-0014, AC-0015, AC-0017, AC-0018, AC-0020, AC-0021, AC-0023, AC-0024, AC-0025, AC-0031, and AC-0032 in `test/e2e/lot-location-at-entry.spec.ts`, on a draft seeded as `test/e2e/invoices.spec.ts` seeds one, with three lines and two ticked. AC-0021 posts both values T3's test posts.

**Done when:** that file's invoice tests and `test/e2e/invoices.spec.ts` pass.

### T6: The durable docs describe what shipped

**Depends on:** T3, T4, T5
**Touches:** `SYSTEM-SPEC.md`, `docs/architecture/overview.md`

**Tests:**
- A read of each Durable Outputs destination against the migration and the code, and `design.md` section 6's query run on the build's stack, recorded in the verification ledger.

**Done when:** the ledger records each destination read and the query's output.

### T7: The full suite and the diff reads are recorded

**Depends on:** T6
**Touches:** `docs/specs/lot-location-at-entry/notes/verification-ledger.md`

**Tests:**
- AC-0026: `npm test`, run as `AGENTS.md` gives for the folder's stack.
- AC-0027, AC-0028: `git diff --stat` and `git diff` from the branch point over `supabase/migrations/` and every existing test file, read against the criteria's lists.

**Done when:** the ledger records the full run's pass count and run time, and each diff read with its result.

## Rollout

- **Delivery:** one migration and one app build, applied together on the local stacks. With no location loaded, every form is unchanged. Rollback is in `design.md` section 5.
- **Infrastructure:** none.
- **External-system integration:** none.
- **Deployment sequencing:** after `lot-locations`' migrations on every stack. The migration may land before the app build, because a call with no location saves as the base does (AC-0006). The hosted project gets it later, with the owner's approval.

## Risks

- `lot-locations` may build a name or helper differently from its approved spec. T1 starts by reading its merged migration and amends this spec first if a name differs.
- AC-0010 fails if `lot-locations` builds the name's uniqueness as a plain unique constraint (design section 4). That stops T1 for a design change.

## Changelog

- 2026-12-07: drafted, then repaired over four spec-stage review rounds (see `notes/verification-ledger.md`).
- 2026-12-07: spec, plan, and design approved by the coordinating session (meat-ops-69) on the owner's delegation, after checking the hashes spec `3cd5d470`, plan `63b7b792`, design `772eb8f8`, ledger `45d0229f`, and intent `2d144c2e`.
