# The business owner moves a lot to a location and sees where every lot is

- **Slug:** lot-locations
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Fulfilled
- **Scale:** app
- **Maturity:** brownfield
- **Parent intent:** capability:warehouse-locations
- **Depends on:** intent:stock-by-batch
- **Shaping-reviewed:** 2026-12-07
- **Decomposed:** 2026-12-07 spec

## Outcome

From the Today page, the business owner sees where each raw lot and finished lot with stock sits, and how many lbs of each product sit at each location. Each lot shows the place it was last recorded at, or "No location yet". When a lot moves, they record it in Meat Ops as it happens. Lots with no location show first, each with a way to move it, so none is left unplaced unnoticed.

- **Input (steerable):** the share of lots with stock on hand that show a location rather than "No location yet". Today it is zero, since no lot has a location. The target is every lot.
- **Outcome (lagging):** the parent's spot check. After the first 2 weeks of real use, counted from when this intent and `lot-location-at-entry` have both shipped, at least 8 of 10 randomly picked raw lots and finished lots with stock on hand sit at the location Meat Ops shows. A lot showing "No location yet" counts as a miss. The owner (the developer) makes the call. They also check by hand that from Today alone they can name where a given lot sits, and how many lbs of a product sit at a given location. The proof fails if they still need to call or visit a site to learn it.
- **Guardrail:** conservation holds at each location and in total (SYSTEM-SPEC §6): per product, the lbs at each location plus the lbs with no location add up to its Stock on hand. One moving average per raw product across locations, so the golden numbers in `docs/costing.md` do not change. Receiving, Production, and Sales stay as quick to fill as they are today, with no new required field. The Today page keeps every section it shows. Every figure comes from the database and shows through `src/lib/format.ts`. The browser suite's contrast, axe, and focus checks and the golden costing suite stay green.

## Opportunity

The business owner wants to put a hand on any lot, and know what stock each site holds, without calling or visiting each one. The owner's note, as written: "has multiple location warehouses".

- **Functional job:** know where each lot and finished lot sits, and how much of each product each location holds.
- **Emotional job:** feel in control of stock across every location.
- **Social job:** be seen by customers and inspectors as a processor that can put a hand on any lot fast.
- **Struggling moment:** Meat Ops holds one count per product and no place for any lot. To learn where a lot is, or what a site holds, the business owner calls or visits each site.

## Product-to-experience handoff

- **Affected journey or surface:** the Today page's Stock by lot section (from `stock-by-batch`), which lists every lot with stock, and a place to record a move. Picking a location on Receiving, invoice Save receipts, and Production belongs to `lot-location-at-entry`.
- **User outcome and first-success behavior:** the business owner sees where each lot sits and the lbs per location. First success: they move a lot from one location to another, and Today shows it at the new one, with both locations' lbs changed by its lbs left.
- **Product mechanism or proof:** a location on each raw lot and finished lot, and one new engine operation that moves a whole lot and records the time and who moved it.
- **Evidence for user-visible claims:** a lot's location is only as current as the last recorded move. Lots, finished lots, and their lbs left are recorded today. No location is.
- **Constraints, prohibited claims, and material unknowns:** never show a location for a lot as known when none was recorded, and never guess one. The screen must not claim the shelves match: it shows the last recorded place. Lbs per location add up to Stock on hand. Unknown: the real locations, and whether they are buildings or rooms.

## Boundary

- Today no lot, finished lot, or product has a location. Stock by lot (`stock-by-batch`, PR #72, not yet merged) lists every lot with stock on the Today page.
- The parent's limits hold:
  - Locations are optional.
  - A lot has at most one location, and the move operation moves a whole lot.
  - One moving average per raw product across all locations.
  - Only today's two accounts record a move.
  - Receiving, invoice Save receipts, and Production offer an optional location, never required and never pre-filled (changed 2026-12-07). `lot-location-at-entry` builds that. This intent changes none of those forms.
- A move is a new engine operation (SYSTEM-SPEC §5 and §11). It changes no cost, average, or lbs.
- Master data has no editing page today. Admin tooling loads and fixes vendors, customers, and products (`docs/architecture/overview.md`, Access model). The developer loads the location list the same way (decided 2026-12-07). The build and tests use made-up locations, and real place names stay out of git (AGENTS.md hard rule 8).

## Non-goals

- Where Trace shows a lot. `trace-lot-location` owns that.
- A location field on Receiving, invoice Save receipts, or Production, and a location parameter on `receive_lot` or `produce_batch`. `lot-location-at-entry` owns those.
- A page for adding or renaming locations (the parent's Decomposition decisions).
- Lbs of one lot split across locations, and a moving average per location (the parent's Decomposition decisions).
- Production or Sales drawing stock by location. They keep drawing oldest-first across all locations.
- A scan that records a move. The parked `batch-labels-and-scanning` slice would call this intent's move operation.
- Trucks, routes, and paperwork for moving stock between sites.

## Assumptions

- Riskiest (adoption, from the parent): whoever moves stock records the move when it happens, every time, the first put-away included. Only the business owner and the developer can sign in, so a move made by floor staff is recorded only if the business owner learns of it.
- A new lot's first location gets recorded. The kill check counts "No location yet" as a miss, so every lot received and never placed counts against the bet. `lot-location-at-entry` records it at entry, and this intent shows unplaced lots first.
- A lot sits in one place at a time, or splits rarely enough that moving it whole is workable.
- The locations are a short list that rarely changes.
- The business owner looks at Today to find stock, rather than asking someone.
- **Knowledge surface:** the in-repository doc set (`SYSTEM-SPEC.md` §4, §5, §6, §10, and §11; `docs/architecture/overview.md` Access model and Write path; the parent intent; `stock-by-batch`). No internal knowledge tool detected.

## De-risk

- **Door:** one-way by default. A migration adds a location list, a location on each raw lot and finished lot, and a record of each move, and the engine gains an operation. Locations are optional, so nothing changes for anyone who does not use them, and a kill leaves them unused with no revert. That makes the door close to two-way.
- **Approach:** prototype-led, as the parent's De-risk decided on 2026-12-06. The build is the test.
- **What would have to be true:**
  - Whoever moves a lot records the move when it happens. Only the business owner and the developer can sign in, so the business owner either moves stock themself or learns of each move when it happens.
  - Each new lot gets a first location, at entry (`lot-location-at-entry`) or soon after, from the unplaced lots Today shows first.
  - A lot sits in one place at a time.
  - The business owner looks at Today to find stock.
- **Riskiest assumption (adoption):** one of the two accounts records every move when it happens, the first put-away included. It carries the most risk with the least evidence. Nothing in the repository says who moves stock between locations or how often, floor staff cannot sign in, and every unrecorded move shows a lot in the wrong place. Only real use can settle it.
- **Kill condition:** the parent's, predeclared 2026-12-06, with its start set on 2026-12-07. The bet is killed if, after the first 2 weeks of real use, counted from when this intent and `lot-location-at-entry` have both shipped, fewer than 8 of 10 randomly picked raw lots and finished lots with stock on hand sit at the location Meat Ops shows. A lot showing "No location yet" counts as a miss. The owner (the developer) makes the call. This intent adds no line of its own, because its riskiest assumption is the parent's, and one spot check tests both slices.
- **Verdict:** none yet. The spot check gives it after real use. Cutting before the verdict follows the parent's recorded approach.

```yaml
validation_hook:
  assumption: one of the two accounts records every move of a lot when it happens, the first put-away included
  kill_condition: after the first 2 weeks of real use, counted from when lot-locations and lot-location-at-entry have both shipped, fewer than 8 of 10 randomly picked raw and finished lots with stock on hand sit at the location Meat Ops shows, with "No location yet" counted as a miss
  activity: the owner's spot check of 10 lots after those 2 weeks, which also notes who moved each misplaced lot and any lot found split across locations
```

## Unresolved questions

- Answered 2026-12-07 by the coordinating session (meat-ops-69) on the owner's delegation: a new lot gets its first location from an optional field as its receipt or batch is entered. That is the sibling slice `lot-location-at-entry`. Until both ship, a new lot shows "No location yet" until someone moves it.
- Answered 2026-12-07, same decider: the developer loads the location list the way vendors are loaded.
- Lots recorded before locations existed show "No location yet" until someone moves them. That is the default.

## Projection

- Engine slice, first in the serial engine order: lot-locations, then `lot-location-at-entry`, then `batch-in-production`, then `batch-stages`.
- One spec, `docs/specs/lot-locations/`, with a design note (see Decomposition). It builds once that spec is approved and `stock-by-batch` (PR #72) has merged. It may build alongside `lot-count-and-write-off`, which adds no migration and leaves `adjust_lot` as it is.

## Decomposition

- **`lot-locations` (spec, shipped in PR #79, merged 2026-12-07):** the developer loads a list of locations. One new engine operation moves a whole raw lot or finished lot to a location and keeps a record of each move: who, when, and from where to where. The Today page's Stock by lot shows each lot's location, or "No location yet", and the lbs of each product at each location. Unplaced lots come first, each with a way to move it.

### Decomposition decisions

- One spec, because the list, the move, and the Today display ship and test only together. A move with nowhere to see it shows the owner nothing, and a location column with no way to set it stays empty.
- Straight to the spec, with no separate `architect-design` pass, decided 2026-12-07 by the coordinating session (meat-ops-69) on the owner's delegation. The limits already fix the shape, so the spec's design note settles the three open choices, as `stock-by-batch`'s did.
- The field at entry is the sibling `lot-location-at-entry` (the parent's Decomposition decisions).

### Delivery contract: `lot-locations`

- **Role:** delivery contract for `new-spec`, one feature that ships and tests on its own.
- **Outcome:** the item under Decomposition.
- **Success measures:**
  - From Today alone, the owner names where a given lot sits, and the lbs of a given product at a given location.
  - After a move, Today shows the lot at its new location, and the lbs at the old and new locations each change by the lot's lbs left.
  - Per product, the lbs at each location plus the lbs with no location equal its Stock on hand.
  - Who moved each lot, when, and from where to where stays readable after later moves.
  - Lots with no location come first, each with a way to move it.
  - The Today page keeps every section it shows, and `npm test` stays green, the golden costing suite included.
- **Boundaries:** the intent's Boundary and its handoff constraints hold. The cut adds these:
  - The move is one new engine operation. Its lock order against `produce_batch`, `record_sale`, `adjust_lot`, `correct_receipt`, and `reverse_batch` on the same lot is proven by a probe that reads `pg_locks` directly, then written as a criterion. A race test alone cannot see a deadlock.
  - Every new `public` table has RLS and explicit grants (AGENTS.md hard rule 2). The new operation and tables get a security review at the spec stage.
  - The build and tests use made-up locations. Real place names stay out of git (AGENTS.md hard rule 8).
  - No new dependency and no new outbound call.
- **Non-goals:** the intent's Non-goals.
- **Dependencies:** `stock-by-batch` (PR #72), whose Stock by lot is the surface. The spec is written against main plus #72. If #72 has not merged when the spec is approved, the spec pins its base commit and names the dependency.
- **Design context:** a design note at `docs/specs/lot-locations/design.md`, in the shape of `stock-by-batch`'s, settles three choices:
  - How a lot's location and its moves are stored. The history of each move must stay readable, so a column that is overwritten with no move record fails.
  - How Stock by lot reads each lot's location and the lbs per location.
  - The move's lock order, from the probe above.
- **Delivery questions:**
  - Where does the move action sit in Stock by lot, and what does it ask for? Settled by the coordinating session (meat-ops-69) on the owner's delegation, 2026-12-07: once any location is set up, each line of Stock by lot and each entry of its "Needs a location" list has a Move button, and Move opens one dialog that asks for one of the other locations (the `src/app/` row of `docs/architecture/overview.md`).
  - How do lbs per location per product show beside the lots without crowding the section? Settled the same way: each group's heading has a line of its lbs by location under it, in the locations' name order with "No location yet" last, read from `v_location_stock` (`SYSTEM-SPEC.md` §4 and the `src/app/` row).
  - Which moves are refused: to the lot's current location, for a void lot, or for a lot with no lbs left? Can a lot go back to "No location yet"? Settled the same way: a move is refused, in this order, for a kind other than raw or finished, no location, a location that does not exist, a lot that does not exist, a void lot or a reversed batch, a lot with no lbs left, and a lot already recorded at that location. A move always names a location, so a lot never goes back to "No location yet" (`SYSTEM-SPEC.md` §5, "Move a lot").
  - When does the migration reach the hosted project? That needs the owner's approval (AGENTS.md hard rule 7). Not yet: the two migrations, `20261207080951_lot_moves.sql` and `20261207081358_location_stock.sql`, reach it with the next push the owner approves (`hosted-real-data-load`, and the overview's "The hosted project"). The developer loads the real locations there afterwards.
- **Provenance:** intent `lot-locations`, decomposed from `capability:warehouse-locations`, from owner notes pasted in chat (revision 2026-12-06, authority transferred to the repository).

## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #79, merged as `f90a27d` on 2026-12-07 (America/Chicago); `docs/specs/lot-locations/spec.md`, Shipped, the intent's one delivery; its verification ledger's full runs, nine implementation review rounds, rebase onto `034ab13`, and close-out section; the navigator's record query, which shows `spec:lot-locations` under this intent with no delivery diagnostic.
- **Still open after closure:** the check in De-risk's `validation_hook` still decides the bet, after the first 2 weeks of real use counted from when this intent and `lot-location-at-entry` have both shipped, and the owner (the developer) makes the by-hand check in the Outcome. The migrations `20261207080951_lot_moves.sql` and `20261207081358_location_stock.sql` reach the hosted project only with the push the owner approves (`hosted-real-data-load`, and the overview's "The hosted project"); the developer loads the real locations there afterwards.
- **Follow-ons:** `lot-locations-review-nits` (Draft) holds the review leftovers. The parent `warehouse-locations` stays Draft while its other children, `lot-location-at-entry` and `trace-lot-location`, are Draft.

## Source

- Mode: chat-only
- Locator: capability:warehouse-locations, decomposed 2026-12-07
- Revision: 2026-12-07
- Authority: transferred-to-repository
