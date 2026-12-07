# See the lowest and highest cost paid for each raw product over a period

- **Slug:** stock-reports
- **Level:** feature
- **Owner:** jaketlee07
- **Status:** Fulfilled
- **Scale:** app
- **Maturity:** brownfield
- **Related intents:** intent:stock-by-batch, intent:lot-count-and-write-off
- **Shaping-reviewed:** 2026-12-06
- **De-risked:** 2026-12-06
- **Decomposed:** 2026-12-06 spec

## Outcome

For a period they choose, the business owner sees how many lbs of each raw product came in and the lowest and highest cost per lb they paid for it, with the vendor and received date of each. The page is a report linked from the Today page, and it prints. They then buy with that range in mind: they question a price near the top of it, or go back to the vendor who sold at the bottom.

- **Input (steerable):** the steps it takes to see the lowest and highest cost paid for a raw product over a period, with who sold it. Today that takes Receiving's Recent receipts, which list one product's receipts newest first, 10 to a page, with a date search for a single day. The owner reads each lot's cost by eye and keeps the low and the high in their head. When done it takes one page, Reports, opened from Today, with one period choice.
- **Outcome (lagging):** buying moves toward the low end of each product's range. From the day the real data loads, the owner (the developer) tracks, per raw product per month, how far the lbs-weighted average cost paid sits above the lowest cost paid that month. They judge the trend at 90 days. The proof fails if that gap grows. Market prices move both ends of the range, so this is a trend to read, not a target. There is no before-and-after: the business owner is not using the app yet, so no earlier receipts exist to compare with. The owner (the developer) also checks it by hand: from Reports alone, they name the vendor who sold a given raw product cheapest in a given month, and that cost. The proof fails if they still need Receiving to find it.
- **Guardrail:** per raw product, the lbs received on the report equal the sum of that period's receipts' current weights, voided receipts left out. The lowest and the highest cost on the report are each one receipt's current cost per lb, so a correction shows, and the average paid is worked out in the database from the same receipts' current weights and costs. The Today page keeps every section it shows today. Every figure comes from the database and shows through `src/lib/format.ts`. The browser suite's contrast, axe, and focus checks and the golden costing suite stay green.

## Opportunity

The business owner buys raw meat at prices that move from load to load and vendor to vendor. They want to know what a product has cost them lately before they agree to the next price. The owner's notes, as written: "get reports on overview" and "see highest and lowest range of product".

- **Functional job:** know, for each raw product over a recent period, the lowest and highest cost per lb paid and who charged each, to judge a vendor's price before agreeing to it.
- **Emotional job:** feel sure when buying, never caught paying far more than last time without noticing.
- **Social job:** be seen by vendors as a buyer who knows their own buying history.
- **Struggling moment:** a vendor quotes a price, and the owner wants to know how it compares with the last month of receipts. Today shows only today's entries. Receiving lists one product's receipts newest first, 10 to a page, and its date search finds a single day. To find the month's low and high, the owner pages back through every receipt and reads each cost by eye.

## Product-to-experience handoff

- **Affected journey or surface:** a new Reports page at `/reports`, opened by one link from the Today page (`/`). The menu holds 10 links today, and each page names the link it marks as current (`src/app/page-header.tsx`). Whether Reports gets a menu link of its own is for the spec.
- **User outcome and first-success behavior:** the owner picks a period and sees, per raw product, the lbs received and the lowest and highest cost per lb paid, each with its vendor and received date. First success: from Reports alone, they name last month's cheapest vendor for a product, and that cost.
- **Product mechanism or proof:** each receipt (`lots`) records its vendor, received date, current weight, and current cost per lb (`current_weight_lbs` and `current_unit_cost`, which follow corrections), and whether it is voided (`voided_at`).
- **Evidence for user-visible claims:** every cost and weight shown is recorded on a receipt. The app holds no market prices.
- **Constraints, prohibited claims, and material unknowns:** the page must not call a price good, bad, fair, or high for the market, or predict prices; it shows only what this business paid. A product with no receipts in the period shows that it had none, not a zero cost. Costs and lbs come only from the database (SYSTEM-SPEC §11). It prints through the browser without the app shell, as the invoice page does. Still unknown: how many receipts a product gets in a month, and so how often its low and high fall on the same receipt.

## Boundary

- Today the Today page (`src/app/page.tsx`, with its parts in `src/app/home/`) shows lbs on hand per product, total stock value from `v_stock_value`, open alerts, and the day's receipts, batches, and sales. Nothing makes a report, prints one, or downloads a file.
- Receiving's Recent receipts lists one raw product's receipts with each one's cost, newest first, with a search by text and by one received date (`src/lib/list-search.ts`). Ask answers 8 fixed questions (`src/lib/ask.ts`), and none of them covers a period.
- The data already exists. Each receipt keeps its vendor, received date, current weight, current cost per lb, and void mark. Nothing stores stock levels over time: `inventory_balances` holds only the current figure.
- Every figure comes from the database and shows through `src/lib/format.ts`. Cost and value are never computed outside the engine (SYSTEM-SPEC §11).
- Outside this intent: which lots and batches make up stock on hand (`stock-by-batch`); recording counts and write-offs (`lot-count-and-write-off`); sale prices, margins, and any other report. A report of past counts and write-offs, once the owner asks for one, is a follow-on of this intent, as `lot-count-and-write-off` says (decided at the close-out, 2026-12-07).

## Unresolved questions

- The business owner's own meaning of "highest and lowest range of product". Default, decided 2026-12-06 by the coordinating session (meat-ops-69) on the owner's delegation: the lowest and highest cost per lb paid for each raw product over the chosen period, from receipts that are not voided, each with its vendor and received date. If the business owner meant sale prices or stock levels, a follow-on covers it. Sale prices cost the same to add. Stock levels would need a stored history the app does not keep.
- Answered 2026-12-06 (meat-ops-69, on the owner's delegation): "get reports on overview" is one period report, on its own page at `/reports` with a link from Today, so Today's pinned reads and Tab order and the in-flight `stock-by-batch` section are not disturbed. It has a from and a to date, defaulting to this month, shows on screen, and prints through the browser. There is no file download, and other reports become follow-ons once the owner names them.
- Open design question for the spec: the period needs a read that takes two dates. It can be a read-only database function or a view the page filters, with the lbs total and the lowest and highest cost worked out in the database. Its access follows the existing views' `security_invoker` rules. A bad or reversed date gets a clear message, never a crash. Settled by the spec: a function, `raw_cost_report` (`SYSTEM-SPEC.md` §4), with a message on the page for a bad or reversed date (the `src/app/` row of `docs/architecture/overview.md`).
- no-allocating-path

## Projection

- One spec under `docs/specs/stock-reports/`, with one new read-only database read and one new page.

## Assumptions

- **Riskiest:** a raw product's cost per lb differs from receipt to receipt within a month, by vendor or by load. If each product comes from one vendor at a fixed price, or arrives once a month, the low and the high are the same figure, and the report shows nothing one price does not. Nothing in the repository can show it either way: no real receipts exist yet, and the seed's costs are made up. `intent de-risk` tests it.
- The business owner looks at past costs when buying. If they agree to prices without checking history, the page changes nothing.
- The cost recorded on a receipt is the price paid per lb, with no freight or fee added elsewhere (`lots.unit_cost` is "the true price paid", SYSTEM-SPEC §4).
- A month is the period the owner thinks in. The date picker covers any other.
- The figures come from existing tables, through a new read-only read that follows the engine rule, with no new costing math.
- **Knowledge surface:** the in-repo doc set: `SYSTEM-SPEC.md` (§3 users and jobs, §4 schema, §11 boundaries), the Today page and its reads (`src/app/page.tsx`, `src/lib/home.ts`), Receiving's Recent receipts and its search (`src/app/receiving/recent-receipts.tsx`, `src/lib/list-search.ts`), Ask's fixed questions (`src/lib/ask.ts`), and the open intents in `docs/product/intents/` (in-flight work). No internal retrieval tool was detected.

## De-risk

- **Door:** two-way. The change adds one read-only database read and one new page. Both come out cleanly, and no stored data changes.
- **Approach:** validate-first, in place of the two-way default (prototype-led). A prototype on made-up receipts cannot show whether real costs move. The cheapest real probe is two facts about how the business buys.
- **Riskiest assumption:** a raw product's cost per lb differs from receipt to receipt within a month, by vendor or by load.
- **What would have to be true:**
  - The raw products the business buys most come from more than one vendor, or at a price that changes from load to load.
  - Each of those products arrives at least twice in a typical month.
  - The business owner checks past costs before agreeing to a price (the second assumption above).
- **Kill condition (predeclared 2026-12-06, before the answers):**
  - The bet dies if the business buys each of its most-bought raw products from one vendor at a set price that changes less than once a month, or receives each of them about once a month. The low and the high would then be the same figure for those products, and the report would show nothing one price does not.
  - If some of the most-bought products move in price and others do not, the bet survives. A product with one price in the period shows one figure, which the page states plainly.
  - If either fact is not known, the desk check gives no verdict. The check in the hook below decides, after the real data loads.
- **Answers (2026-12-06, the coordinating session meat-ops-69 on the owner's delegation):** both facts are not known. Only the business owner knows how they buy, and no real receipts are on this Mac.
- **Verdict:** none from the desk check. By the predeclared rule, the check in the hook decides.
- **Owner's choice (2026-12-06, meat-ops-69 on the owner's delegation):** proceed now. This is an accepted risk: the report may show the same low and high for most products until the business is known to buy at moving prices. The check in the hook stays open and decides the bet in the first full month of real receipts. If it trips the kill line, the intent is reframed, and the shipped page stays only if it still helps.

```
validation_hook:
  assumption: a raw product's cost per lb differs from receipt to receipt within a month, by vendor or by load.
  kill_condition: for the first full month of real receipts, among the 5 raw products with the most lbs received, the lowest and highest cost per lb differ for fewer than 2 of the 5.
  activity: after the real data loads, the owner (the developer) opens Reports for the first full month and reads the lowest and highest cost of those 5 products.
```

## Decomposition

- **`stock-reports` (spec, shipped in PR #74, merged 2026-12-07):** a Reports page at `/reports`, opened from Today. The owner picks a from and a to date, this month by default. For each raw product, the page shows the number of receipts in the period, the lbs received, the lbs-weighted average paid, and the lowest and highest cost per lb paid, each of the last two with its vendor and received date. It counts receipts that are not voided, at their current weight and cost. It prints through the browser without the app shell.

### Decomposition decisions

- One spec, because the read and the page ship and test only together: the read alone shows the owner nothing, and the page has nothing to show without it.
- No separate design document. The owner chose on 2026-12-06 to let the spec settle the read's form, a function or a view, since the change is one read-only read and one page.
- A section inside Today was dropped for a page of its own (meat-ops-69, on the owner's delegation, 2026-12-06). Today's reads and Tab order are pinned by tests, and the in-flight `stock-by-batch` spec adds a section there.
- Sale prices, stock levels over time, and a file download were left out. Each becomes a follow-on once the business owner asks for it.
- The receipt count and the lbs-weighted average paid were added on 2026-12-06 (meat-ops-69, on the owner's delegation), because the 90-day measure reads the average, and the count shows when the lowest and highest are one receipt.
- The cut comes before the hook's verdict, by the owner's choice (see De-risk).

### Delivery contract: `stock-reports`

- **Role:** delivery contract for `new-spec`: one feature that ships and tests on its own.
- **Outcome:** the first item under Decomposition.
- **Success measures:**
  - From Reports alone, the owner names the vendor who sold a given raw product cheapest in a given period, and that cost.
  - Per raw product, the lbs received equal the sum of the period's receipts' current weights, voided receipts left out. The lowest and highest costs are the least and greatest current cost per lb among those receipts, and each names the vendor and received date of a receipt with that cost.
  - A receipt correction changes the report, and voiding a receipt takes it out.
  - A missing, malformed, or reversed date gets a clear message on the page, never an error page.
  - Today keeps every section it shows now, and `npm test` stays green, the golden costing suite included.
- **Boundaries:** the intent's Boundary and its handoff constraints hold. The cut adds three:
  - Every figure comes from one new read-only database read, a function or a view. A view's access follows the Access model's view rules, and a function's follows its function rules: an operator check, and EXECUTE for `authenticated` only (`docs/architecture/overview.md`). The page rounds the figures through `src/lib/format.ts`.
  - Engine functions, ledger tables, and existing views stay as they are. No new dependency and no new outbound call.
  - The migration reaches the hosted project only with the owner's approval (AGENTS.md hard rule 7).
- **Non-goals, beyond the Boundary's:** sale prices, margins, stock levels over time, a file download, charts, any judgment of a price against the market, and a new Ask question.
- **Dependencies:** none outside this repository. The print approach to reuse, the invoice page's print rule, ships in `sale-invoice` (PR #71, open on 2026-12-06, not merged).
- **Design context:** none beyond this intent. The spec settles the read's form.
- **Delivery questions:**
  - Function with two date inputs, or a view the page filters? Either way, how does a bad or reversed date reach the owner as a message? Settled by the coordinating session (meat-ops-69) on the owner's delegation, 2026-12-06 and 2026-12-07: a function, because only a function takes the period and still works out every figure in the database (`SYSTEM-SPEC.md` §4); a bad, empty, or reversed date shows a message on the page and no report (the `src/app/` row of `docs/architecture/overview.md`).
  - When two receipts tie for the lowest or the highest cost, which one does the page name? Settled the same way: the latest by received date and then by entry order, because that is the vendor the owner would call back (`SYSTEM-SPEC.md` §4).
  - Does a raw product with no receipts in the period appear, and does an inactive one? Settled the same way: every active raw product appears, with "No receipts in this period." when it has none, and an inactive one appears only with a period receipt (`SYSTEM-SPEC.md` §4 and the `src/app/` row).
  - What do "this month" and its first day mean, taken from the app's today (`src/lib/app-today.ts`)? Settled the same way: the period defaults to the first of the app's month through the app's today (the `src/app/` row).
  - Does Reports get a menu link of its own, or does Today stay marked while it is open? Settled the same way: no menu link; the menu marks Today, and the urgent banner and the "Alerts couldn't be checked." line still show (the `src/app/` row).
  - Does the build wait for PR #71 to merge for its print rule, or carry its own? Settled the same way: it waited, and the invoice page's print rule in `globals.css` now covers the report too (the `src/app/` row).
- **Provenance:** intent `stock-reports`, from owner notes pasted in chat (revision 2026-12-06, authority transferred to the repository).

## Closure

- **Decided:** 2026-12-07, by the coordinating session (meat-ops-69) on the owner's delegation.
- **Evidence reviewed:** PR #74, merged as `847c662` on 2026-12-07 (America/Chicago); `docs/specs/stock-reports/spec.md`, Shipped, the intent's one delivery; its verification ledger's full runs, two implementation review rounds, rebase onto `35c81e4`, and close-out section; the navigator's record query, which shows `spec:stock-reports` under this intent with no delivery diagnostic.
- **Still open after closure:** the check in De-risk's `validation_hook` still decides the bet in the first full month of real receipts, and the owner (the developer) reads the 90-day measure and the by-hand check in the Outcome. The migration `20261207064920_raw_cost_report.sql` reaches the hosted project with the next push the owner approves (`hosted-real-data-load`, and the overview's "The hosted project").
- **Follow-ons:** a report of past counts and write-offs (not yet written, Boundary); `stock-reports-review-nits` (Draft) holds the review leftovers. The menu's parent-link marking on `/reports` is already in `sale-invoice-review-nits` (Draft).

## Source

- Mode: chat-only
- Locator: owner-notes-pasted-in-chat
- Revision: 2026-12-06
- Authority: transferred-to-repository
