# Sale invoice leftovers: menu marking, Invoice link names, row height, and page titles

- **Status:** Draft
- **Slug:** sale-invoice-review-nits


## Outcome

The invoice page and the Recent sales list read as clearly to a screen reader and as evenly on screen as the rest of the app. Each item below is fixed or dropped on purpose.

## Boundary

- Menu marking on a child page: the invoice page (`/sales/<sale id>/invoice`) passes `current="sales"`, so the menu's Sales link carries `aria-current="page"` though it is not the page shown. `/reports` will do the same with Today once PR #74 merges, which its AC-0021 requires. The likely fix is `aria-current="true"` on a parent link, with the same visual mark. The shell's tests that pin `aria-current="page"` on each menu page (`home.spec.ts`, `alerts.spec.ts`, `ask.spec.ts`, `invoices.spec.ts`) must keep passing, and AC-0021 of `stock-reports` would need an amendment. Seen by the stock-reports build's frontend review, round 1. The coordinating session (meat-ops-69) asked on 2026-12-07 for one item covering every page that marks a parent link.
- Invoice link names: every Recent sales "Invoice" link has the same name, while the Void button beside it is named "Void sale S-7001". WCAG 2.4.4 passes, because each link sits in its sale's row, and the sale-invoice spec's AC-0018 names the link "Invoice". A per-sale name such as "Invoice for sale S-7001" would need that criterion amended. Declined, not deferred, by the sale-invoice build (frontend review, round 1, advisory 5).
- Row height: in the Recent sales table layout, a row with a customer is about a third taller (about 100 px against 76 px at 1280 px), because the 5rem actions column stacks the Invoice link over Void or Voided. Widening the column would re-derive the 40rem `sale-table` threshold in `globals.css`. The build kept the stack and fixed the comment (frontend review, round 1, advisory 2).
- Page titles: every page shares the title "Meat Ops" (WCAG 2.4.2 Page Titled), from before the invoice. The invoice page's own title belongs to the saved-invoices work (`docs/product/intents/customer-invoices.md`, Decomposition); this item covers the rest of the app.
- The coordinating session (meat-ops-69) queued these at the sale-invoice close-out on 2026-12-07, on the owner's delegation, for the review-nits clean-up to sort in or out.
- What each page does, and every figure, word, and control name not named above, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Which of the four go into the review-nits clean-up, and which are dropped?

## Projection

- Items in the review-nits clean-up pull request, or dropped there.


## Source

- Mode: repo-origin
- Locator: docs/specs/sale-invoice/notes/verification-ledger.md
- Revision: 8e534b0
- Authority: repo-origin
