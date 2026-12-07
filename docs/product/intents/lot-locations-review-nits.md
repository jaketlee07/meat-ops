# Lot locations leftovers: dialogs during a refresh, focus after a refresh, and a test title

- **Status:** Draft
- **Slug:** lot-locations-review-nits


## Outcome

A dialog opened while its page still refreshes after a save works normally and shows current figures, focus never falls to the page body when Today's refresh removes what holds it, and each test title says only what its test checks. Each item below is fixed or dropped on purpose.

## Boundary

- The per-row dialogs during a refresh. Probe first: only a fault the probe shows becomes a fix.
  - What lot-locations found: Next.js keeps a server action's transition pending until the page's refresh after it lands, and that refresh can land well after the action's result. The Move dialog read that pending flag, so a dialog opened in the gap showed "Saving…" and ignored Escape and Cancel. Its guards now follow the move itself (the `lot-locations` ledger, "Final full run 1 and the refresh gap").
  - Not probed: five per-row dialogs guard on their own transition's pending flag: `src/app/receiving/adjust-dialog.tsx`, `src/app/receiving/correct-dialog.tsx`, `src/app/receiving/void-dialog.tsx`, `src/app/sales/void-dialog.tsx`, and `src/app/production/reverse-control.tsx`. Whether reopening one row's dialog while that row's refresh is still on its way shows "Saving…" or refuses Escape is unknown (the same ledger, review round 6, Nit 3).
  - The probe: hold the page's refresh with a table lock, as `holdTodayRefresh` in `test/e2e/lot-locations.spec.ts` (line 122) does, then reopen the same row's dialog and press Escape.
  - The Move dialog's own case: reopened for the lot just moved while Today still refreshes, it shows the location as the page loaded it ("Last recorded at", `src/app/move/move-area.tsx`, line 250) and can offer the lot's new location. A move there gets the engine's refusal and "Reload to see the latest stock." AC-0037 accepts that answer, so the finding was refuted on authority, not as wrong (the same ledger, review round 6, frontend Nit 2, `6-adjudication-frontend-nit-2.md`).
- Focus after Today's refresh removes what holds it. Both cases were read from the code, not measured.
  - An emptied Stock by lot. If the refresh leaves no lot in Stock by lot while a Move dialog is open, `src/app/home/stock-by-lot.tsx` shows its empty text in place of `MoveArea`, which takes the open dialog with it. `closed()` never runs, so focus falls to the page body (the same ledger, review round 8, the frontend reviewer's Not checked notes).
  - A removed Move button. `closed()` (`src/app/move/move-area.tsx`, line 136) checks only at close that the button that opened the dialog is still in the page. If the refresh removes that button just after the dialog closes, or removes a Move button reached by Tab alone, focus falls to the page body. No criterion asks for that recovery, so the finding was refuted on authority, not as wrong (the same ledger, review round 7, frontend Nit 1, `7-adjudication-frontend-nit-1.md`).
- A test title. The title "AC-0036: its Move is taken: Saving… shows, and the move's status line follows once the refresh lands" (`test/e2e/lot-locations.spec.ts`, line 429) says the status line comes after the refresh. The test reads the status line only after it releases the hold, so it passes whichever comes first. The fix is wording: the title says only what the test checks (the round 7 frontend reviewer's Not checked notes).
- The coordinating session (meat-ops-69) queued these at the lot-locations close-out on 2026-12-07, on the owner's delegation, for the next review-nits clean-up to sort. The current clean-up's cut is fixed.
- Beyond these items, what each page does, and every figure, word, and control name, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Does the probe find the fault in any of the five dialogs?
- Which items go into the next review-nits clean-up, and which are dropped?

## Projection

- Items in the next review-nits clean-up pull request, or dropped there.


## Source

- Mode: repo-origin
- Locator: docs/specs/lot-locations/notes/verification-ledger.md
- Revision: 825d3ef
- Authority: repo-origin
