# Record a cooler count or a write-off on a raw lot from the app

- **Slug:** lot-count-and-write-off
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Draft
- **Related intents:** intent:stock-by-batch

## Outcome

The business owner records a cooler count, or lbs thrown out as waste or spoilage, against a raw lot from the app. Stock on hand and the lots on Today then match the cooler after a count, and the write-offs `stock-by-batch` measures get recorded.

## Boundary

- Today no page records a count or a write-off. The operation exists: `adjust_lot` sets a lot's lbs left and keeps one `lot_adjustments` row with the reason `count`, `waste`, `spoilage`, or `other` (`SYSTEM-SPEC.md` §5, "Adjust a lot"). `src/lib/rpc.ts` wraps it as `adjustLot`, and no page calls that wrapper.
- `stock-by-batch` waits on this work for two things. Its lagging measure counts raw lbs written off as spoilage or waste. Its accepted cooler risk holds only while counts bring the ledger back in line with the cooler.
- Every figure comes from the database and shows through `src/lib/format.ts`. Cost and value are never computed outside the engine (SYSTEM-SPEC §11).

## Unresolved questions

- Which page holds it: Receiving, next to each lot, or the Stock by lot section on Today?
- Does it cover finished lots too? `adjust_lot` takes a raw lot only.
- no-allocating-path

## Projection

- One spec under `docs/specs/`, once `intent frame` has shaped it.

## Opportunity

Found while writing the `stock-by-batch` spec on 2026-12-06: the intent's measure and its accepted cooler risk both rest on counts and write-offs that no page can record.

## Source

- Mode: chat-only
- Locator: stock-by-batch-spec-authoring
- Revision: 2026-12-06
- Authority: transferred-to-repository
