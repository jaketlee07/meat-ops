# Verification ledger: lot-location-at-entry

- **Spec:** [`../spec.md`](../spec.md)
- **Plan:** [`../plan.md`](../plan.md)
- **Base:** `main` at `35c81e4`, plus the `lot-locations` spec and design approved at `aa101a6`.

## Spec stage

### Grounding

- The three operations at the base: `receive_lot` in `supabase/migrations/20261007181933_engine_hardening.sql` (lines 189 to 257), `produce_batch` in `supabase/migrations/20261207031959_crew_labor.sql` (dropped and created at lines 29 to 34, grants at 205 to 208), and `confirm_import_draft` in `supabase/migrations/20261013195533_invoice_entry_number_text.sql` (lines 216 to 350).
- First locks at the base: `receive_lot` and `produce_batch` take the raw product's `inventory_balances` row `FOR UPDATE` (`crew_labor.sql` line 119); `confirm_import_draft` takes the draft row `FOR UPDATE` after its value checks.
- The only test that names a full signature of the three: `test/crew-labor.test.ts` lines 221 and 226 (AC-0028).
- A REST call that leaves out a defaulted argument resolves today: `test/db.ts`'s `receiveCall` leaves out `p_lot_number` and `p_notes`, and `expectRefused` sends it through `callAsClient` (supabase-js `rpc`), in suites that pass on `main`.
- `lot-locations` at `aa101a6`: `lot_moves` columns (spec AC-0002), `moved_by` is `auth.uid()` (design section 3, step 6), and the name's uniqueness is a unique index on `lower(name)` (plan, Data & schema).

### Choices

- 2026-12-07: the coordinating session (meat-ops-69), on the owner's delegation, accepted every default in the assumptions block: the five product choices and the listed technical defaults. It asked for two pinned criteria (AC-0006 and AC-0011) and deferred the lock probe to the build (AC-0009, AC-0010).

### Evidence before review

- Postgres 17 docs, 13.3.2 Row-Level Locks (https://www.postgresql.org/docs/17/explicit-locking.html, read 2026-12-07): an `UPDATE` takes `FOR UPDATE` only when it changes a column with "a unique index on them that can be used in a foreign key (so partial indexes and expressional indexes are not considered)"; any other `UPDATE` takes `FOR NO KEY UPDATE`, which "will not block `SELECT FOR KEY SHARE`". So a rename under `lot-locations`' unique index on `lower(name)` does not wait on, or block, a save that holds a key-share lock on the location. That foreign-key checks take `FOR KEY SHARE` on the referenced row is not stated on that page; AC-0010 proves the combined behavior.
- No stack probe: stack A is held for PR #74's rebase run and stack B for the `lot-locations` build. The cheapest disconfirming read was the base's own lock test: `test/batch-reversal.test.ts`'s `relationsHeldWhileWaiting` filters relations with `startsWith("inventory_balances")`, the same predicate AC-0009 states, and `receive_lot`'s pre-lock statements (`private.assert_caller`, plain reads of `products` and `vendors`, and the balance insert that conflicts and so fires no foreign-key check) take no `RowShareLock` or `RowExclusiveLock` outside `inventory_balances` and its primary key.
- Spec lints: `lint-contract-item-alignment.py --no-since` 0 findings; `lint-spec-status.py --all` clean (35 specs). The status lint proves header metadata only, not plan content or behavior.

### Review round 1

Target: the draft at the sha256s in the review copy's `r1-fingerprints.txt` (spec `532a71b2`, plan `6b11af14`, design `a6d181ab`), read from a detached copy of `main` at `35c81e4`. Raw reports, adjudications, fingerprints, and diffs for every round are kept outside git in the main folder's ignored `.context/reviews/lle-spec/`, moved there when the review copy was removed after approval.

- **Shaping (18 findings: 1 Blocker, 7 Concerns, 10 Nits), all accepted.**
  - AC-0004 now leaves out every column filled from the clock (`import_drafts.settled_at` and `inventory_balances.updated_at` among them), so a correct build can pass it.
  - The refusal order is a rule in AC-0008, tested against each operation's last check before its lock. New AC-0029 proves an unknown location is refused without waiting on that lock.
  - AC-0010 now covers the first move's own locks: a held rename, a held lot row, and a finished lot held as a move holds it.
  - A blank save must succeed while locations are loaded (AC-0031), and the app reads the location list only when a value is posted (design section 3, plan Design).
  - AC-0011 was split into AC-0011 (one function each, definer, empty `search_path`) and AC-0030 (grants). AC-0021 was split into AC-0021 (refusal) and AC-0032 (fields kept).
  - AC-0022 (a test mechanism) was removed; its stand-in checks moved into plan T2.
  - AC-0006 states the rows each call returns. AC-0020 names a refusal of each kind on each form. The Freezer location and a ledger-join sentence were dropped.
  - The spec's What Changes names `location-input.ts`. The plan records that the base holds PR #77 (`edb264b`), lists its recorded reads, and starts each browser test from `resetTestData`.
- **Security (1 Nit), sustained with a narrower fix.** The Durable Outputs row for the Access model's `lot_moves` paragraph now requires it to name `move_lot`, `receive_lot`, and `produce_batch` as writers, with `confirm_import_draft` writing through `receive_lot`.
- **Adversarial (15 findings), 8 sustained, 7 refused by the adjudicator.**
  - Sustained and already fixed by the shaping repairs: 1 (clock columns) and 2 (check order, no-wait case).
  - Sustained and fixed here: 4, `readSaveFields` keeps its return and the location gets its own reader beside it; 5, Durable Outputs rows for the overview's `produce_batch` argument count, its hosted re-check, and its `src/lib/`, `test/`, and `test/e2e/` rows; 7, T2 now touches the three save-decision files; 13, T1 keeps the `p_location_id` key `lot-locations` adds; 14, the invoice select's id is `draft-location`, not a `FIELD_IDS` entry; 15, design section 5 puts this rollback before any `lot-locations` rollback.
  - Refused: 3 (AC-0006 needs no base function), 6 (no sole-writer rule to correct), 8 (T3 to T5 run one at a time), 9 (the security review ran; it is recorded above), 10 (the query matches the intent's read), 11 (the step had no rule asking for it), 12 (a test title is not an expectation).
- **Choices after round 1, by the coordinating session (meat-ops-69) on the owner's delegation, 2026-12-07.**
  - Production's "Check this batch" step gets a Location row after "Crew" while at least one location is loaded, reading the name or "No location yet" (AC-0033). Receiving and the invoice review have no confirm step that lists what will save, so they get nothing.
  - The kill-line read counts every lot entered in the window, voided and reversed ones included, and adds a `placed_at_entry` column that tells an entry-time first move from a later Move (design section 6). Both `lots.created_at` and `production_batches.created_at` default to `now()` (`0001_init.sql`), and `lot_moves.moved_at` defaults to `now()` (`lot-locations` plan, Data & schema), so a first move written in the save's transaction carries its lot's created time; design section 3 keeps `moved_at` at that default.
- Spec lint after the repairs: `lint-contract-item-alignment.py --no-since` 0 findings. No em dashes in the three files.

### Review round 2

Target: the round 1 repairs, at the sha256s in the review copy's `r2-fingerprints.txt` (spec `178a957d`, plan `65e24b80`, design `772eb8f8`, ledger `6efad520`), reviewed as the diff `r2-delta.diff`. Each finding below was checked against the cited code or text and accepted, so none went to adjudication.

- **Security: Clean.** Its Not checked list names two points this spec leaves to others: whether the migration tooling runs each file as one transaction (the same pattern `crew_labor.sql` shipped with), and whether an operator can change a location's `id`, which `lot-locations` owns.
- **Shaping (8 findings: 3 Concerns, 5 Nits) and adversarial (8 findings: 1 Blocker, 4 Concerns, 3 Nits).** Five were raised by both.
  - AC-0004 now leaves out every `timestamptz` column, whoever fills it, and every column filled from a sequence. `production_batches.stock_seq` comes from `private.stock_change_seq`, a sequence no column owns, so `resetTestData`'s `restart identity` does not reset it (`20261019195238_zero_stock_average.sql` lines 42 to 46 and 83). The fixture's own created times also differ across T1's reset. Every column the base fills from the clock is `timestamptz`; the date columns that default to `current_date` are always sent.
  - A lot's first move now has a `moved_at` equal to its lot's `created_at` (its batch's for a finished lot), which the kill-line read's `placed_at_entry` column relies on.
  - AC-0008's invoice case now fails the date check on the second of two lines, so a location check inside the line loop fails it.
  - Each form's AC-0021 browser test posts both an unknown id and text that is not an id.
  - AC-0033 was split into AC-0033 (no Location row with no locations) and AC-0034 (the row after Crew and what it reads).
  - The signatures row gives each overview place its own text. The Decision record row adds AC-0029 and AC-0032.
  - Plan T2 now touches the three `actions.ts` files and wires the location list in as a required dependency, so its typecheck passes and no action can skip the check. A save with no location returns exactly the base's saved state, so the tests that pin whole saved results stay unchanged.
  - This ledger's round 1 counts are corrected to 7 Concerns and 10 Nits.

### Review round 3

Target: the round 2 repairs, at the sha256s in the review copy's `r3-fingerprints.txt` (spec `6f3a1a4f`, plan `49b0c7fd`, design `772eb8f8`, ledger `cfe842f7`), reviewed as the diff `r3-delta.diff`. Security did not run: the delta changes no boundary, and its one boundary line makes the location list a required dependency, which tightens the check. Both reviewers confirmed every round 2 finding fixed. Each finding below was checked and accepted, so none went to adjudication.

- **Shaping (3 Nits) and adversarial (3 Nits).** Two were raised by both.
  - The four existing typed deps literals in the save-decision tests each gain a stand-in location list that throws if called; the plan names them and says this changes no expectation under AC-0028.
  - This ledger's round 2 count of shared findings is corrected to five.
  - AC-0004's explanatory clause after "every `timestamptz` column" is gone.
  - The signatures row now also has the `supabase/migrations/` row name the nine-argument `produce_batch` in place of "the eight-argument `produce_batch`".

### Review round 4

Target: the round 3 repairs, at the sha256s in the review copy's `r4-fingerprints.txt` (spec `3cd5d470`, plan `63b7b792`, design `772eb8f8`, ledger `259b9f0d`), reviewed as the 56-line diff `r4-delta.diff`. Adversarial: Clean. Shaping and security did not run: the delta is four wording repairs that round 3's two reviewers asked for, and it changes no boundary.

Finding trend: round 1, 34 findings (security 1, shaping 18, adversarial 15 with 8 sustained); round 2, 12 distinct (security Clean); round 3, 4 distinct Nits; round 4, Clean. No reviewer asked for the lock probe before approval, so AC-0009, AC-0010, and AC-0029 prove the lock order on the build's own stack after `lot-locations` merges.

### Approval

- 2026-12-07: the coordinating session (meat-ops-69) approved the spec, plan, and design on the owner's delegation, after checking the hashes spec `3cd5d470`, plan `63b7b792`, design `772eb8f8`, ledger `45d0229f`, and intent `2d144c2e`. It checked the three facts this spec takes from `lot-locations` against that build in `../meat-ops-lot-locations`: `locations_name_unique` on `lower(name)`, `moved_at timestamptz not null default now()`, and `test/db.ts` emptying `lot_moves` and `locations`. Spec status is Approved and plan status is Approved; `design.md` carries no status.

## Build

Built by meat-ops-1f on stack B, assigned by the coordinating session (meat-ops-69) on 2026-12-07 after `trace-lot-location` (#82) freed the stack.

### Base and re-checks (2026-12-07)

- Rebased `feat/lot-location-at-entry` from `35c81e4` onto `main` at `e4fc303` (after #74, #77, #79, #80, and #81). The one conflict was the add/add on `docs/product/intents/lot-location-at-entry.md`: this branch's intent was kept over the stub `lot-locations` carried, and main had not changed the stub since it landed. The spec, plan, design, ledger, and intent matched their approved sha256 prefixes `668eb8ac`, `bba4ed4f`, `772eb8f8`, `c9c6b8ac`, and `2d144c2e` before the build. From here on, "the base" in the criteria is `e4fc303`.
- The three facts taken from `lot-locations` hold on merged main: `20261207080951_lot_moves.sql` line 22 makes `locations_name_unique` a unique index on `lower(name)`, line 51 gives `moved_at timestamptz not null default now()`, and `test/db.ts`'s `MASTER_DATA_SQL` truncates `lot_moves` and `locations`.
- Every cited place still holds. The grounding lines above are unchanged: `receive_lot` at `engine_hardening.sql` 189 to 257, `produce_batch` at `crew_labor.sql` 29 to 34 and 205 to 208, `confirm_import_draft` at `invoice_entry_number_text.sql` 216 to 353, and `test/crew-labor.test.ts`'s signature lines 221 and 226. No later migration defines the three functions. The bodies on stack B after the reset equal those files' text. No file under `src/app/receiving/`, `src/app/production/`, or `src/app/invoices/` changed between `35c81e4` and `e4fc303`. The overview's `eight-argument produce_batch` mentions, its `labor_rate` paragraph, its "Re-check after a push" item, and SYSTEM-SPEC §5's "Receive raw" and "Produce a batch" entries are all present. No criterion's meaning changed, so no amendment.
- Implementation-discovered names: `listLocations` is in `src/lib/home.ts`, the location loader is `insertLocation` in `test/db.ts`, and `relationsHeldWhileWaiting` now has two local copies (`test/batch-reversal.test.ts` and `test/lot-moves.test.ts`). The shared copy goes into `test/db.ts` for this suite. The two local copies stay, because T1 does not touch their files.
- The migration sorts after `20261207081358_location_stock.sql`.

### Stack B setup (2026-12-07)

- `npm ci --ignore-scripts`, `cp supabase/stack-b.env supabase/.env`, and `supabase start`. The folder check listed no stack B folder, so the guarded `npm run db:reset:stack-b` ran, and the `.env` was written from stack B (API port 55321).
- Baseline on stack B at `e4fc303`, before any change: `E2E_PORT=3200 npm test` passed, Vitest 1,316 of 1,316 in 70 files (49 s), then the browser suite 1,388 of 1,388 (17.9 min); 1,126 s in all.
- Rebased again onto `main` at `23d45f0` after #82 merged, with no conflict. #82 adds no migration; its `src/app/facts.tsx` change touches only the `card-cols` look with seven pairs, which no result in this change uses.

### T1: the three operations (2026-12-07)

- Migration `20261207190448_lot_location_at_entry.sql`, generated by `supabase migration new`, sorts after `20261207081358_location_stock.sql`. `supabase migration up` applied it to stack B only: a catalog read on port 55322 shows `receive_lot(uuid,uuid,numeric,numeric,date,text,text,uuid)`, `produce_batch(uuid,numeric,numeric,date,text,text,numeric,numeric,uuid)`, and `confirm_import_draft(uuid,jsonb,uuid)`, and stack A (port 54322) still shows the base's three.
- Lock order, the first probe: AC-0029, AC-0009, and AC-0010 passed on stack B (7 tests). AC-0029's calls each returned the location refusal inside a 1.5 s `statement_timeout` while the first lock was held. AC-0009's waiting backend held a `RowShareLock` or `RowExclusiveLock` on no relation but `inventory_balances` (or `import_drafts`) and its indexes. AC-0010's calls each returned and wrote their moves while a rename of Cooler A, a RAW-TOM lot row, and 502's product and finished-lot rows were each held. So the design's lock theory holds on the merged `lower(name)` index.
- `test/lot-location-at-entry.test.ts`: 24 of 24. With `test/crew-labor.test.ts` (its signature now ends in `uuid`), `test/access.test.ts`, and T2's four suites: 7 files, 137 of 137 (7.7 s). `npm run test:costing`: 46 of 46 (3.5 s). `npm run typecheck` passes.

### T2 to T5: the saves and the forms (2026-12-07)

- T2's suites are in T1's run above. `test/e2e/lot-location-at-entry.spec.ts`, run alone on stack B after a build: 24 of 24 (22.1 s), covering Receiving's, Production's, and the invoice review's parts of AC-0012 to AC-0021 and AC-0023 to AC-0025, AC-0031 to AC-0034. The existing Receiving, Production, crew, and invoice browser files run in T7's full suite.

### T6: the durable outputs (2026-12-07)

Each destination was read against the migration and the code:

- `SYSTEM-SPEC.md` §5: "Receive raw" and "Produce a batch" each name the optional location, its refusal before any lock, and the first move in the same transaction that changes no lbs and no cost.
- `docs/architecture/overview.md`:
  - Write path: step 2 places the location check last among the checks before the lock, step 4 says `receive_lot` and `produce_batch` write the first `lot_moves` row after the lot exists and take no further lock, and the `confirm_import_draft` paragraph says one location goes to every lot a draft saves.
  - The `supabase/migrations/` row names the three new signatures and the nine-argument `produce_batch`; the `labor_rate` paragraph gives `produce_batch`'s nine arguments; "Re-check after a push" names `20261207190448_lot_location_at_entry.sql` and the three operations it replaces.
  - The `src/lib/`, `test/`, and `test/e2e/` rows name `location-input.ts` and the location on the three calls, `lot-location-at-entry.test.ts`, and `lot-location-at-entry.spec.ts`. The `src/app/` row states the Location field's rules on the three forms, the result's Location fact, and the check step's Location row.
  - The Access model's `lot_moves` paragraph names the operations that write it and gives `design.md` section 6's query with what it counts.
- `design.md` section 6's query, run on stack B over a made-up fixture with each call in its own transaction (three RAW-TOM receipts, one given Cooler A, one with none, one moved to Cooler A afterwards by `move_lot`; two batches of 502, one given Cooler A; one invoice draft of two lines confirmed with Cooler A), window 2000-01-01 to 2100-01-01: invoice 2 entered, 2 placed at entry, 0 with no location; production 2, 1, 1; receiving 3, 1, 1. The receipt moved later counts as placed but not at entry. The probe file was deleted after its run, and the stack was reset.

### T7: the full suite and the diff reads (2026-12-07)

- AC-0027, read with `git diff --name-status 23d45f0..HEAD -- supabase/` and a read of the migration: the only migration change is the added `20261207190448_lot_location_at_entry.sql`. Its statements drop and create `receive_lot`, `produce_batch`, and `confirm_import_draft` and revoke and grant on them; it holds no `create`, `alter`, or `drop` of a table, view, policy, index, or trigger. `git status` shows no untracked file.
- AC-0028, read with `git diff 23d45f0..HEAD -- test/`: the existing test files changed are `test/crew-labor.test.ts`, `test/db.ts`, `test/failures.test.ts`, `test/save-batch.test.ts`, `test/save-draft.test.ts`, and `test/save-receipt.test.ts`. Their removed lines are crew-labor's catalog test title and its `produce_batch` signature (now ending in `uuid`), `test/db.ts`'s `receiveCall` and `produceCall` bodies (now taking an optional location), and one import line in `test/save-batch.test.ts` (now also importing `vi`). Every other change in them is an added test or an added stand-in, so the only changed expectation is crew-labor's signature.
- Full suite, run 1, at `7fc579a` (`E2E_PORT=3200 npm test` on stack B): Vitest 1,361 of 1,361 (72 files); browser 1,432 passed and 2 failed (17.9 min). Both failures waited 5 s for a save's result that never came. The app's log shows `isOperator failed: An invalid response was received from the upstream server` for each (`look-menu-invoices-ask-alerts.spec.ts:802`, the 1024x768 saved-receipts layout, and `production.spec.ts:450`, the keyboard-only batch save). Stack B's Kong log shows `recv() failed (104: Connection reset by peer)` from PostgREST on `POST /rest/v1/rpc/check_operator` at 19:21:21 and 19:24:52 UTC, the two failure times. Neither test gives a location.
- Full suite, run 2, at `8416c77`, after the first review round and a `npm run db:reset:stack-b` for the changed migration: Vitest 1,364 of 1,364 (72 files, 58.6 s); browser 1,434 of 1,434 (17.3 min); exit 0 after 1,101 s. Both tests that failed in run 1 passed.
- After the second review round, at `c1e6d7e`: `test/save-receipt.test.ts` 12 of 12, `test/e2e/lot-location-at-entry.spec.ts` 24 of 24 (25.6 s), typecheck passes.
- Full suite, run 3, at `c1e6d7e`, the last commit that changes code or tests (AC-0026): Vitest 1,364 of 1,364 (72 files, 79.4 s); browser 1,434 of 1,434 (18.3 min); exit 0 after 1,180 s. `npm run test:costing` at `8416c77`, after the migration's last change: 46 of 46 (5.2 s). Later commits change only `plan.md`, this ledger, and the spec's status and checkboxes.
- Rebased onto `main` at `40fb943` (#83, which changes only three `trace-lot-location` docs files, none of them on this branch). The commits above, before and after: `92df03c` is `b66c6c9`, `7fc579a` is `f64ceb0`, `8416c77` is `afd4cff`, `c1e6d7e` is `9f1bcd8`, and `dbeae90` is `25b8fe5`. `git diff --stat` between each pair shows only #83's three files, so the code the runs and reviews checked is unchanged.
- Lints at the finish: `lint-spec-status.py` (clean; after the rebase, 1 of 35 specs changed against `origin/main`), `lint-graph-pointers.py --base-ref origin/main` (0 violations in 2 artifacts), and `lint-priority-field.py` (exit 0).

### Build review

Reports are kept in the build folder's ignored `.context/reviews/lle-build/`. Rounds 2 and 3 each read only the previous round's fix commit.

- **Round 1, on `92df03c..7fc579a`.**
  - Frontend: Clean. Its Not checked list noted that the invoice result's Location card spanned both columns of the saved-receipts grid; the card now sits in the lot cards' grid.
  - Security (2 Nits), both fixed: `readLocation` reads a post that is not form data as no location, so Receiving's caller check answers first, and reads a location part that is not text as a value no location has, which the save refuses (AC-0021).
  - Adversarial (2 Concerns, 5 Nits), all fixed: the two above; SYSTEM-SPEC §4's `lot_moves` entry names the first move a save writes; unit test titles name only what they assert; the lock wording says the first move waits on no lock beyond the first and names its key-share locks; `produce_batch` with no location runs the base's statements again; AC-0013's label is checked on all three forms.
  - Quality (8 Nits): 5 fixed (the lock holds must each lock one row and the session always rolls back; the label check; the titles; one shared `postedLocation` check; the long-name check walks every ancestor). The shared lock-wait helper and a shared layout measurement are recorded as the spec's two follow-ons. The finding adjudicator refused two: AC-0004's text leaves out "any column that holds another row's generated id", and no rule asks the app's own refusals to log, which none of the three saves' refusals do.
- **Round 2, on `7fc579a..8416c77`.** Security: Clean. Frontend (1 Nit), fixed: the long-name check also fails past the viewport, where a modal dialog cuts off without a page scroll. Quality (3 Nits), fixed: exact label lookups, a positive case for `readLocation`, and a narrower comment. Adversarial (1 Nit), fixed: the plan's T2 design line describes the shared check as built.
- **Round 3, on `8416c77..c1e6d7e`.** Frontend: Clean. Adversarial and quality each raised the same Nit, fixed: T2's design line still said "each location reader"; T2 and T5 now name the one `readLocation`.
- **Round 4, on `c1e6d7e..dbeae90`.** Adversarial: Clean. Quality: Clean.

## Close-out (2026-12-07)

PR #84 merged at 2026-12-07T20:16:58Z (14:16 in America/Chicago) as `8c3c631`. Each Durable Outputs row was read against `main` at `8c3c631`:

- The engine: `SYSTEM-SPEC.md` §5's "Receive raw" and "Produce a batch" each take an optional location, refuse one that does not exist before any lock, and with one record the lot's first move in the same transaction, changing no lbs and no cost. §4's `lot_moves` entry, fixed in review round 1, also names the first move a save writes. That matches `supabase/migrations/20261207190448_lot_location_at_entry.sql`.
- The write path and the invoice save: the overview's Write path names the location check last before the first lock and the first `lot_moves` row after the lot exists. The `confirm_import_draft` paragraph says one location goes to every lot a draft saves.
- The signatures and the re-check: the `supabase/migrations/` row gives the three new signatures and the nine-argument `produce_batch`. The `labor_rate` paragraph gives its nine arguments, and "Re-check after a push" names this migration and the three operations it replaces.
- The data layer and suites: the `src/lib/` row names `location-input.ts` (`readLocation` and `postedLocation`) and the location on the three calls. The `test/` row names `lot-location-at-entry.test.ts`, and the `test/e2e/` row names `lot-location-at-entry.spec.ts`.
- The screens: the `src/app/` row states the Location field's rules on the three forms, the results' Location fact or line, and the check step's Location row, matching `src/app/location-field.tsx` and the forms.
- Maintainer procedure: the Access model's `lot_moves` paragraph names `move_lot`, `receive_lot`, and `produce_batch` as its writers, with `confirm_import_draft` writing through `receive_lot`, and the kill-line query after it is `design.md` section 6's. It ran on stack B during the build (T6). It was not run again at close-out, because both local stacks now belong to other builds.
- Decision record: each choice of 2026-12-07 is current behavior in the overview rows above and in §5, and the intent's Delivery questions now point to each.
- Delivery coordination: the navigator's record query shows `spec:lot-location-at-entry` under `intent:lot-location-at-entry` as a direct delivery, with no delivery diagnostic.

The open Assumptions have homes:
- The defaulted field rules, refusal texts, and names are the criteria's, the code's, and the overview rows'.
- The lock order was proven on stack B (AC-0009, AC-0010, AC-0029; T1 above), and the overview's Write path states it.
- The hosted project: the developer approved the hosted push on 2026-12-07. It is carried out separately, and its record lands in the overview's "The hosted project".
- The missing experience-design pack is a tooling gap that leaves no product fact to keep.
- Whether whoever enters a lot knows where it goes is the intent's riskiest assumption, which its `validation_hook` reads at the parent's spot check.

What the reviews set aside, and the coordinating session's (meat-ops-69) choice on the owner's delegation, 2026-12-07: five items went to a new Draft intent, `docs/product/intents/lot-location-at-entry-review-nits.md`, for the next review-nits clean-up:
- the shared lock-wait helper (the spec's first follow-on);
- the shared layout measurement (the spec's second follow-on), with the top-layer viewport check the older helpers lack and the vertical clipping none of them checks (the Not checked notes of review rounds 2 and 3);
- AC-0004's comparison without link columns, refuted on authority (review round 1, quality Nit 4);
- no log line for the app's own unknown-location refusal, refuted on authority (review round 1, quality Nit 8);
- no browser test of the invoice Location card's width at 1280 and 1440 px (the round 2 frontend reviewer's Not checked notes).

Not queued: on Production and the invoice review, a post that is not form data is refused through the action's catch, with "Try again in a moment.", before the caller check. That is the base's behavior, unchanged by this build (the round 2 adversarial reviewer's Not checked notes).

The two browser failures in full run 1 (T7 above) were the gateway resetting PostgREST's connection at both failure times, and both tests passed in runs 2 and 3. No intent tracks that flake, so it has no sighting beyond this ledger.

The intent is Fulfilled with its closure record. Its kill line stays open in De-risk, and the parent `warehouse-locations` stays Draft as the home of the 2-week spot check, whose De-risk now says both slices shipped on 2026-12-07. `docs/lifecycle/lot-location-at-entry.json` enrols the spec as `cool-30-days`, review on 2027-01-06.

The build folder `../meat-ops-lot-location-at-entry` stays until 2027-01-06. Its ignored `.context/reviews/lle-build/` holds the implementation review reports this ledger cites. The spec-stage reports stay in the main folder's ignored `.context/reviews/lle-spec/`. Both go at the day-30 review.
