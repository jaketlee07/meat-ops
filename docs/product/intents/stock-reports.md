# Get reports on stock from the Today page

- **Slug:** stock-reports
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Draft

## Outcome

From the Today page, the business owner gets reports on the business, and sees the highest and lowest range of a product.

## Boundary

- Today the Today page (`src/app/page.tsx`, with its parts in `src/app/home/`) shows lbs on hand per product, total stock value from `v_stock_value`, open alerts, and the day's receipts, batches, and sales. Nothing makes a report, prints one, or downloads a file.
- Every figure comes from the database and shows through `src/lib/format.ts`. Cost and value are never computed outside the engine (SYSTEM-SPEC §11).
- Which lots and batches make up stock on hand belongs to `stock-by-batch`.

## Unresolved questions

- Which reports, over what period, and in what form: on screen, printed, or a file to download?
- What does the note "see highest and lowest range of product" mean: price, cost paid, or stock level?
- no-allocating-path

## Projection

- One spec under `docs/specs/`, once `intent frame` has named the reports.

## Opportunity

The owner's notes, as written: "get reports on overview" and "see highest and lowest range of product".


## Source

- Mode: chat-only
- Locator: owner-notes-pasted-in-chat
- Revision: 2026-12-06
- Authority: transferred-to-repository
