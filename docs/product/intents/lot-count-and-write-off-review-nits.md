# Adjust leftovers: stale Escape notes, the number rule, unchecked dialogs, and a narrow card

- **Status:** Fulfilled
- **Slug:** lot-count-and-write-off-review-nits


## Outcome

The dialogs' comments and tests say what Chromium does on Escape during a save, the shared number rule checks a long entry in steady time, and the two layout gaps found while building Adjust are fixed or dropped on purpose.

## Boundary

- Stale "third Escape" notes. With a save waiting, Chromium keeps a dialog open after the first Escape and closes it on a second Escape in a row (the `lot-count-and-write-off` ledger, Escape probes and Amendment, 2026-12-07). Six places still say a third Escape closes it, or press Escape three times: Settled in PR #85: review-nits-2026-12 AC-0001.
  - `src/app/receiving/correct-dialog.tsx` lines 147 to 148 and line 195 (comments);
  - `src/app/production/reverse-control.tsx` lines 143 to 144 (comment);
  - `test/e2e/reverse.spec.ts`: the AC-0131 test title at line 378 and its three-Escape loop at line 389;
  - `test/e2e/correct.spec.ts`: the test titles at lines 478 and 508, the comment at line 491, and the three-Escape loops at lines 492 and 521.
  Their tests pass, since the second of the three presses closes the dialog. The fix is wording, and two presses in each loop; criterion IDs and what each test checks stay.
- The number rule. `NUMBER_TEXT` in `src/lib/number-text.ts` (`/^(\d+\.?\d*|\.\d+)$/`) backtracks on a long run of digits that ends in another character: the security reviewer measured 625 ms for 40,000 digits and a letter. `next.config.ts` lets a server action's body reach 5 MB. Every number field shares the rule, and only a signed-in operator reaches it (security review, round 1, Nit 2). Settled in PR #85: review-nits-2026-12 AC-0005 and AC-0006 (a linear rule that gives the old rule's answer on every string of up to six characters).
- Dialogs with no reopen path. Three dialogs keep their "Escape must not hide a save that is already on its way" comment but have no way to show the dialog again if a second Escape closes it mid-save: `src/app/sales/void-dialog.tsx` line 132, `src/app/receiving/void-dialog.tsx` line 132, and `src/app/production/check-step.tsx` line 54. How each behaves then is not checked (adversarial review, round 3). This item is a check first, and a fix only if it finds a dialog that hides a save. Settled in PR #85: review-nits-2026-12 AC-0002 to AC-0004 and AC-0033 to AC-0038, which test each dialog after two Escapes while its save waits; every test passed on the base, so no reopen path was added.
- A narrow card. At 1280 px with 32 px text, the "Stock and prices" card on `/receiving` is so narrow that a product name wraps one letter per line (seen in a round 2 capture). The Adjust work did not change that card. Settled in PR #85: review-nits-2026-12 AC-0008 and AC-0009 (the card's two columns switch on its own width).
- The coordinating session (meat-ops-69) queued these at the lot-count-and-write-off close-out on 2026-12-07, on the owner's delegation, for the review-nits clean-up to sort.
- What each page does, and every figure, word, and control name, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Which of the four go into the review-nits clean-up, and which are dropped? Settled: all four went into review-nits-2026-12 (PR #85).

## Projection

- Items in the review-nits clean-up pull request, or dropped there.


## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #85, merged as `7f9a7f0` on 2026-12-07 (America/Chicago); `docs/specs/review-nits-2026-12/spec.md`, Shipped, whose Intent closeout row names this intent; its verification ledger's red checks, full runs, three build review rounds, and close-out section.
- **Still open after closure:** none.
- **Follow-ons:** none.

## Source

- Mode: repo-origin
- Locator: docs/specs/lot-count-and-write-off/notes/verification-ledger.md
- Revision: 36da579
- Authority: repo-origin
