# The business owner knows how much stock sits at each location, and where every lot is

- **Slug:** warehouse-locations
- **Level:** capability
- **Owner:** jaketlee07
- **Status:** Draft
- **Scale:** app
- **Maturity:** brownfield
- **Shaping-reviewed:** 2026-12-06
- **Decomposed:** 2026-12-07 children

## Outcome

At any moment, the business owner knows how much of each product sits at each location, and which lots and batches are where. Meat Ops matches the shelves, because each move is recorded when it happens.

- **Input (steerable):** the share of stock moves between locations recorded in Meat Ops when they happen. Today it is zero, since stock has no location. The target is every move.
- **Outcome (lagging):** on a day the owner checks, at least 9 of 10 randomly picked raw lots and finished lots sit at the location Meat Ops shows. The proof fails if 2 or more of the 10 are elsewhere. The owner (the developer) makes this call.
- **Guardrail:** conservation holds at each location and in total (SYSTEM-SPEC §6). The seven invariants and today's golden numbers in `docs/costing.md` do not change. Receiving, Production, and Sales stay as quick to fill as they are today.

## Opportunity

The business owner wants to know where stock is, how much at each location and which lots, without calling or visiting each site.

- **Functional job:** know at any moment how much of each product sits at each location, and where any lot or batch is.
- **Emotional job:** feel in control of stock across every location.
- **Social job:** be seen by customers and inspectors as a processor that can put a hand on any lot fast.
- **Struggling moment:** Meat Ops holds one count per product, so to learn how much sits at each location, or where a lot is, the business owner calls or visits each site.

Recalls get faster as a result. Trace already names the lots a recall touches. With locations it also says where they sit, so pulling them no longer means searching every location.

The owner's note, as written: "has multiple location warehouses". The coordinating session (meat-ops-69) chose the level, the struggling moment, the emotional and social jobs, the proof, the guardrail, and the defaults below on the owner's delegation on 2026-12-06.

## Product-to-experience handoff

- **Affected journey or surface:** where a lot or a finished lot is put away, where a batch draws its raw lots from, where a sale ships from, stock per location, a lot's place in Trace, and wherever a move is recorded, a batch-stages scan included. Which screens pick or show a location is open.
- **User outcome and first-success behavior:** the business owner sees stock per location and the location of any lot. First success: a lot moved from one location to another shows at the new one, and both locations' totals change by its lbs.
- **Product mechanism or proof:** a location on each raw lot and finished lot, and a move operation that records each move with its time and who made it.
- **Evidence for user-visible claims:** stock has no location today, as observed in the schema (SYSTEM-SPEC §4). The real locations are unknown.
- **Constraints, prohibited claims, and material unknowns:** every write goes through an engine operation (SYSTEM-SPEC §11). Never show a location for a lot as known when none was recorded. Unknown: the real locations, and whether they are separate buildings or rooms in one plant.

## Boundary

- Today stock has no location: `inventory_balances` holds one count per raw product, and lots and finished lots carry no place.
- Conservation holds at each location and in total: on-hand quantity equals the sum of remaining lot lbs (SYSTEM-SPEC §6).
- Every write goes through an engine operation (SYSTEM-SPEC §11), so a move between locations needs a new operation.

## Defaults

The coordinating session (meat-ops-69) set these on the owner's delegation on 2026-12-06. Each holds until the business owner's facts say otherwise.

- One moving average per raw product across all locations, so today's golden numbers hold.
- Until the floor sign-in answer on `batch-stages-and-scanning`, only today's two accounts record a move.
- The move operation and its rules belong to this intent. A batch-stages scan only calls it.

## Non-goals

- A batch's stages and the scan itself. `batch-stages-and-scanning` owns those.
- Trucks, routes, and paperwork for moving stock between sites. Meat Ops records where stock is and when it moved.

## Assumptions

- Riskiest (adoption): whoever moves stock between locations records the move when it happens, every time. An unrecorded move leaves Meat Ops wrong about where a lot sits, and the proof fails.
- A lot or finished lot sits in one location at a time, or splits rarely enough that recording each part is workable. Unknown.
- The locations are a short list that rarely changes. The real list is unknown.
- One moving average across locations is close enough. If sites pay different prices or freight for the same raw product, a per-location average may matter. Lowered confidence.
- **Knowledge surface:** the in-repository doc set (`SYSTEM-SPEC.md` §4, §5, §6, and §11; the `batch-stages-and-scanning` and `stock-by-batch` intents). No internal knowledge tool detected. No spec, brief, or RFC covers locations.

## De-risk

The coordinating session (meat-ops-69) decided this section on the owner's delegation on 2026-12-06.

- **Door:** one-way by default, since every lot gains a location and the engine gains a move operation. Optional locations make it close to two-way: nothing changes for anyone who does not use them.
- **Approach:** prototype-led and additive. Locations are built within the limits below, and their first 2 weeks of real use are the test.
- **What would have to be true:** the Assumptions above, with adoption ranked riskiest.
- **Kill condition (predeclared 2026-12-06):** killed if, after the first 2 weeks of real use, fewer than 8 of 10 randomly picked raw lots and finished lots with stock on hand sit at the location Meat Ops shows. A lot showing "No location yet" counts as a miss. The owner (the developer) makes the call. A kill leaves locations optional and unused, with no revert.
- **When the 2 weeks start (2026-12-07):** the coordinating session (meat-ops-69) decided on the owner's delegation that the 2 weeks of real use start only once both `lot-locations` and `lot-location-at-entry` have shipped, so a half-built feature is not judged. The kill line itself is unchanged.
- **Both slices shipped (2026-12-07):** `lot-locations` (PR #79, merged at 11:36 America/Chicago) and `lot-location-at-entry` (PR #84, merged at 14:16). The 2 weeks start once their migrations are on the hosted project and the developer has loaded the real locations there. The developer approved the hosted push on 2026-12-07; it is carried out separately, and its record lands in the overview's "The hosted project".
- **Verdict:** pending the first 2 weeks of real use.

Limits the specs carry:

- Locations are optional. A lot with none recorded shows "No location yet", and its location is never guessed.
- Receiving, invoice Save receipts, and Production offer an optional Location field. It is never required and never pre-filled, and left blank the lot shows "No location yet". Sales does not ask for a location. This replaced "Receiving, Production, and Sales do not ask for a location" on 2026-12-07, decided by the coordinating session (meat-ops-69) on the owner's delegation. Entering a receipt or a batch is the one moment someone is already recording that lot, and the kill check counts every lot left unplaced as a miss, so asking then gives the bet a fair test.
- Each raw lot and finished lot has at most one location, and the one new move operation moves a whole lot. With lbs split across locations, a draw from a split lot would need a location on Production or Sales, or a guess. Lbs per location stay a possible follow-on (Unresolved questions).

```yaml
validation_hook:
  assumption: whoever moves stock between locations records the move when it happens
  kill_condition: after the first 2 weeks of real use, counted from when both lot-locations and lot-location-at-entry have shipped, fewer than 8 of 10 randomly picked raw and finished lots with stock on hand sit at the location Meat Ops shows, with "No location yet" counted as a miss
  activity: the owner's spot check of 10 lots after 2 weeks of real use, which also records any lot found split across locations
```

## Unresolved questions

- Can a lot sit in more than one place? One location per lot holds until the owner's 2-week check finds a lot split across locations. Then lbs per location become a named follow-on intent, a migration that turns each lot into one row.

- How many locations are there, and are they separate buildings or areas inside one plant, such as coolers, freezers, and the dock?
- Should each location keep its own moving average? Until it is known, the one-average default holds.
- Answered 2026-12-07: Receiving, invoice Save receipts, and Production pick a location, optionally (`lot-location-at-entry`). Today's Stock by lot shows it (`lot-locations`), and so does Trace (`trace-lot-location`).
- Where do the lots and finished lots recorded before locations existed sit?
- no-allocating-path

## Projection

- Decomposed into feature intents on 2026-12-07, together with `batch-stages-and-scanning` (see Decomposition).
- It builds only when no build of `batch-stages-and-scanning` or `labor-cost-per-batch` runs, since all three change how the engine makes a batch.

## Decomposition

The coordinating session (meat-ops-69) approved this cut on the owner's delegation on 2026-12-07.

- **`lot-locations`** (feature, engine, depends on `stock-by-batch`): a list of locations the developer loads, as vendors are loaded, and a new engine operation that moves a whole raw lot or finished lot to one and records the time and who moved it. Stock by lot on the Today page shows each lot's location and the lbs of each product at each location, with unplaced lots first, each with a Move.
- **`lot-location-at-entry`** (feature, engine, depends on `lot-locations` and `lot-count-and-write-off`): Receiving, invoice Save receipts, and Production offer an optional Location field, never required and never pre-filled. `receive_lot` and `produce_batch` gain an optional location parameter, null by default, so the golden numbers and every lot's unit cost stay as they are. On Production the field comes last, after the crew fields.
- **`trace-lot-location`** (feature, read only, depends on `lot-locations`): Trace shows where each lot and finished lot a recall touches sits now.

Engine order, one engine build at a time: `lot-locations`, then `lot-location-at-entry`, then `batch-in-production` and `batch-stages` (from `batch-stages-and-scanning`). `lot-locations` builds once its spec is approved and `stock-by-batch` (PR #72) has merged. It may build alongside `lot-count-and-write-off`, which adds no migration and leaves `adjust_lot` as it is. `lot-location-at-entry` builds after `lot-count-and-write-off` merges, since both change Receiving. `trace-lot-location` builds any time after `lot-locations` merges. The 2-week spot check in De-risk starts once `lot-locations` and `lot-location-at-entry` have both shipped.

### Decomposition decisions

- Trace's location is its own slice. It is a read, ships on its own, and needs no engine slot.
- Not cut: lbs of one lot split across locations. It becomes a named follow-on only if the 2-week check finds a split lot (Unresolved questions).
- Not cut: a moving average per location. It waits on a question for the business owner: do sites pay different prices or freight for the same raw product?
- The optional field at entry is its own slice, split from `lot-locations` on 2026-12-07 when the limit changed. It changes two engine operations and three forms, and it waits on `lot-count-and-write-off`, which also changes Receiving. `lot-locations` alone still ships a list, a move, and where each lot sits.
- Not cut: a page where the business owner adds and renames locations. The developer loads the list the way vendors are loaded (decided 2026-12-07). The build and tests use made-up locations, and real place names stay out of git (AGENTS.md hard rule 8).
- `architect-design` was skipped at this level, because the limits in De-risk already fix the design's shape: one location per lot and one move operation.

## Source

- Mode: chat-only
- Locator: owner-notes-pasted-in-chat
- Revision: 2026-12-06
- Authority: transferred-to-repository
