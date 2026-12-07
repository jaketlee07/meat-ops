# Reports leftovers: the error-view test note and a fourth paged read

- **Status:** Draft
- **Slug:** stock-reports-review-nits


## Outcome

The overview's test notes name every page whose error view a browser test checks by refusing a read, and the paged-read item in `stock-by-batch-review-nits` counts every read that wraps `readAllPages` alike. Each item below is fixed or dropped on purpose.

## Boundary

- The error-view sentence. The `test/e2e/` row of `docs/architecture/overview.md` says `home.spec.ts` fails a read on `/` by revoking a grant, "while the other pages' error views rest on the recorded run of 2026-11-04". Two more browser tests do the same:
  - `test/e2e/reports.spec.ts`, the AC-0032 test at line 244, revokes EXECUTE on `raw_cost_report` and checks the error view headed "Reports";
  - `test/e2e/sale-invoice.spec.ts`, the AC-0041 test at line 307, revokes a read of the sale or of the business details and checks the Sales error view.
  The sentence was already wrong on `main` before PR #74, because of the sale-invoice test (delta review of the stock-reports rebase, Nit 3). The fix is wording: the sentence names each page whose error view a browser test checks this way.
- A fourth paged read. `docs/product/intents/stock-by-batch-review-nits.md` says three reads wrap `readAllPages` the same way: `listStockLots`, `getLotTrace`, and `listSalesOnBatch`. `getRawCostReport` in `src/lib/reports.ts` (line 118) has the same shape: a page reader that throws on an error or a missing count, then a catch that rewords the error as "getRawCostReport failed:" (the same review, Nit 4). Whatever the clean-up does with that item covers this read too.
- The coordinating session (meat-ops-69) queued these at the stock-reports close-out on 2026-12-07, on the owner's delegation, for the review-nits clean-up to sort.
- A stale label. `test/e2e/reports.spec.ts` line 60, the comment over `expectTodayMarked`, still cites stock-reports AC-0021, though the helper now checks `aria-current="true"` (review-nits-2026-12 AC-0013, which supersedes it). That spec's AC-0032 barred a comment-only edit (adversarial review, round 1, Nit 1).
- A stale count. The `src/app/` row of `docs/architecture/overview.md` says "All eleven pages, the ten in the menu and the invoice page, share the shell", which leaves out `/reports`, which uses `PageShell` too (the same review, Not checked).
- The review-nits-2026-12 close-out queued these two on 2026-12-07, on the coordinating session's (meat-ops-69) choice on the owner's delegation.
- What each page does, and every figure, word, and control name, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Which of these go into a later review-nits clean-up, and which are dropped? review-nits-2026-12 (PR #85) took none of them.

## Projection

- Items in the review-nits clean-up pull request, or dropped there.


## Source

- Mode: repo-origin
- Locator: docs/specs/stock-reports/notes/verification-ledger.md
- Revision: 13066af
- Authority: repo-origin
