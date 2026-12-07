# Record a cooler count or a write-off on a raw lot from the app

- **Slug:** lot-count-and-write-off
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Fulfilled
- **Scale:** app
- **Maturity:** brownfield
- **Related intents:** intent:stock-by-batch
- **Shaping-reviewed:** 2026-12-06
- **Decomposed:** 2026-12-06 spec

## Outcome

When the business owner counts a raw lot in the cooler, or throws lbs out, they record it against that lot in the app. Stock on hand then matches the cooler, and every lb lost has a reason on record.

- **Input (steerable):** the share of cooler counts and throw-outs the business owner records in the app, against the lot they touched. Today it is zero, since no page records either one. The target is every count and every throw-out.
- **Outcome (lagging):** after every lot of a product is counted and each count recorded, Today's lbs on hand for that product equal the counted total. From the day the real data loads, every throw-out the business owner knows of has a write-off with its reason, so `stock-by-batch`'s monthly spoilage-and-waste share reads real losses. The owner (the developer) checks both at 30 days. The proof fails if a fully counted product's lbs on hand differ from its counted total, or if a known throw-out has no write-off.
- **Guardrail:** the costing invariants (SYSTEM-SPEC §6) and the golden numbers in `docs/costing.md` hold unchanged. A lot's unit cost never changes (SYSTEM-SPEC §11). Every existing figure, label, line, and Tab stop on the page that gains this stays, except the new control's own stops.

## Opportunity

The business owner wants the lbs in Meat Ops to be the lbs in the cooler, and every lb that leaves without being sold or made into product to be accounted for.

- **Functional job:** keep each raw lot's lbs left true to the cooler, and record what was thrown out and why.
- **Emotional job:** trust that the stock and value on screen are real, with no hidden losses.
- **Social job:** be seen by the floor staff as running a plant whose numbers match the cooler.
- **Struggling moment:** after a count turns up fewer lbs than the app shows, or after trim is thrown out or meat spoils, there is nowhere to record it. The app keeps showing lbs that are gone, the next batch draws from a lot that is empty in the cooler, and the loss leaves no trace.

Found while writing the `stock-by-batch` spec on 2026-12-06: that intent's measure and its accepted cooler risk both rest on counts and write-offs that no page can record.

The coordinating session (meat-ops-69) decided the frame on the owner's delegation on 2026-12-06: the action sits on Receiving, raw lots only, the jobs as written, and the outcome with the lagging measure as worded above.

## Product-to-experience handoff

- **Affected journey or surface:** the raw lots the business owner already sees on Receiving's Recent receipts, which carry each lot's Remaining lbs and its Void and Correct actions.
- **User outcome and first-success behavior:** the business owner records a count, or a write-off with its reason, on the lot they touched, and sees its lbs left change. First success: after counting a lot, they enter the counted lbs, and the lot's Remaining and the product's lbs on hand show the count.
- **Product mechanism or proof:** `adjust_lot` sets a raw lot's lbs left to a new value from 0 up to its weight minus the lbs batches have used, and keeps one `lot_adjustments` row with the old and new lbs, the reason (`count`, `waste`, `spoilage`, or `other`), and an optional note. The lot's unit cost stays, and the product's average moves to the stock-on-hand average (SYSTEM-SPEC §5, "Adjust a lot"). `adjustLot` in `src/lib/rpc.ts` wraps it.
- **Evidence for user-visible claims:** the operation, its limits, and its reasons are observed in `SYSTEM-SPEC.md` §5 and the engine. How often the plant counts, and how it records waste today, are unknown.
- **Constraints, prohibited claims, and material unknowns:** an adjustment permanently stops that receipt from being voided (SYSTEM-SPEC §5, "Void a receipt"). Before it records, the action must say that the receipt can then be corrected but no longer voided, so the business owner is not surprised later. A mistaken count is fixed by recording another count, since a count may raise lbs left back up to the lot's limit. The screen must not compute lbs, cost, or value itself (SYSTEM-SPEC §11).

## Boundary

- Today no page records a count or a write-off. The operation exists: `adjust_lot` sets a raw lot's lbs left and keeps one `lot_adjustments` row (`SYSTEM-SPEC.md` §5, "Adjust a lot"). `src/lib/rpc.ts` wraps it as `adjustLot`, and no page calls that wrapper.
- Receiving's Recent receipts already reads whether a lot has an adjustment, to tell an untouched receipt from one in use (`src/lib/receiving.ts`).
- `stock-by-batch` waits on this work for two things. Its lagging measure counts raw lbs written off as spoilage or waste. Its accepted cooler risk holds only while counts bring the ledger back in line with the cooler.
- Every figure comes from the database and shows through `src/lib/format.ts`. Cost and value are never computed outside the engine (SYSTEM-SPEC §11).

## Non-goals

- Finished lots. `adjust_lot` takes a raw lot only, and a finished-lot write-off needs a new engine operation and golden tests. It is the follow-on intent `finished-lot-write-off`, not yet written.
- A change to `adjust_lot`, its reasons, or its limits. This work puts a page on the operation as it is.
- A list or report of past adjustments. `stock-reports` owns reports.
- A count of every lot at once, such as a full stocktake sheet. Each count is recorded on one lot.

## Assumptions

- Riskiest: the business owner records counts and throw-outs in the app when they happen, lot by lot. If they write losses on paper, or count only at month end, stock on hand drifts from the cooler between counts and the write-off measure misses losses.
- A throw-out can be tied to the lot it came from. If trim or spoiled meat from several lots goes out together, the business owner must pick a lot or split the lbs, and the record is only as true as that choice.
- The four reasons the engine takes (`count`, `waste`, `spoilage`, `other`) cover how the plant thinks about losses, with a note for the rest.
- Blocking a receipt's void after an adjustment is acceptable. A receipt entered by mistake can still be corrected after it is counted, but no longer voided.
- **Knowledge surface:** the in-repo doc set: `SYSTEM-SPEC.md` §5 ("Adjust a lot", "Void a receipt", "Correct a receipt"), §6, and §11; `docs/costing.md` ("Voids and adjustments"); `src/lib/rpc.ts` and `src/lib/receiving.ts`; and the open intents in `docs/product/intents/`, `stock-by-batch` among them. No internal retrieval tool was detected. No spec, brief, or RFC covers a count or write-off page.

## De-risk

The coordinating session (meat-ops-69) chose the approach on the owner's delegation on 2026-12-06.

- **Door:** two-way. The work adds one action on Receiving that calls an operation the engine already has. It changes no schema, operation, or stored value, and it comes out cleanly. Each adjustment it records is permanent and blocks that receipt's void, so the action warns before it records (Product-to-experience handoff).
- **Approach:** prototype-led and additive. The action is built within the limits below, and its first 30 days of real use are the test. It does not wait on the business owner's records, since tests and gates are the owner's verdict (the owner's rule, 2026-11-08).
- **What would have to be true:**
  - The business owner records a count or a throw-out in the app when it happens, lot by lot, rather than on paper or only at month end (riskiest).
  - A throw-out can be tied to the lot it came from.
  - The four reasons the engine takes cover how the plant thinks about losses, with a note for the rest.
  - Losing Void on a counted receipt is acceptable, since Correct still works.
- **Riskiest assumption:** the business owner records counts and throw-outs in the app when they happen, lot by lot. If losses still go on paper, or counts wait for month end, stock on hand drifts from the cooler between counts and the write-off measure misses losses.
- **Kill condition (predeclared 2026-12-06):** killed if, in the first 30 days after the real data loads, the business owner records no count at all, or the owner (the developer) learns of a throw-out that was kept only on paper. Meat Ops' own adjustment rows and the owner's word answer it, and the owner (the developer) makes the call. A kill leaves the action in place and reframes the bet toward how the plant really counts, such as a whole-product count or a month-end sheet. It does not trigger a revert.
- **Verdict:** pending the first 30 days of real use.

Limits the spec carries:

- The action records through `adjust_lot` as it is. No migration, and no change to its reasons, limits, or caller check.
- Raw lots only. Finished lots are the follow-on intent `finished-lot-write-off`.
- Before it records, the action says the receipt can then be corrected but no longer voided.
- Lbs, cost, and value come only from the database and show through `src/lib/format.ts` (SYSTEM-SPEC §11).

```yaml
validation_hook:
  assumption: the business owner records counts and throw-outs in the app when they happen, lot by lot
  kill_condition: in the first 30 days after the real data loads, the business owner records no count, or a known throw-out was kept only on paper
  activity: 30 days of real use, then the owner reads the lot_adjustments rows against what the business owner says was counted and thrown out
```

## Decomposition

- **`lot-count-and-write-off` (spec, shipped in PR #77, merged 2026-12-07):** on Receiving's Recent receipts, each raw lot that is not void gets an action that records a count or a write-off on it through `adjust_lot`, with a reason and an optional note. Before it records, it says the receipt can then be corrected but no longer voided. After it records, the lot's Remaining and the product's stock show the new lbs.

### Decomposition decisions

- One spec, because the action, its form, and its result ship and test only together, and the engine side already exists.
- Counts and write-offs stay one action, since the engine records both through one operation with a reason. Splitting them would give two forms for one call.
- A finished-lot write-off was cut out to the follow-on intent `finished-lot-write-off`. It needs a new engine operation (Non-goals).
- The cut comes before the kill condition's verdict, by the coordinating session's choice (De-risk): the first 30 days of real use are the test.

### Delivery contract: `lot-count-and-write-off`

- **Role:** delivery contract for `new-spec`: one feature that ships and tests on its own.
- **Outcome:** the first item under Decomposition.
- **Success measures:**
  - From Receiving alone, the business owner records a count on a lot and sees its Remaining show the counted lbs, with no other page.
  - A write-off with the reason waste or spoilage leaves one `lot_adjustments` row with that reason, which `stock-by-batch`'s measure reads.
  - The action says the receipt can no longer be voided before it records, and a receipt with an adjustment shows no Void action after.
  - Every existing figure, label, line, and Tab stop on Receiving stays, except the new action's own stops, and `npm test` stays green, the golden costing suite included.
- **Boundaries:** the intent's Boundary and its handoff constraints hold. The cut adds three:
  - The action calls `adjustLot` as it is: no migration, and no change to `adjust_lot`.
  - The page computes no lbs, cost, or value. The new lbs left are what the business owner types, and every figure shown after comes from the database through `src/lib/format.ts`.
  - The server action settles the caller before it records, as the other Receiving actions do.
- **Non-goals, beyond the intent's:** an undo for an adjustment (a later count fixes a mistake), and a list of past adjustments.
- **Dependencies:** none. `adjust_lot`, `adjustLot`, and Receiving's Recent receipts are on `main`.
- **Design context:** no design artifact. The Correct action on the same list is the nearest pattern: a confirmation with its fields, then a result panel (`docs/architecture/overview.md`, the `src/app/` row).
- **Delivery questions:**
  - Does the form ask for the lbs left after the count or write-off, which `adjust_lot` takes, or the lbs thrown out? The lbs thrown out would need the engine to subtract, since the page computes no lbs. Settled by the coordinating session (meat-ops-69) on the owner's delegation on 2026-12-06: the lbs left now, "Lbs left now", with the lot's "Remaining now" shown under the field (the `src/app/` row of `docs/architecture/overview.md`).
  - What does the result show: the lot's lbs before and after, and the product's stock and average before and after, as Correct does? Settled the same day: the "Lot adjusted" panel shows the lot, stock, and suggested price tables, with the reason and note read back from the adjustment row (the same row).
  - Which lots show the action: every lot that is not void, or only lots with lbs left? A count may raise lbs back up on an emptied lot. Settled the same day: every receipt that is not void, emptied lots included (the same row).
- **Provenance:** intent `lot-count-and-write-off`, from the `stock-by-batch` spec authoring (revision 2026-12-06, authority transferred to the repository).

## Unresolved questions

- How often does the plant count, and does it count one lot at a time or a whole product? Unknown until the business owner uses it; the page records one lot at a time.
- no-allocating-path

## Projection

- One spec under `docs/specs/`, with no migration: a page action that calls `adjustLot`.

## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #77, merged as `edb264b` on 2026-12-07 (America/Chicago); `docs/specs/lot-count-and-write-off/spec.md`, Shipped, the intent's one delivery; its verification ledger's full run, its amendment, five implementation review rounds, and close-out section; the navigator's record query, which shows `spec:lot-count-and-write-off` under this intent with no delivery diagnostic.
- **Still open after closure:** the kill condition in De-risk still decides the bet in the first 30 days after the real data loads, and the owner (the developer) checks the outcome measures at 30 days.
- **Follow-ons:** `finished-lot-write-off` (not yet written, Non-goals); `lot-count-and-write-off-review-nits` (Draft) holds the review leftovers; `next-advisory-upgrade` (Draft) holds the Next.js advisories the security review found in `main`.

## Source

- Mode: chat-only
- Locator: stock-by-batch-spec-authoring
- Revision: 2026-12-06
- Authority: transferred-to-repository
