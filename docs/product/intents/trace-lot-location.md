# Trace shows where each lot a recall touches sits now

- **Slug:** trace-lot-location
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Fulfilled
- **Scale:** app
- **Maturity:** brownfield
- **Parent intent:** capability:warehouse-locations
- **Depends on:** intent:lot-locations
- **Shaping-reviewed:** 2026-12-07
- **De-risked:** 2026-12-07
- **Decomposed:** 2026-12-07 spec

## Outcome

During a recall, the business owner looks up the lot on Trace and sees, beside each raw lot and finished lot still on hand that the recall touches, where it was last recorded, or "No location yet". They go straight to those places to pull the stock, with no second lookup.

- **Input (steerable):** the lookups the business owner needs to learn where the on-hand stock a trace lists sits. Once `lot-locations` ships, that is one Trace lookup, then a search of Today's Stock by lot for each lot number it lists. When done it is the Trace lookup alone.
- **Outcome (lagging):** recalls get faster (the parent's outcome). The owner (the developer) checks it with a mock recall, since no real recall may come. After the parent's 2-week spot check has passed, they pick a raw lot that has finished lots on hand, and from Trace alone they write down where its remaining lbs and each finished lot made from it sit. The proof fails if they need Today, a call, or a visit to name any of those places. Whether the stock is really there is the parent's spot check, not this slice's.
- **Guardrail:** Trace keeps every lookup, figure, and word it shows today. It shows only a location a move recorded, never a guess, and never claims the shelves match. It writes nothing. Every figure shows through `src/lib/format.ts`. The browser suite's contrast, axe, and focus checks and the golden costing suite stay green.

## Opportunity

The business owner wants to put a hand on every piece of a recalled lot that is still on hand, quickly, so none of it ships.

- **Functional job:** in a recall, find every raw lot and finished lot still on hand that the recall touches, and pull it.
- **Emotional job:** feel sure a recall is contained, with nothing affected left behind.
- **Social job:** be seen by customers and inspectors as a processor that can put a hand on any lot fast (from the parent).
- **Struggling moment:** Trace already names the lots a recall touches and the lbs each still holds. Once `lot-locations` ships, each lot's location shows only on Today, among every lot holding stock. So the owner reads each lot number off Trace, then finds it on Today, one lot at a time, while the recall waits.

## Product-to-experience handoff

- **Affected journey or surface:** Trace (`/trace`): a raw lot's trace (the lot itself and "Finished stock on hand from this lot"), and possibly a sale's trace and the raw lot finder. Only a raw lot's trace shows one (see Decomposition decisions).
- **User outcome and first-success behavior:** from one Trace lookup, the business owner names where each lot and finished lot still on hand from a recalled lot sits. First success: they look up a raw lot, see its location and each finished lot's location, and go to those places.
- **Product mechanism or proof:** each lot's last recorded location, from the move record `lot-locations` keeps (`v_lot_locations`).
- **Evidence for user-visible claims:** a location is only as current as the last recorded move. Lots, finished lots, and their lbs left are recorded today.
- **Constraints, prohibited claims, and material unknowns:** never show a location as known when none was recorded, and never guess one. Never claim the shelves match: Trace shows the last recorded place. Never show who moved a lot or when, as on Today. A lot with no lbs left shows no location, since nothing of it sits there (see Decomposition decisions).

## Boundary

- Today Trace, operators only, finds a sale by number and a raw lot by number or by raw product and received date. A sale's trace lists the finished lots it drew from and their raw lots. A lot's trace lists its receipt, its sales, and the finished stock from it still on hand (`src/app/trace/`, `src/lib/trace.ts`). No lot has a location.
- `lot-locations`, approved and being built on 2026-12-07 (`aa101a6` on `feat/lot-locations`, not yet on `main`), adds the move record `lot_moves`, the view `v_lot_locations` (each lot's latest location), and `location` on `v_stock_lots`. This slice reads them and changes none.
- A read only. It adds no engine operation and changes no stored data.
- It shows only a location `lot-locations` recorded, and never guesses one.

## Non-goals

- Recording a move, the Move control, and the location list. `lot-locations` owns those.
- A lot's move history, or who moved it and when, on any screen.
- A location field at entry. `lot-location-at-entry` owns it.
- Recall-notice drafting, which is roadmap (SYSTEM-SPEC §10).

## Assumptions

- Riskiest (value): looking each traced lot up on Today is slow enough that a location on Trace saves real time in a recall. With only a few lots holding stock, Today's Stock by lot already shows every location at a glance, and this slice adds little.
- The business owner starts a recall from Trace, rather than from Today or memory.
- The locations shown are where the stock sits (the parent's riskiest assumption). This slice inherits it and tests it no further: the parent's spot check decides it.
- A recall, real or mock, happens often enough to matter. A mock recall stands in for a real one.
- **Knowledge surface:** the in-repository doc set (`SYSTEM-SPEC.md` §4 and §10; the Trace code in `src/app/trace/` and `src/lib/trace.ts`; the parent intent; `lot-locations` and its spec). No internal knowledge tool detected.

## De-risk

- **Door:** two-way. The change shows a location beside lots Trace already lists, read from what `lot-locations` records. It adds no engine operation and changes no stored data, so it comes out cleanly.
- **Approach:** prototype-led, the parent's recorded approach. The build is cheap and free to reverse, so it is the test, and the mock recall in the Outcome gives the verdict.
- **What would have to be true:**
  - In a recall, the business owner starts from Trace, which already names the lots a recall touches.
  - Reading a location on Trace beats looking each lot up on Today, so the owner does not turn to Today anyway.
  - The locations shown are where the stock sits. That is the parent's riskiest assumption, which its spot check decides.
- **Riskiest assumption (value):** the business owner uses the locations Trace shows, and does not open Today to find or check where a traced lot sits. It has the least evidence: no recall has run in Meat Ops, and how many lots a recall touches is unknown until the real data loads. Today shows every lot's location and each location's lbs, so it may stay the place the owner looks.
- **Kill condition (predeclared 2026-12-07):** the bet is killed if, in the mock recall the Outcome describes, the owner opens Today, calls, or visits to learn where any lot sits that Trace shows with a location. The mock recall runs after the parent's spot check has passed, on a raw lot picked at random from those with finished lots on hand. A lot showing "No location yet" is the parent's miss, which its spot check counts, not this slice's. If every lot Trace lists for the pick shows "No location yet", the owner picks again. The owner (the developer) makes the call. A kill takes the locations off Trace, with no stored data to undo.
- **Verdict:** none yet. The mock recall gives it after real use. Cutting before the verdict follows the parent's recorded approach.

```yaml
validation_hook:
  assumption: in a recall, the business owner uses the locations Trace shows and does not open Today to find or check where a traced lot sits
  kill_condition: in the mock recall, run after the parent's spot check has passed on a raw lot picked at random from those with finished lots on hand, the owner opens Today, calls, or visits to learn where any lot sits that Trace shows with a location
  activity: the owner's mock recall from one Trace lookup, writing down where the raw lot's remaining lbs and each finished lot made from it sit, then checking each place
```

## Projection

- Not an engine slice: no migration and no engine operation. It builds any time after `lot-locations` merges.
- One spec, `docs/specs/trace-lot-location/` (see Decomposition).

## Decomposition

- **`trace-lot-location` (spec, shipped in PR #82, merged 2026-12-07):** a raw lot's trace on Trace shows where the lot's remaining lbs and each finished lot on hand from it were last recorded, or "No location yet", read from what `lot-locations` records. A sale's trace and the raw lot finder stay as they are: from a sale's trace, each raw lot already links to its own trace.

### Decomposition decisions

The coordinating session (meat-ops-69) made these on the owner's delegation on 2026-12-07.

- One spec, because the read and the display ship and test only together.
- Straight to the spec, with no `architect-design` pass: the change is one read of an approved view, with no migration.
- Only a raw lot's trace shows a location: a "Location" fact after "Raw on hand", and a "Location" column after "Lbs on hand" in "Finished stock on hand from this lot". That trace is where everything still on hand from a recalled lot is listed. A sale's trace and the raw lot finder were left out, because a location on what a sale drew can send someone to an emptied lot.
- A raw lot with no lbs left, emptied or voided, shows no Location fact, since nothing of it sits anywhere. Chosen over showing its last recorded location, and over a "None on hand" text.
- With no location loaded, Trace shows no location text at all, the rule `lot-locations` uses on Today, so the hosted migration can land before the list is loaded.
- The words are "Location" and "No location yet", as on Today.

### Delivery contract: `trace-lot-location`

- **Role:** delivery contract for `new-spec`, one feature that ships and tests on its own.
- **Outcome:** the item under Decomposition.
- **Success measures:**
  - From one raw lot's trace, the owner names where its remaining lbs and each finished lot on hand from it were last recorded.
  - Each location shown is the one `v_lot_locations` gives for that lot, and a lot with none shows "No location yet".
  - Trace keeps every lookup, figure, and word it shows, and `npm test` stays green, the golden costing suite included.
- **Boundaries:** the intent's Boundary and its handoff constraints hold. The cut adds two: no migration, and no change to any view, table, or operation `lot-locations` adds.
- **Non-goals:** the intent's Non-goals, plus a location on a sale's trace or in the raw lot finder.
- **Dependencies:** `lot-locations`, approved at `aa101a6` on `feat/lot-locations`. The build starts once it merges.
- **Design context:** none beyond `docs/specs/lot-locations/` (its `v_lot_locations`, AC-0020).
- **Delivery questions:** settled above, under Decomposition decisions.
- **Provenance:** intent `trace-lot-location`, decomposed from `capability:warehouse-locations` (revision 2026-12-07, authority transferred to the repository).

## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #82, merged as `23d45f0` on 2026-12-07 (America/Chicago); `docs/specs/trace-lot-location/spec.md`, Shipped, the intent's one delivery; its verification ledger's full runs, two implementation review rounds, and close-out section; the navigator's record query, which shows `spec:trace-lot-location` under this intent with no delivery diagnostic.
- **Still open after closure:** the check in De-risk's `validation_hook` still decides the bet: the owner (the developer) runs the mock recall after the parent's spot check has passed, and that spot check waits until `lot-location-at-entry` has shipped too. The slice adds no migration. Trace reads `v_lot_locations`, which reaches the hosted project with the `lot-locations` migrations, before the app points at it (the overview's "The hosted project").
- **Follow-ons:** none. The parent `warehouse-locations` stays Draft while `lot-location-at-entry` builds.

## Source

- Mode: chat-only
- Locator: capability:warehouse-locations, decomposed 2026-12-07
- Revision: 2026-12-07
- Authority: transferred-to-repository
