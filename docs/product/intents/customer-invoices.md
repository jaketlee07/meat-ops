# Make customer invoices with payment terms

- **Slug:** customer-invoices
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Draft
- **Scale:** app
- **Maturity:** brownfield
- **Shaping-reviewed:** 2026-12-06
- **Decomposed:** 2026-12-06 spec

## Outcome

The business owner makes an invoice for a sale to send to the customer, showing the payment terms and the date payment is due. Billing moves into Meat Ops, so no sale's figures are written out a second time.

- **Input (steerable):** the share of sales with a customer, not voided, that get an invoice made in Meat Ops. Today it is 0, since nothing in Meat Ops makes one.
- **Outcome (lagging):** the business bills its customers only from Meat Ops. The proof fails if any customer's bill is still made somewhere else. The owner (the developer) judges it.
- **Guardrail:** saving a sale takes no more presses than today, and every invoice figure matches its sale to the cent: lbs, price per lb, and total.

## Opportunity

The business owner wants to bill each customer for what they took, on clear payment terms, without writing the sale out a second time. The owner's note, as written: "want to generate invoices invoices have payment terms".

- **Functional job:** bill each customer for what they took, with payment terms and a due date, without writing the sale out again.
- **Emotional job:** feel sure every bill matches what shipped, and that no sale goes unbilled.
- **Social job:** be seen by customers as a professional supplier whose bills are right the first time.
- **Struggling moment:** once a sale is saved, Meat Ops holds the figures a bill needs (customer, sale date, product, lbs, and price per lb), but it makes no bill. So the bill and its due date are made somewhere else. How that is done today is not known yet (see Assumptions).

## Product-to-experience handoff

- **Affected journey or surface:** Sales, from a saved sale onward, and the invoice itself, which a customer sees.
- **User outcome and first-success behavior:** the business owner gets the invoice for a sale with a customer and sends it. First success is the first invoice a customer receives with no change made outside Meat Ops.
- **Product mechanism or proof:** the sale's own record (sale number, sale date, customer, product, lbs, and price per lb) with its total from the database. The payment terms set the due date.
- **Evidence for user-visible claims:** the sale figures exist today in `sales`, `sale_items`, and `v_sale_summary` (observed). Since PR #71, payment terms live on each customer and `v_sale_invoice` gives the due date (observed).
- **Constraints, prohibited claims, and material unknowns:** an invoice shows no cost per lb or margin, though `sale_items` and `v_sale_traceability` carry cost beside the price. Every amount shows through `src/lib/format.ts`. The terms, the customer details beyond the name, and what a void does to an invoice are settled for the invoice read of one sale (see Decomposition decisions) and open for saved invoices (see Unresolved questions).

## Boundary

- Today `/invoices` reads vendor invoices coming in and drafts lots from them. Nothing makes an invoice going out.
- Sales already hold the customer (optional), the sale date, and each line's finished lot, lbs, and price per lb (SYSTEM-SPEC §4).
- A sale holds one finished product: `record_sale` takes one product, so a customer order of several products is several sales.
- A customer holds only a name and notes. The app reads customers (`listCustomers` in `src/lib/sales.ts`), and no page adds or edits one.
- Customer quote documents are on the roadmap, outside the MVP (SYSTEM-SPEC §10).
- Amounts on an invoice come from the database and show through `src/lib/format.ts`.
- Real customer names, prices, and invoices stay out of git and GitHub. Test and demo data are made up (AGENTS.md hard rule 8).
- Outside this bet: tracking paid and unpaid invoices and flagging overdue ones. The owner chose on 2026-12-06 to leave that for a later feature.
- The invoice is a printable page, and the browser's own Print or Save as PDF makes the file. The owner chose this on 2026-12-06 over a PDF made by the app (a new library) and email (a new path out of the app).

## Unresolved questions

- Payment terms: settled for the read of one sale as whole days on each customer (owner decision 1 under Decomposition decisions). Open for saved invoices: may an invoice carry terms other than its customer's?
- Customer details: settled for the read as the name only (owner decision 6). Open for saved invoices: does a real customer's bill need an address or email, which a customer does not hold today?
- Open for saved invoices: can one invoice cover several sales?
- Voids: settled for the read, where a voided sale's invoice still opens, marked Void (owner decision 4). Open for saved invoices: what happens to a sent invoice when its sale is voided?
- no-allocating-path

## Projection

- One spec under `docs/specs/`.

## Assumptions

- Riskiest: the business sells to customers on payment terms and makes their bills outside Meat Ops today, writing each sale's figures out again. If billing lives in an accounting tool that also keeps the books, billing may never move into Meat Ops. Unverified: on 2026-12-06 the owner did not yet know how billing is done, so this carries lowered confidence. The owner named it the riskiest on 2026-12-06.
- One invoice per sale fits how customers buy. A customer who orders several products makes several sales today, and may expect one bill for them.
- A bill needs no more about a customer than Meat Ops can hold or add. Today a customer is a name and notes.
- An invoice adds no cost, price, or margin math. It shows figures the database already holds (SYSTEM-SPEC §11).
- The business owner would send an invoice as Meat Ops makes it, with no edit in another tool.
- **Knowledge surface:** the in-repo doc set: `SYSTEM-SPEC.md` (§3 users and jobs, §4 sales and customers, §10 MVP scope, §11 boundaries), `supabase/migrations/` and `src/lib/sales.ts` for what a sale and a customer hold, and the open intents in `docs/product/intents/` for in-flight work. None of those intents bills customers or tracks payment. No internal retrieval tool was detected.

## De-risk

- **Door:** one-way. An invoice sent to a customer cannot be pulled back, and its number and amounts become a record that both the business and the customer keep.
- **Approach:** prototype-led, the owner's choice on 2026-12-06 in place of the one-way default (validate-first). The owner needs a demo to show the business owner, and adjusts the feature after the demo. The demo runs on made-up data and sends no invoice, so it can be changed or removed freely. The one-way step is a real invoice reaching a real customer.
- **Test target:** the business bills customers on payment terms today, and makes each bill outside Meat Ops by writing the sale out again.
- **What would have to be true:**
  - At least one customer pays after delivery, on terms.
  - Each of their bills is made by hand, in a spreadsheet, or in a document template, by writing the sale out again.
  - The tool that makes the bills does not also record payments or keep the books, so billing can leave it.
- **Kill condition (predeclared 2026-12-06, before the answers):**
  - The bet survives if at least one customer pays after delivery on terms, and their bills are made by hand, in a spreadsheet, or in a document template by writing the sale out.
  - The bet dies if every sale is paid at delivery and no customer gets a bill. The job does not exist.
  - The bet dies if bills come from an accounting tool that also records payments or keeps the books, such as QuickBooks. Billing from Meat Ops would split the books across two places, so the intent is reframed toward getting each sale into that tool.
  - If a fact is not known, there is no verdict, and the bet waits.
- **Probe:** the owner asks the business owner the three facts at the demo. The business owner supplies facts and reactions, and the owner decides the verdict and every change.
- **Verdict:** none yet. It is taken at the demo, against the line above.
- **Owner's choice (2026-12-06):** build the demo now, before the verdict. This is an accepted risk: if the line trips at the demo, the work built so far is reframed or dropped.

```
validation_hook:
  assumption: the business bills customers on payment terms today, and makes each bill outside Meat Ops by writing the sale out again, in a tool that does not also record payments or keep the books.
  kill_condition: every sale is paid at delivery with no bill, or bills come from an accounting tool that also records payments or keeps the books.
  activity: the demo with the business owner, on made-up data. Ask whether any customer pays after delivery, how each bill is made today, and whether that tool also records payments or keeps the books.
```

## Decomposition

- **`sale-invoice` (spec, shipped in PR #71, merged 2026-12-07):** for a sale with a customer, the owner opens a printable invoice that shows the sale number, sale date, customer, product, lbs, price per lb, total, the customer's payment terms, and the due date. The browser's Print or Save as PDF makes the file. It runs on made-up data for the demo, where the three de-risk facts are asked.
- **Saved invoices (cut after the demo verdict, not yet a spec):** an invoice, once made, keeps its own number, terms, and due date, and one invoice can cover several sales of one customer. It is cut before the first real invoice reaches a real customer, or sooner if the demo shows customers want one bill for several sales. Until then an invoice is a read of its sale, so renaming a customer or changing their terms changes what an older sale's invoice shows; saved invoices remove that. Before the first real invoice goes out, this work also settles four print checks from the `sale-invoice` build:
  - A printed or saved invoice shows no app title or app address. Chrome's "Headers and footers" option stamps both in the margins, which a page-text check cannot see, so prove it with a print preview or a PDF check (implementation security review, round 1).
  - The invoice page has a title that names the invoice, since Chrome offers the page title as the saved PDF's file name (implementation frontend review, round 1). Since spec:review-nits-2026-12 the page's title is "Invoice - Meat Ops", and every page's is its heading and " - Meat Ops"; a title that names the invoice stays open here.
  - The printed card fills the page width; on Letter it keeps its screen width, about half the page (the delegated print check, 2026-12-06).
  - The page's light gray stays out of the printout when Chrome's "Background graphics" is on; it is off by default (the same check).

### Decomposition decisions

- The cut follows the shape the owner agreed on 2026-12-06 in an `architect-design` concept (kept in chat, no file). First comes an invoice read from one sale: a database view, terms on the customer, and a printable page. Saved invoices come second. The view of one sale is cheap to change after the demo, and saved invoices lock in what was sent, which real use needs.
- Only `sale-invoice` is cut now. Saved invoices depend on the de-risk verdict and on what the demo shows, so cutting them now would settle numbering, grouping, and voids before anyone has tested them.
- The cut comes before the de-risk verdict, by the owner's choice (see De-risk). If the kill line trips at the demo, `sale-invoice` is reframed or dropped, and saved invoices are not cut.
- The owner's choices for `sale-invoice`, made by jaketlee07 in chat on 2026-12-06, each over the option named. Saved invoices start from them:
  1. Payment terms are whole days on each customer, 0 meaning due on receipt, set by the seed for the demo. Over a picker on Sales, which adds an app write to `customers`, and over a fixed list of terms, which needs a migration for each new term.
  2. The business's name, address, and phone live in one database record, made up in the seed and real only on the hosted record, entered outside git. Over values in `.env`, which every machine and the tests would each set, and over leaving them off the demo.
  3. Operators and `service_role` may insert and update that record through the Data API and never delete it, as with customers. Over allowing only direct database work.
  4. Only a sale with a customer offers an invoice, and a voided sale's invoice still opens, marked Void. Over offering no invoice for a voided sale, and over an invoice for every sale billed to "Cash sale". No reason was given beyond the choice.
  5. The demo runs on stack A on this Mac with the seed. Over the hosted app now, which needs approval under `AGENTS.md` hard rule 7.
  6. "Bill to" shows the customer's name only; customer notes are internal and never shown. Over name and notes.
  7. An address with no invoice shows a plain message with a link back to Sales, inside the app shell. Over the framework's not-found page, which shows outside the app's look.
  8. With no business details set, the page shows a notice and no invoice or print button, so an invoice never goes out without a seller. Over an invoice with no seller.
  9. A stored price per lb with more than 2 decimal places shows rounded to the cent, as Sales shows it, while the total stays exact. Over showing every stored place.
- An invoice is a read of one sale, not a saved record, because the demo sends no real invoice, so nothing has to stay fixed once printed. Saved invoices first would have cost two tables, a write function, and a void rule before the demo. The accepted cost is the one under Saved invoices above.

### Delivery contract: `sale-invoice`

- **Role:** delivery contract for `new-spec`: one feature that ships and tests on its own.
- **Outcome:** the first item under Decomposition.
- **Success measures:** the demo runs, and the owner takes the de-risk verdict there against the predeclared line. Saving a sale takes no more presses than today. Every invoice figure matches its sale to the cent.
- **Boundaries:** the intent's Boundary and its handoff constraints hold. The cut adds three:
  - The lines, the total (lbs times price per lb), and the due date (sale date plus the customer's terms) come from a new database view that follows the view rules in `docs/architecture/overview.md` (Access model). The page rounds them through `src/lib/format.ts`.
  - Payment terms live on the customer, which is master data. `sales`, `sale_items`, `record_sale`, and `void_sale` stay as they are.
  - No new dependency and no new outbound call.
- **Non-goals, beyond the Boundary's:** saved invoices, invoice numbers apart from sale numbers, one invoice for several sales, a PDF made by the server, and email.
- **Dependencies:** none outside this repository. It reads the sales and customers that exist today.
- **Design context:** the `architect-design` concept agreed on 2026-12-06, kept in chat only. The alternative it set aside for now is saved invoices first, which costs two tables, a write function, and a void rule before the demo.
- **Delivery questions:**
  - Are terms a number of days (Net N), or a pick from a fixed list? Settled by owner decision 1.
  - How are a customer's terms set: by seed data for the demo, or by a small edit on a customer? No page edits customers today. Settled by owner decision 1.
  - Where do the business's own name and address on the invoice come from? Real details cannot sit in a tracked file (AGENTS.md hard rule 8). Settled by owner decisions 2 and 3.
  - What does the invoice of a voided sale show, and what does a sale with no customer offer? Settled by owner decision 4.
  - Where does the demo run: the app on this Mac with seed data, or the hosted app? A migration on the hosted project needs the owner's approval (AGENTS.md hard rule 7). Settled by owner decision 5.
- **Provenance:** intent `customer-invoices`, from owner notes pasted in chat (revision 2026-12-06, authority transferred to the repository).

## Source

- Mode: chat-only
- Locator: owner-notes-pasted-in-chat
- Revision: 2026-12-06
- Authority: transferred-to-repository
