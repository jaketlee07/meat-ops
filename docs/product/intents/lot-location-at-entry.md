# A lot's location is picked as the receipt or batch is entered

- **Slug:** lot-location-at-entry
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Fulfilled
- **Scale:** app
- **Maturity:** brownfield
- **Parent intent:** capability:warehouse-locations
- **Depends on:** intent:lot-locations, intent:lot-count-and-write-off
- **Shaping-reviewed:** 2026-12-07
- **Decomposed:** 2026-12-07 spec

## Outcome

When the business owner enters a receipt, saves an invoice's receipts, or records a batch, they can say where the new lot goes in the same step. A new lot whose place is known when it is entered never shows "No location yet", so the parent's spot check is not lost to lots nobody went back to place.

- **Input (steerable):** the share of new raw lots and finished lots that get a location as they are entered. Today it is zero, since no form asks. The target is every lot whose place is known when it is entered.
- **Outcome (lagging):** the parent's spot check. After the first 2 weeks of real use, counted from when this intent and `lot-locations` have both shipped, at least 8 of 10 randomly picked raw lots and finished lots with stock on hand sit at the location Meat Ops shows. A lot showing "No location yet" counts as a miss. The owner (the developer) makes the call. This slice's own line at the same check: if more than 1 in 10 of the lots entered in those 2 weeks still show "No location yet", the field is not doing its job, and this slice fails whatever the spot check says. It reads straight from the data, the lots entered in those 2 weeks that have no `lot_moves` row, so the check needs no new tooling.
- **Guardrail:** Receiving, invoice Save receipts, and Production stay as quick to fill as they are today. The field is never required and never pre-filled, and left blank, every save works and records exactly what it records today. With no location given, `receive_lot`, `confirm_import_draft`, and `produce_batch` write what they write today, so the golden numbers in `docs/costing.md`, every lot's unit cost, and conservation hold (SYSTEM-SPEC §6 and §11). Each form keeps its existing Tab stops in order; the field adds one, and on Production it comes last, after the crew fields. The browser suite's contrast, axe, and focus checks and the golden costing suite stay green.

## Opportunity

The business owner wants each new lot's place on record from the moment it arrives or is made, without a second step to record it.

- **Functional job:** record where a new lot goes in the same step that records the lot.
- **Emotional job:** not carry a mental list of new lots still to place, and trust that what was just entered is placed.
- **Social job:** from the parent: be seen by customers and inspectors as a processor that can put a hand on any lot fast.
- **Struggling moment:** once `lot-locations` ships, every new receipt and batch shows "No location yet" until someone opens Today and moves it. That second step comes after the lot is already put away, so it is easy to skip, and every skipped lot counts as a miss in the parent's spot check.

The coordinating session (meat-ops-69) chose the jobs, the struggling moment, and this slice's own line in the lagging outcome on the owner's delegation on 2026-12-07, and confirmed the Boundary's `confirm_import_draft` correction and the first `lot_moves` row as the single home.

## Product-to-experience handoff

- **Affected journey or surface:** Receiving's New receipt form, the invoice review's Save receipts, and Production's batch form, each with an optional Location field; the results each shows after a save; and Today's Stock by lot (from `lot-locations`), where the new lot appears at its location.
- **User outcome and first-success behavior:** the business owner picks a place as they enter a lot, and Today shows the lot there. First success: a receipt entered with a location shows on Today at that location, with that location's lbs for the product up by the receipt's lbs. A receipt entered with the field blank shows "No location yet", as it would today.
- **Product mechanism or proof:** each of the three operations takes an optional location. When one is given, the new lot's first move is recorded with the lot, from no location to the one picked, with who and when, as `lot-locations` records a move. A batch's location goes to its finished lot. An invoice draft's one location goes to every lot it saves.
- **Evidence for user-visible claims:** a lot's location is only as current as its last recorded move. The place picked at entry is what the person entered, not a check of the shelf.
- **Constraints, prohibited claims, and material unknowns:** never pre-fill or guess a location, and never require one. A blank field means "No location yet". The screen must not claim the shelves match. Unknown: whether the person entering a lot knows where it goes at that moment, and what each form shows while no location has been loaded (the spec decides, as `lot-locations` did for Today).

## Boundary

- The parent's limit as changed on 2026-12-07: Receiving, invoice Save receipts, and Production offer an optional location, and Sales does not ask for one.
- Three operations gain an optional location parameter, null by default: `receive_lot`, `confirm_import_draft` (which calls `receive_lot` for each ticked line of an invoice draft), and `produce_batch`. The change is additive: golden numbers unchanged, and every lot's unit cost untouched (SYSTEM-SPEC §6 and §11).
- Where a lot sits has one home, `lot_moves`, read through `v_lot_locations` (`lot-locations` design, Choice 1). A location given at entry is recorded there as the lot's first move, never as a second copy in another column.
- Receiving, Production, and Sales stay as quick to fill as they are today, with no new required field. On Production the field comes last, after the crew fields, so the Tab order gains one stop at the end.
- The locations to pick from are the list `lot-locations` holds.
- A delivery on an invoice takes one location for the whole draft.

## Non-goals

- The location list, the move operation, and where Today shows a lot. `lot-locations` owns those.
- A location on Sales, and Production or Sales drawing stock by location.
- Changing a lot's location after it is entered. Move on Today (`lot-locations`) does that, the fix for a blank or a wrong pick included.
- A location per invoice line. A line that went elsewhere is moved on Today.
- Where Trace shows a lot. `trace-lot-location` owns that.

## Assumptions

- Riskiest (adoption at entry): whoever enters a receipt or a batch knows where the lot goes at that moment. If receipts are entered before put-away, or later at a desk from paper, the field is left blank or picked wrong, and the lot needs a Move on Today anyway.
- A wrong pick is no worse for the bet than a blank: either is a miss at the spot check, and a Move fixes either. A wrong pick shows a place with confidence, so the check finds it only by looking.
- A delivery usually goes to one place, so one location per invoice draft is enough. When one delivery's lines go to two places, the field is left blank and each lot is moved on Today after. That is the default (meat-ops-69, 2026-12-07), and today the only way: a draft cannot be saved in parts, since `confirm_import_draft` marks the draft confirmed and every unticked line skipped, and refuses a draft that is no longer pending.
- A batch's finished lot goes to one place when it is made.
- Recording the first move inside the three operations needs no lock beyond what each already takes, since the lot is new in that transaction. Open design question: the spec's design note checks it against `move_lot`'s lock order.
- **Knowledge surface:** the in-repository doc set: `SYSTEM-SPEC.md` §5, §6, and §11; the parent intent `warehouse-locations`; the sibling `lot-locations` and its approved spec and design at `aa101a6`; `src/app/invoices/actions.ts` and `src/lib/rpc.ts` for the invoice save path. No internal knowledge tool detected.

## De-risk

- **Door:** one-way by default, since three engine operations gain a parameter and a save can write a `lot_moves` row. The change is additive: with the field left blank, every operation writes what it writes today, so a kill leaves the field optional and unused, with no revert. That makes the door close to two-way.
- **Approach:** prototype-led, as the parent's De-risk decided on 2026-12-06. The build is the test, and its first 2 weeks of real use give the verdict.
- **What would have to be true:**
  - Whoever enters a receipt, an invoice's receipts, or a batch knows where the lot goes at that moment.
  - A delivery usually goes to one place, and a batch's finished lot goes to one place when it is made.
  - An optional field at the end of each form does not slow entry or get in the way.
  - Recording the lot's first move inside the three operations fits their lock order. This is a feasibility question with a current-architecture artifact to ground it: `SYSTEM-SPEC.md` §5's lock order and the `lot-locations` design's Choice 3. The spec's design note settles it with a probe that reads `pg_locks`, as `lot-locations` did.
- **Riskiest assumption (adoption at entry):** whoever enters a lot knows where it goes at that moment. It carries the most risk with the least evidence. Nothing in the repository says whether receipts are entered at the dock before put-away, or later at a desk from the paperwork, and the invoice path reads a photo or the text of an invoice, which can happen anywhere. If the place is unknown at entry, the field is left blank and the lot waits for a Move, as it would without this slice.
- **Kill condition (predeclared 2026-12-07, decided by the coordinating session, meat-ops-69, on the owner's delegation):** killed if, after the first 2 weeks of real use, counted from when this intent and `lot-locations` have both shipped, more than 1 in 10 of the lots entered in those 2 weeks still show "No location yet". It reads straight from the data: the raw lots and finished lots entered in those 2 weeks that have no `lot_moves` row. The parent's spot check runs at the same time and judges the whole bet. A kill leaves the field in place, optional and unused, with no revert, and reframes this slice toward placing lots after put-away.
- **Verdict:** pending the first 2 weeks of real use. Cutting before the verdict follows the parent's prototype-led approach, as `lot-locations` did.

```yaml
validation_hook:
  assumption: whoever enters a receipt, an invoice's receipts, or a batch knows where the new lot goes at that moment
  kill_condition: after the first 2 weeks of real use, counted from when lot-locations and lot-location-at-entry have both shipped, more than 1 in 10 of the lots entered in those 2 weeks have no lot_moves row
  activity: the developer's read, at the parent's spot check, of the lots entered in those 2 weeks with no lot_moves row, split by the form that entered them (Receiving, an invoice's receipts, or Production), so a form whose field goes unused shows on its own
```

## Projection

- Engine slice, second in the serial engine order. It changes three engine operations, so it holds the engine slot after `lot-locations` merges and before `batch-in-production`.
- It builds after `lot-count-and-write-off` merges, since both change Receiving.
- The parent's 2-week spot check starts once this slice and `lot-locations` have both shipped.

## Decomposition

- **`lot-location-at-entry` (spec, shipped in PR #84, merged 2026-12-07):** Receiving's New receipt, the invoice review's Save receipts, and Production's batch form each offer an optional Location field, never required and never pre-filled. `receive_lot`, `confirm_import_draft`, and `produce_batch` each take an optional location. When one is given, the new lot's first move is recorded with it, from no location to the one picked. Left blank, each save records exactly what it records today, and the lot shows "No location yet".

### Decomposition decisions

The coordinating session (meat-ops-69) made the first two on the owner's delegation on 2026-12-07.

- No `architect-design` pass. The limits and the `lot-locations` design already fix the shape: one home in `lot_moves`, three operations, and one location per invoice draft. The spec carries a design note, as `lot-locations` did.
- No lock-order probe before the spec is approved. `lot_moves` and `move_lot` exist only on `feat/lot-locations`, mid-build on stack B, and stack A is held for PR #77. The design note states the expected order, and a criterion has the build prove it with a `pg_locks` check on its own stack after `lot-locations` merges. If the spec reviews want the probe before approval, the coordinating session schedules a stack window.
- One spec, not one per form. The kill line and the parent's 2-week clock both start only once every form asks, so a Receiving-only slice would hold an engine slot and still test nothing, and the serial engine order would need two slots for one test.

### Delivery contract: `lot-location-at-entry`

- **Role:** delivery contract for `new-spec`, one feature that ships and tests on its own.
- **Outcome:** the item under Decomposition.
- **Success measures:**
  - A receipt, an invoice's receipts, or a batch entered with a location shows on Today at that location, and that location's lbs for the product rise by the lot's lbs. Entered blank, the lot shows "No location yet".
  - The lot's first move is kept in `lot_moves`, from no location to the one picked, with who and when, and reads like any other move.
  - An invoice draft's one location goes to every lot it saves.
  - With the field blank, each of the three operations writes exactly what it writes today. The golden numbers, every lot's unit cost, and conservation hold, and `npm test` stays green, the golden costing suite included.
  - Each form keeps its existing Tab stops in order and gains one, last on Production. The field is never required and never pre-filled.
- **Boundaries:** the intent's Boundary and its handoff constraints hold. The cut adds these:
  - The design note states the expected lock order: each operation keeps its existing first lock; the first move inserts the lot's first `lot_moves` row after the lot row exists, so it locks no existing lot row; and the foreign key to `locations` takes only a key-share lock, which a rename does not block. A criterion has the build prove it with a `pg_locks` check on its own stack after `lot-locations` merges.
  - The three operations are `SECURITY DEFINER` and change signature. A given location is caller input, checked against `locations` before any write. No old signature lingers with its own grant. The changed operations get a security review at the spec stage.
  - The build and tests use made-up locations. Real place names stay out of git (AGENTS.md hard rule 8).
  - No new dependency and no new outbound call.
- **Non-goals:** the intent's Non-goals.
- **Dependencies:**
  - `lot-locations`: its spec is approved at `aa101a6` and building on `feat/lot-locations`. It supplies `locations`, `lot_moves`, `v_lot_locations`, and `move_lot`. The spec is written against main plus that approved spec, and pins its base commit until `lot-locations` merges.
  - `lot-count-and-write-off` (PR #77): both change Receiving, so this builds after #77 merges.
- **Design context:** a design note at `docs/specs/lot-location-at-entry/design.md`, in the shape of `lot-locations`' design, settles:
  - the three new signatures and how the old ones are replaced;
  - where the first move is written: inside each operation, or in one private helper that `move_lot` also uses;
  - the expected lock order above;
  - how the invoice review carries one location to `confirm_import_draft`.
- **Delivery questions:**
  - What does each form show while no location has been loaded: no field, or a field with nothing to pick? Settled by the coordinating session (meat-ops-69) on the owner's delegation, 2026-12-07: no field. A form shows its Location select only while at least one location is loaded (the `src/app/` row of `docs/architecture/overview.md`).
  - Where does the field sit on Receiving and on the invoice review? On Production it comes last. Settled the same way: after Notes on Receiving, after the last line on the invoice review, and after Crew hours on Production, labelled "Location (optional)" with "No location yet" first and chosen, and set back to "No location yet" after a save on Receiving and Production (the same row).
  - Do the results after a save (Receipt saved, the invoice save, Batch saved) show the location given? Settled the same way: yes. Receipt saved and the invoice's Saved receipts show a Location fact, Batch saved a Location line, and Production's "Check this batch" step a Location row (the same row).
  - A location id that does not exist: which refusal, and in what order against each operation's existing refusals? Settled the same way: the form refuses it before any write, after the caller check and the form's own rules, with "That location doesn't exist. Reload to see the latest locations." after the form's lead sentence. Each operation refuses it after its existing checks and before its first lock (`SYSTEM-SPEC.md` §5, "Receive raw" and "Produce a batch", and the overview's Write path).
  - Where does the developer's read for the kill line live: lots entered in the 2 weeks with no `lot_moves` row, split by the form that entered them? `lot-locations` keeps its history query in the overview's Access model. Settled the same way: the overview's Access model, after the `lot_moves` paragraph, gives the query, which counts for a window the lots each form entered, how many got their first location with the save, and how many have no `lot_moves` row.
  - When does the migration reach the hosted project? That needs the owner's approval (AGENTS.md hard rule 7). The developer approved the hosted push on 2026-12-07, `20261207190448_lot_location_at_entry.sql` among the waiting migrations after `lot-locations`' two. It is carried out separately, and its record lands in the overview's "The hosted project".
- **Provenance:** intent `lot-location-at-entry`, split from `lot-locations` under `capability:warehouse-locations` on 2026-12-07, from owner notes pasted in chat (revision 2026-12-06, authority transferred to the repository).

## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #84, merged as `8c3c631` on 2026-12-07 (America/Chicago); `docs/specs/lot-location-at-entry/spec.md`, Shipped, the intent's one delivery; its verification ledger's lock probes, three full runs, four implementation review rounds, rebase onto `40fb943`, and close-out section; the navigator's record query, which shows `spec:lot-location-at-entry` under this intent with no delivery diagnostic.
- **Still open after closure:** the kill line in De-risk's `validation_hook`, read at the parent's spot check, still decides this slice. Both slices the 2 weeks wait on, `lot-locations` and this one, shipped on 2026-12-07. Real use needs the migrations on the hosted project and the real locations, which the developer loads there afterwards. The developer approved the hosted push on 2026-12-07; it is carried out separately, and its record lands in the overview's "The hosted project".
- **Follow-ons:** `lot-location-at-entry-review-nits` (Draft) holds the review leftovers. The parent `warehouse-locations` stays Draft as the home of the 2-week spot check.

## Source

- Mode: chat-only
- Locator: capability:warehouse-locations, split from lot-locations 2026-12-07
- Revision: 2026-12-07
- Authority: transferred-to-repository
