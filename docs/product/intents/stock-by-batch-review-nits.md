# Stock by lot leftovers: vendor alignment, the paged-read copies, and other system fonts

- **Status:** Draft
- **Slug:** stock-by-batch-review-nits


## Outcome

"Stock by lot" on Today reads evenly in its card look and on any system font, and the three paged reads share one way to fail. Each item below is fixed or dropped on purpose.

## Boundary

- Vendor alignment: in the card look, a vendor name too long to share a line with "Vendor" drops to the line below. If it then fits on one line, it sits at the left. If it wraps, `text-right` in `WRAPPING_VALUE` (`src/app/home/stock-by-lot.tsx`) sets it flush right. So cards side by side can show vendor names on opposite sides, as at 390 px with 20 px text. The likely fix is to drop `text-right` from `WRAPPING_VALUE`, so a vendor name under its label always starts at the left. No criterion sets this alignment, so the build left it (frontend review, round 1, finding 2, refuted as a consistency preference).
- Paged-read copies: `listStockLots` (`src/lib/home.ts`), `getLotTrace` (`src/lib/trace.ts`), and `listSalesOnBatch` (`src/lib/production.ts`) each wrap `readAllPages` the same way: a page reader that throws on an error or a missing count, then a catch that rewords the error as "<name> failed:". They behave the same today. A later fix to one, such as how a missing count is worded, could miss the other two. The plan chose this shape, so the build kept it (quality review, round 1, finding 3, refuted on authority).
- Other system fonts: the one-line checks run on the macOS system font only. At default spacing a lot number has 3.9 to 6.2 px to spare in its 9rem table cell. A wider font, as on Windows or Android, would wrap it after its hyphen rather than overflow. A raw lot's Value of $10,000,000.00 or more under raised text spacing was not measured either (frontend reviews, rounds 2 and 3, Not checked). This item is a measurement first, and a fix only if it finds a break.
- The coordinating session (meat-ops-69) queued these at the stock-by-batch close-out on 2026-12-07, on the owner's delegation, for the review-nits clean-up to sort.
- What the page does, and every figure, word, and control name, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Which of the three go into the review-nits clean-up, and which are dropped?

## Projection

- Items in the review-nits clean-up pull request, or dropped there.


## Source

- Mode: repo-origin
- Locator: docs/specs/stock-by-batch/notes/verification-ledger.md
- Revision: 44597c5
- Authority: repo-origin
