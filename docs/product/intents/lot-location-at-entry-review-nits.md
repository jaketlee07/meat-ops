# Lot location at entry leftovers: shared test helpers, two stronger checks, a refusal log line, and a card width test

- **Status:** Draft
- **Slug:** lot-location-at-entry-review-nits


## Outcome

The location suites share one lock-wait helper and one layout measurement, the checks behind AC-0004 and the long-name criteria catch what they now miss, and a developer can tell the app's own unknown-location refusal from the engine's in the server log. Each item below is fixed or dropped on purpose.

## Boundary

- One lock-wait helper. `test/db.ts` (line 696) exports `relationsHeldWhileWaiting`, and `test/batch-reversal.test.ts` (line 450) and `test/lot-moves.test.ts` (line 533) each keep a local copy that differs only in which pool it uses. A fix to how a wait is detected reaches one copy and misses the others until the two suites import the shared one. It is the spec's first follow-on (the `lot-location-at-entry` ledger, review round 1, quality Nit 6).
- One layout measurement for the three location browser specs: `measure` in `test/e2e/lot-locations.spec.ts` (line 618), `measureValues` in `test/e2e/trace-locations.spec.ts` (line 152), and `measure` in `test/e2e/lot-location-at-entry.spec.ts` (line 81) each measure a wrapped value their own way. It is the spec's second follow-on (the same ledger, review round 1, quality Nit 5, split by the finding adjudicator). Two gaps ride along, both read from the code, not measured:
  - Only the new file checks the viewport (line 92), which a modal dialog in the top layer needs, since running past the edge cuts it off without a page scroll. Whether the two older helpers measure anything inside a dialog was not checked (review round 3, the quality engineer's Not checked notes).
  - None of the three checks vertical clipping, such as a line clamp (review round 2, the adversarial reviewer's Not checked notes).
- AC-0004's row comparison. `rowsWithoutGenerated` in `test/lot-location-at-entry.test.ts` (line 220) leaves out every foreign key column outside `vendors`, `products`, and `customers`, so a save with a location that linked a draft line to another line's lot would still pass. AC-0004's own text leaves out "any column that holds another row's generated id", so the finding was refuted on authority, not as wrong (review round 1, quality Nit 4, `1-finding-adjudicator-raw.md`).
- A log line for the app's own unknown-location refusal. When the engine refuses an unknown location, the save logs it through `saveFailed`. When the app refuses one first, it logs nothing (`src/app/receiving/save-receipt.ts` line 151, `src/app/production/save-batch.ts` line 117, `src/app/invoices/save-draft.ts` line 259). That refusal fires only on a forged post or a list that disagrees with the engine, and a developer cannot see it in the log. No rule asks the app's own refusals to log, and none of these saves' other refusals do, so the finding was refuted on authority, not as wrong (the same round, quality Nit 8). A fix would go in the shared `postedLocation` check's callers, without the posted value.
- A width test for the invoice result's Location card. `src/app/invoices/saved-result.tsx` (line 25) puts the card in the lot cards' grid, so at 1280 and 1440 px it takes one lot card's width. No browser test pins that: the saved-receipts layout tests (`test/e2e/look-menu-invoices-ask-alerts.spec.ts`, line 795) save with no location, and the long-name tests check only that the name stays inside its boxes. If the card spanned both columns again, every test would still pass (review round 2, the frontend reviewer's Not checked notes).
- The coordinating session (meat-ops-69) queued these at the `lot-location-at-entry` close-out on 2026-12-07, on the owner's delegation, for the next review-nits clean-up to sort. Review reports are in the build folder's ignored `.context/reviews/lle-build/` until 2027-01-06.
- Beyond these items, what each page does, and every figure, word, and control name, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Do the two older measurement helpers measure any value inside a modal dialog?
- Which items go into the next review-nits clean-up, and which are dropped?

## Projection

- Items in the next review-nits clean-up pull request, or dropped there.


## Source

- Mode: repo-origin
- Locator: docs/specs/lot-location-at-entry/notes/verification-ledger.md
- Revision: 020ea90
- Authority: repo-origin
