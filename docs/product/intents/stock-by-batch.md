# See which lots and batches make up stock on hand, and which are oldest, from the Today page

- **Slug:** stock-by-batch
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Fulfilled
- **Scale:** app
- **Maturity:** brownfield
- **Related intents:** intent:stock-reports, intent:lot-count-and-write-off, capability:batch-stages-and-scanning, capability:warehouse-locations
- **De-risked:** 2026-12-06
- **Decomposed:** 2026-12-06 spec

## Outcome

From the Today page, the business owner sees which raw lots and finished batches hold the stock on hand, how much each holds, and which are oldest. The oldest stock then gets made into product or sold before it ages.

- **Input (steerable):** the pages the business owner opens to see every lot and batch that still holds stock, with its date and lbs left. Today that takes one Receiving page per raw product, plus one Trace search per raw lot to find the finished batches made from it. When done it takes one page, Today, with no search.
- **Outcome (lagging):** less stock ages out. From the day the real data loads, the owner (the developer) tracks raw lbs written off each month with the reason spoilage or waste (Adjust a lot), as a share of raw lbs received. They judge the trend at 90 days, and the proof fails if that share grows. The 90 days start once `lot-count-and-write-off` lets the owner record a write-off. There is no before-and-after: the business owner is not using the app yet, so no earlier write-offs exist to compare with. Finished lots have no write-off today, so this measure covers raw lots only. The owner (the developer) also checks it by hand: from Today alone, they can name the oldest lot of any product and its lbs left. The proof fails if they still need Receiving or Trace to find it.
- **Guardrail:** the lbs shown by lot add up to the lbs on hand the page already shows per product (conservation, SYSTEM-SPEC §6). The Today page keeps every section it shows today. Every figure comes from the database and shows through `src/lib/format.ts`. The browser suite's contrast, axe, and focus checks and the golden costing suite stay green.

## Opportunity

The business owner wants the oldest stock used first, so nothing sits in the cooler too long. The owner's note, as written: "when you’re looking at the overview you want see the breakdown of what batches are part of current inventory".

- **Functional job:** know which raw lots and finished batches still hold stock and how old each is, so the oldest gets made into product or sold before it spoils or loses value.
- **Emotional job:** feel in control of the cooler, never caught out by product that sat too long.
- **Social job:** be seen by floor staff as running a tight, organized plant.
- **Struggling moment:** on the Today page the business owner sees one lbs figure per product and no lots. To find the oldest stock, they open Receiving one raw product at a time. Its Recent receipts run newest first, 10 to a page, with emptied lots mixed in. Finished batches with lbs left show only on Trace, under the raw lot they came from, one lot at a time. Production's Recent batches show lbs made, not lbs left.

## Product-to-experience handoff

- **Affected journey or surface:** the Today page (`/`). Its Stock on hand section shows one lbs figure per product today.
- **User outcome and first-success behavior:** the business owner sees which lots and batches hold the stock and which are oldest. First success: from Today alone, they name the oldest lot of a product and its lbs left, then tell the floor to use it next.
- **Product mechanism or proof:** each raw lot keeps its lot number, received date, and `remaining_lbs`. Each finished lot keeps its batch number, produced date, and `lbs_remaining`. Production draws raw lots oldest-first, and a sale draws finished lots oldest-first (SYSTEM-SPEC §5). So the oldest lot with lbs left is the next one the ledger draws from.
- **Evidence for user-visible claims:** lot numbers, dates, and lbs left are recorded in the database. The system records no shelf life or use-by date for any product.
- **Constraints, prohibited claims, and material unknowns:** the screen must not call a lot expired, spoiled, or too old, since no shelf life exists. It must not claim to match the cooler: it shows the order the ledger uses, which matches the cooler only after a count. Lbs by lot add up to the product's lbs on hand. A value or cost per lot comes only from the database (SYSTEM-SPEC §11). Still unknown: how many lots with stock a busy product carries.

## Boundary

- Today the Today page (`src/app/page.tsx`, with its parts in `src/app/home/`) shows lbs on hand per product (`v_stock_on_hand`), total stock value (`v_stock_value`), open alerts, and the day's receipts, batches, and sales. It lists no lots or batches.
- The data already exists. Each raw lot keeps its `remaining_lbs`, and each finished lot keeps its batch and its `lbs_remaining` (`finished_goods`). Receiving's Recent receipts shows Remaining per raw lot, and Trace lists the finished lots with lbs left for one raw lot (`src/lib/trace.ts`).
- Production and sales already draw stock oldest-first (SYSTEM-SPEC §5). The system holds no shelf life or age limit for a product.
- Every figure comes from the database and shows through `src/lib/format.ts`. Cost and value are never computed outside the engine (SYSTEM-SPEC §11).
- Outside this intent: a batch's stage, in production or finished (`batch-stages-and-scanning`); a breakdown by warehouse (`warehouse-locations`); and reports and the "highest and lowest range" note (`stock-reports`).

## Unresolved questions

- Answered 2026-12-06: the breakdown lists both raw lots and finished batches. Cases of both kinds can be matched to a lot (see De-risk).
- Answered 2026-12-06: each lot shows its value at cost, worked out in a new database view, since cost and value come only from the engine (`docs/specs/stock-by-batch/design.md`).
- no-allocating-path

## Projection

- One spec under `docs/specs/`, with one new database view.

## Assumptions

- The business owner acts on stock age. They tell the floor which lot to use or sell next, or move aging stock, rather than judging by eye in the cooler alone. If they never look at lot age when deciding, the page changes nothing.
- Riskiest (named at de-risk, see below): the lots on screen match the cooler closely enough that the oldest lot shown is the oldest one there, and someone in the cooler can find it. Counts recorded with Adjust a lot keep them close.
- The business owner records spoilage and waste with Adjust a lot, so the lagging measure can move. No page records one yet: the operation exists, and `lot-count-and-write-off` owns the page. Until it ships, the measure reads zero, and counts cannot bring the ledger back in line with the cooler.
- A lot's received or produced date is the age that matters. No shelf life per product is needed to act on it.
- Few enough lots hold stock at once for the page to stay readable.
- The figures come from existing tables, or from a new view that follows the engine rule, with no new costing math.
- **Knowledge surface:** the in-repo doc set: `SYSTEM-SPEC.md` (§3 users and jobs, §4 schema, §5 operations, §6 invariants, §11 boundaries), the Today page and its reads (`src/app/page.tsx`, `src/lib/home.ts`), the lot reads behind Receiving and Trace, and the open intents in `docs/product/intents/` (in-flight work). No internal retrieval tool was detected.

## De-risk

- **Door:** two-way. The change adds a read-only list to Today and at most one new read-only view. Both come out cleanly, and no stored data changes.
- **Approach:** validate-first, in place of the two-way default (prototype-led). A prototype on made-up data cannot show whether the cooler matches the ledger. The cheapest real probe is two facts about the cooler.
- **Riskiest assumption:** someone in the cooler can match each case to a lot the page lists, by the product, vendor, and received or produced date the app records.
- **Why it outranks the one named at frame:** the ledger always draws the oldest lot first (SYSTEM-SPEC §5). When the floor takes a newer case, the ledger marks the older lot used while it still sits in the cooler. The page would then show the newer lot as oldest and miss the aging stock. Only a count can fix that, and a count can fix a lot only if someone can find it. Nothing in the app prints a label or reads a scan, so the case itself must carry the link.
- **What would have to be true:**
  - Each raw case carries its vendor and a pack or received date that a person can match to the lot's vendor and received date.
  - Each finished pack carries its production date or batch number.
  - The floor takes the oldest case first, or counts with Adjust a lot bring the ledger back in line.
  - The business owner acts on what the page shows (the assumption named at frame).
- **Kill condition (predeclared 2026-12-06, before the answers):**
  - The bet dies for each kind of stock, raw or finished, whose cases carry nothing a person can match to a lot the page lists: no vendor label, and no pack, received, or production date or batch number. The page would then list lots no one can find, and its oldest lot could not be used or checked. If one kind survives, the bet narrows to that kind. If neither survives, the whole bet dies.
  - If cases can be matched but the floor does not take the oldest case first, the bet survives with a limit. The page shows the order the ledger uses, and the cooler matches it only after a count. The spot check in the hook below decides whether that is good enough.
  - If either fact is not known, the desk check gives no verdict. The spot check in the hook decides, and the bet waits for it.
- **Answers (2026-12-06, the owner):** raw cases and finished packs both carry something a person can match to a lot. Whether the floor takes the oldest case first is not known.
- **Verdict:** none from the desk check. Neither kind of stock meets the kill line. The floor fact is not known, so by the predeclared rule the desk check gives no verdict, and the spot check decides.
- **Owner's choice (2026-12-06):** proceed now, as if the floor does not take the oldest case first. This is an accepted risk. The page shows the order the ledger uses, and the cooler matches it only after a count. The spot check in the hook stays open and still decides the bet once the real data loads.

```
validation_hook:
  assumption: the oldest lot the page lists for a product is the oldest case in the cooler, and someone can find it from the product, vendor, and date shown.
  kill_condition: in a spot check of 5 products after real data loads, the page's oldest lot is not the oldest case in the cooler, or cannot be found, for 2 or more of the 5.
  activity: a cooler spot check with the business owner after the real data loads. For 5 products with stock in more than one lot, find the case the page names as oldest, and compare its date with every other case of that product.
```

## Decomposition

- **`stock-by-batch` (spec, shipped in PR #72, merged 2026-12-07):** on the Today page, the owner sees every raw lot and finished batch that still holds stock, grouped by product. Each one shows its lot or batch number, vendor (raw only), date, lbs left, cost per lb, value at cost, and its place in the order the ledger uses it. The lbs add up to each product's Stock on hand figure, and the values add up to the stock value tiles.

### Decomposition decisions

- One spec, because the view, the read, and the Today list ship and test only together: the view alone shows the owner nothing, and the list has nothing to read without it. The cut follows the design the owner approved on 2026-12-06 (`docs/specs/stock-by-batch/design.md`).
- A raw-only first slice was dropped. The owner chose both kinds on 2026-12-06, and finished batches add one more branch to the same view with no risk of their own.
- Widening `readAllPages` as a change of its own was dropped. It has no user outcome, so it ships inside this spec.
- The cut comes before the cooler spot check's verdict, by the owner's choice (see De-risk). If the spot check trips the kill line after the real data loads, the intent is reframed, and the shipped list stays only if it still helps.

### Delivery contract: `stock-by-batch`

- **Role:** delivery contract for `new-spec`: one feature that ships and tests on its own.
- **Outcome:** the first item under Decomposition.
- **Success measures:**
  - From Today alone, the owner names the oldest lot of any product and its lbs left, with no Receiving page and no Trace search.
  - Per product, the lbs shown add up to Stock on hand. Per kind, the values add up to the raw and finished stock value tiles.
  - The lot ranked first is the one the next batch or sale draws.
  - Today keeps every section it shows now, and `npm test` stays green, the golden costing suite included.
- **Boundaries:** the intent's Boundary and its handoff constraints hold. The cut adds three:
  - Every figure comes from one new database view, `v_stock_lots`, which follows the view rules in `docs/architecture/overview.md` (Access model). The page rounds them through `src/lib/format.ts`.
  - The Today page reads the whole list, in pages of 500, so it never shows a short list. It shows its error view when a read fails.
  - Engine functions, ledger tables, `v_stock_on_hand`, and `v_stock_value` stay as they are. No new dependency and no new outbound call.
- **Non-goals, beyond the Boundary's:** shelf life or an age warning, a paging control on the page, a new Ask question, and a link to the cooler such as labels or scans.
- **Dependencies:** none outside this repository. It reads the lots and finished lots that exist today.
- **Design context:** `docs/specs/stock-by-batch/design.md`, approved by the owner on 2026-12-06. It holds the view's columns, the five checks the tests must cover, and two accepted risks:
  - Above 500 lots, a save that lands between two page reads can hide one lot and show one out-of-date lot until the next reload.
  - The list shows the order the ledger uses, which matches the cooler only after a count.
- **Delivery questions:**
  - Where on Today does the list sit: inside Stock on hand under each product, or in a section of its own? Settled by the owner on 2026-12-06: a fifth section of its own, "Stock by lot", after Stock on hand and below it across the page (the `src/app/` row of `docs/architecture/overview.md`).
  - How does the list stay readable when a product holds many lots? Settled by the owner on 2026-12-06: every lot shows, grouped by product, with no paging or filter control. How many lots a busy product carries is still unknown until the real data loads.
  - What words tell the owner the list shows the ledger's order, without claiming it matches the cooler or calling any lot too old? Settled by the owner on 2026-12-06: the note "Oldest first, the order batches and sales use stock. It matches the cooler only after a count." and the tag "Used next" on each product's first line.
  - When does the migration reach the hosted project? That needs the owner's approval (AGENTS.md hard rule 7). Still open: it goes with the next approved push, as the overview's "The hosted project" section describes.
- **Provenance:** intent `stock-by-batch`, from owner notes pasted in chat (revision 2026-12-06, authority transferred to the repository).

## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #72, merged as `44597c5` on 2026-12-07 (America/Chicago); `docs/specs/stock-by-batch/spec.md`, Shipped, the intent's one delivery; its verification ledger's full runs, three review rounds, and close-out section; the navigator's record query, which shows `spec:stock-by-batch` under this intent with no delivery diagnostic.
- **Still open after closure:** the cooler spot check in De-risk still decides the bet once the real data loads, and the 90-day write-off measure starts once `lot-count-and-write-off` ships.
- **Coming change:** the lot-locations work, being built on 2026-12-07 and not yet on `main`, extends `v_stock_lots`. Once it merges, the overview holds the view's shape. `docs/specs/stock-by-batch/design.md` is Superseded and is not the last word on it.
- **Follow-ons:** `lot-count-and-write-off` (the page that records counts and write-offs); `stock-by-batch-review-nits` (Draft) holds the review leftovers.

## Source

- Mode: chat-only
- Locator: owner-notes-pasted-in-chat
- Revision: 2026-12-06
- Authority: transferred-to-repository
