# Sale invoice leftovers: menu marking, Invoice link names, row height, and page titles

- **Status:** Draft
- **Slug:** sale-invoice-review-nits


## Outcome

The invoice page and the Recent sales list read as clearly to a screen reader and as evenly on screen as the rest of the app. Each item below is fixed or dropped on purpose.

## Boundary

- Menu marking on a child page: the invoice page (`/sales/<sale id>/invoice`) passes `current="sales"`, so the menu's Sales link carries `aria-current="page"` though it is not the page shown. `/reports` will do the same with Today once PR #74 merges, which its AC-0021 requires. The likely fix is `aria-current="true"` on a parent link, with the same visual mark. The shell's tests that pin `aria-current="page"` on each menu page (`home.spec.ts`, `alerts.spec.ts`, `ask.spec.ts`, `invoices.spec.ts`) must keep passing, and AC-0021 of `stock-reports` would need an amendment. Seen by the stock-reports build's frontend review, round 1. The coordinating session (meat-ops-69) asked on 2026-12-07 for one item covering every page that marks a parent link. Settled in PR #85: review-nits-2026-12 AC-0012 to AC-0016: a page under a menu entry marks it with `aria-current="true"`, drawn as the current page's link is.
- Invoice link names: every Recent sales "Invoice" link has the same name, while the Void button beside it is named "Void sale S-7001". WCAG 2.4.4 passes, because each link sits in its sale's row, and the sale-invoice spec's AC-0018 names the link "Invoice". A per-sale name such as "Invoice for sale S-7001" would need that criterion amended. Declined, not deferred, by the sale-invoice build (frontend review, round 1, advisory 5). Dropped: the coordinating session (meat-ops-69), on the owner's delegation, left it out of the review-nits-2026-12 cut on 2026-12-07.
- Row height: in the Recent sales table layout, a row with a customer is about a third taller (about 100 px against 76 px at 1280 px), because the 5rem actions column stacks the Invoice link over Void or Voided. Widening the column would re-derive the 40rem `sale-table` threshold in `globals.css`. The build kept the stack and fixed the comment (frontend review, round 1, advisory 2).
- Page titles: every page shares the title "Meat Ops" (WCAG 2.4.2 Page Titled), from before the invoice. The invoice page's own title belongs to the saved-invoices work (`docs/product/intents/customer-invoices.md`, Decomposition); this item covers the rest of the app. Settled in PR #85: review-nits-2026-12 AC-0017, AC-0018, and AC-0040: every page and view is titled with its heading and " - Meat Ops", and every head names the installed app "Meat Ops".
- The coordinating session (meat-ops-69) queued these at the sale-invoice close-out on 2026-12-07, on the owner's delegation, for the review-nits clean-up to sort in or out.
- Screen reader, reported and not measured (the review-nits-2026-12 frontend review, round 1): Next.js's route announcer reads `document.title` when it changes on a client navigation. Before PR #85 every title was "Meat Ops", so it never spoke; now it reads each page's title. No one has checked it with VoiceOver or NVDA.
- Screen reader, reported and not measured (the same review): Recent batches draws "/lb" as its own inline-block piece (`src/app/production/recent-batches.tsx`). No one has checked whether VoiceOver or NVDA reads the cost as one figure.
- The review-nits-2026-12 close-out added the two bullets above on 2026-12-07, on the coordinating session's (meat-ops-69) choice on the owner's delegation.
- What each page does, and every figure, word, and control name not named above, stays the same.

## Owner

- jaketlee07

## Unresolved questions

- Which of the four go into the review-nits clean-up, and which are dropped? Settled: the menu marking and page titles went into review-nits-2026-12 (PR #85), the Invoice link names were dropped, and the row height stays open.

## Projection

- Items in the review-nits clean-up pull request, or dropped there.


## Source

- Mode: repo-origin
- Locator: docs/specs/sale-invoice/notes/verification-ledger.md
- Revision: 8e534b0
- Authority: repo-origin
