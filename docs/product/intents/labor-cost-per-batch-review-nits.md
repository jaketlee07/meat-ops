# Labor cost leftovers: a long Cost per finished lb splits inside "/lb"

- **Status:** Draft
- **Slug:** labor-cost-per-batch-review-nits


## Outcome

On `/production`, every batch's Cost per finished lb shows its "/lb" whole, in the Recent batches table and in its cards, at every width and text size the look checks use.

## Boundary

- Split figure: with a long crew batch, the Cost per finished lb figure (such as $648,688.3247/lb) breaks inside "/lb" in the Recent batches table at 1280 px with 16 px text, and in the batch cards at 1024 px with 20 px text. The labor-cost-per-batch build's round 1 frontend review saw it in its captures and left it out of scope: that build did not change the column, and its AC-0023 covers only the Crew and Crew labor texts (`docs/specs/labor-cost-per-batch/notes/verification-ledger.md`).
- Only stress values reach that width; no one has measured how short a figure still splits.
- The coordinating session (meat-ops-69) queued it at the labor-cost-per-batch close-out on 2026-12-07, on the owner's delegation.
- What the page does, and every figure, word, and control name, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Should the figure keep "/lb" whole by dropping the whole unit under its number, as other figure columns may, or by widening the column?

## Projection

- A small spec of its own, or a task in the next spec that touches the Recent batches layout.


## Source

- Mode: repo-origin
- Locator: docs/specs/labor-cost-per-batch/notes/verification-ledger.md
- Revision: f413233
- Authority: repo-origin
