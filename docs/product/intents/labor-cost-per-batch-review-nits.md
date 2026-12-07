# Labor cost leftovers: a long Cost per finished lb splits inside "/lb"

- **Status:** Fulfilled
- **Slug:** labor-cost-per-batch-review-nits


## Outcome

On `/production`, every batch's Cost per finished lb shows its "/lb" whole, in the Recent batches table and in its cards, at every width and text size the look checks use.

## Boundary

- Split figure: with a long crew batch, the Cost per finished lb figure (such as $648,688.3247/lb) breaks inside "/lb" in the Recent batches table at 1280 px with 16 px text, and in the batch cards at 1024 px with 20 px text. The labor-cost-per-batch build's round 1 frontend review saw it in its captures and left it out of scope: that build did not change the column, and its AC-0023 covers only the Crew and Crew labor texts (`docs/specs/labor-cost-per-batch/notes/verification-ledger.md`). Settled in PR #85: review-nits-2026-12 AC-0007 ("/lb" is one piece that may start a new line, at 390, 1024, and 1280 px with 16 px and 20 px text).
- Only stress values reach that width; no one has measured how short a figure still splits. Moot after PR #85: "/lb" no longer splits at any length.
- The coordinating session (meat-ops-69) queued it at the labor-cost-per-batch close-out on 2026-12-07, on the owner's delegation.
- What the page does, and every figure, word, and control name, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Should the figure keep "/lb" whole by dropping the whole unit under its number, as other figure columns may, or by widening the column? Settled in PR #85: "/lb" stays one piece and the line breaks before it, so the column keeps its width.

## Projection

- A small spec of its own, or a task in the next spec that touches the Recent batches layout.


## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #85, merged as `7f9a7f0` on 2026-12-07 (America/Chicago); `docs/specs/review-nits-2026-12/spec.md`, Shipped, whose Intent closeout row names this intent; its verification ledger's red checks, full runs, three build review rounds, and close-out section.
- **Still open after closure:** none.
- **Follow-ons:** `sale-invoice-review-nits` holds an unmeasured point: how a screen reader reads the "/lb" piece.

## Source

- Mode: repo-origin
- Locator: docs/specs/labor-cost-per-batch/notes/verification-ledger.md
- Revision: f413233
- Authority: repo-origin
