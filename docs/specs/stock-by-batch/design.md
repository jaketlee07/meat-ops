# Architecture Change: lots holding stock on the Today page

**Decision sought:** approve one new `security_invoker` view, `v_stock_lots`, read once by the Today page, as the single source for which raw lots and finished batches hold stock, the order the engine draws them in, and each one's value at cost.
**Author(s):** Claude, for jaketlee07
**Status:** Superseded
**Superseded by:** the current architecture in `docs/architecture/overview.md`, after PR #72 built this design (merged 2026-12-07).
**Last updated:** 2026-12-07
**Reviewers:** jaketlee07

**Baseline, current architecture:** `docs/architecture/overview.md` (sections "Areas and change guidance", "Access model", and "The hosted project"), with `SYSTEM-SPEC.md` §4 "Derived reads (views)", §5, §6, and §11. The product intent is `docs/product/intents/stock-by-batch.md`.

## 1. Scope and Baseline

What is changing, and what baseline artifact does this delta assume?

| Delta item | In scope | Why it's changing |
| --- | --- | --- |
| View `v_stock_lots` | yes | Today needs one row per lot or batch holding stock, with its draw order and value, and cost math lives only in Postgres (§11). |
| Read `listStockLots` in `src/lib/home.ts` | yes | The Today page reads every figure through a typed read that throws on failure. |
| Paging helper `readAllPages` in `src/lib/trace.ts` | yes | PostgREST stops every read at 1000 rows without an error, and this helper is the repo's complete-read pattern. It takes a key and a label in place of its fixed `sale_item_id`. |
| Today page (`src/app/page.tsx`, `src/app/home/`) | yes | It shows the list. Layout and wording belong to the spec. |
| Generated types `src/lib/database.types.ts` | yes | `npm run gen:types` adds the view's row type. |
| Architecture and spec docs | yes | `docs/architecture/overview.md` and `SYSTEM-SPEC.md` §4 list every view by name. |
| Engine functions, ledger tables, `v_stock_on_hand`, `v_stock_value` | no | The view reads them and changes none. |
| Ask's query catalog, stock reports, locations, stages | no | Owned by `ask-your-data`, `stock-reports`, `warehouse-locations`, and `batch-stages-and-scanning`. |

| Unchanged context | Link |
| --- | --- |
| Row-level security, operator check, view grants | `docs/architecture/overview.md` "Access model" |
| The eight operations and their oldest-first draws | `SYSTEM-SPEC.md` §5, `supabase/migrations/20261207031959_crew_labor.sql` (`produce_batch`), `supabase/migrations/20261018053447_receipt_corrections.sql`, `supabase/migrations/20261007181933_engine_hardening.sql` |
| The other Today sections and their views | `docs/architecture/overview.md` "Areas and change guidance", `src/app/` row |
| Migration order to the hosted project | `docs/architecture/overview.md` "The hosted project" |

The goals are the lbs, value, and draw-order agreements in section 4, Contract and Invariant Change, each testable from outside the code. Together they mean the list shows the same stock as the rest of Today, in the order the engine uses it.

Non-goals: this change adds no shelf life, no age warning, no paging control, and no new Ask question. A reader might expect the list to say whether stock is too old, but the system records no shelf life, so the view carries dates only. Reports over this data belong to `stock-reports` once that intent is framed.

## 2. Structural Change

Which elements and relationships are added, removed, or modified from the baseline, and which are simply linked because they don't change?

| Element or relationship | Change type | Baseline reference |
| --- | --- | --- |
| `v_stock_lots` (Postgres view, `security_invoker`) | added | new |
| `listStockLots` (typed read in `src/lib/home.ts`) | added | new |
| `readAllPages` (paging helper in `src/lib/trace.ts`, used by `trace.ts` and `production.ts`) | modified | `src/lib/trace.ts` |
| Today page's read set (one `Promise.all` in `src/app/page.tsx`) | modified | overview `src/app/` row |
| Stock list part `src/app/home/stock-by-lot.tsx` | added | overview `src/app/` row |
| `v_stock_lots` reads `lots`, `finished_goods`, `production_batches`, `products`, `vendors` | added | overview "Access model" |

```mermaid
---
title: Question - what new path carries lot rows to the Today page - Zoom - component
---
flowchart TB
    subgraph App[Next.js app, anon key, row-level security applies]
        Page[Today page src/app/page.tsx]
        Read[listStockLots src/lib/home.ts]
        Pages[readAllPages src/lib/trace.ts]
    end
    subgraph DB[Postgres, local stack or hosted project]
        View[v_stock_lots security_invoker]
        Lots[lots]
        FG[finished_goods]
        PB[production_batches]
        Prod[products]
        Vend[vendors]
    end
    Page -->|one call in Promise.all| Read
    Read -->|page reader and stock_id key| Pages
    Pages -->|PostgREST select, range of 500, exact count| View
    View --> Lots
    View --> FG
    View --> PB
    View --> Prod
    View --> Vend
```

The structural diagram answers one question at component zoom: what new path carries lot rows from the ledger to the Today page. The view and the read are new, and the paging helper gains a key parameter. The trust boundary does not move, because the view runs as the caller and every table under it keeps its row-level security.

**Element catalogue.**

- `v_stock_lots`, view: returns one row per raw lot or finished lot with lbs left above 0, with its draw rank and value at cost. It is a view because a value per lot is cost math, which §11 keeps in Postgres.
- `listStockLots`, typed read: reads every row of the view through `readAllPages` and returns typed lines.
- `readAllPages`, paging helper: reads pages of `PAGE_SIZE` (500) until it holds as many distinct keys as the exact count, retries once if the count changed mid-read, and then throws. A page read the database refuses throws at once, including one whose offset lies past a count that shrank below it (PostgREST answers HTTP 416, `PGRST103`).
- Stock list part, server component: renders the lines through `src/lib/format.ts` and reads nothing.

The module red-flag screen keeps four flags on purpose, each with what catches its misuse:

- **Draw order in two homes:** the engine's `order by received_date, receipt_seq` and `order by produced_date, produced_seq`, and the view's `row_number()` over the same keys. The draw-order case in section 4, Contract and Invariant Change, catches drift.
- **Value expression in two homes:** remaining lbs times current cost, in `v_stock_value` and in `v_stock_lots`. The value-agreement case in section 4 catches drift.
- **The view's own access checks in `test/stock-lots.test.ts`:** `test/access.test.ts` covers the dangerous miss, because it walks every view in the catalog, and a view without `security_invoker` would show a non-operator rows.
- **Hand-synced `RELATIONS_AND_READS` in `test/home-reads.test.ts`:** nothing fails when an entry is missing, so the Build Mapping row for `listStockLots` is its only guard.

## 3. Runtime Change

How do runtime paths differ from the baseline, including any temporary dual-run or migration behavior?

| Journey or scenario | Change type | Baseline reference |
| --- | --- | --- |
| Operator opens Today and sees lots holding stock | modified | overview `src/app/` row |
| More than 500 lots hold stock | new | `readAllPages` in `src/lib/trace.ts` |
| A read fails, or the set changes twice during paging | new | overview "App trust boundary", Failures |
| A non-operator or signed-out caller | unchanged | overview "Access model" |

```mermaid
sequenceDiagram
    participant Page as Today page
    participant Read as listStockLots
    participant API as PostgREST
    participant View as v_stock_lots
    Note over Page,View: Normal path - operator opens Today
    Note over Page,View: Question - how do lot rows reach the page - Zoom - component
    Page->>Read: call inside the existing Promise.all
    loop until distinct stock_id count equals the exact count
        Read->>API: select columns, order by code, draw_rank, stock_id, range of 500, count exact
        API->>View: query as the caller
        View-->>API: rows with lbs left above 0
        API-->>Read: one page and the exact count
    end
    Read-->>Page: typed lines
```

```mermaid
sequenceDiagram
    participant Page as Today page
    participant Read as listStockLots
    participant API as PostgREST
    Note over Page,API: Failure path - the set changes mid-read twice, or the view is missing
    Note over Page,API: Question - what does the owner see when the list cannot be read whole - Zoom - component
    Page->>Read: call inside the existing Promise.all
    Read->>API: page reads with count exact
    API-->>Read: count changes between pages, or an error because the view is missing
    Read->>API: one full retry for a changed count
    API-->>Read: count changes again
    Read-->>Page: throws listStockLots failed
    Page-->>Page: Promise.all rejects and the error view shows
```

With up to 500 lots holding stock, the normal path adds one request to the Today page's existing `Promise.all`, and each further 500 lots adds one request in sequence. The failure path follows the page's current rule: a failed read stops the page, and no section shows a partial or empty list in place of a failure. No dual-run window exists, because nothing reads the view before this change.

## 4. Contract and Invariant Change

Which contracts or invariants are introduced, changed, or retired by this change, and how does that affect every existing party?

| Semantic name | Change type | Baseline reference | Compatibility during transition | Enforcement | Verification |
| --- | --- | --- | --- | --- | --- |
| `v_stock_lots` row shape: `stock_id`, `kind`, `product_id`, `code`, `description`, `number`, `vendor`, `stock_date`, `draw_rank`, `lbs_left`, `cost_per_lb`, `value` | new | new | No current caller exists. | The migration; `database.types.ts` from `npm run gen:types` | `npm run typecheck`; a Vitest case on the columns |
| Rows: one per lot or finished lot with lbs left above 0 | new | `SYSTEM-SPEC.md` §4 | A voided lot and a reversed batch's lot already hold 0, so neither appears. | `where` clause in the view | Vitest: void, reverse, and adjust to 0 remove a row |
| Lbs agreement: per product, the sum of `lbs_left` equals `v_stock_on_hand.lbs_on_hand` | new | `SYSTEM-SPEC.md` §6 conservation | Holds while conservation holds. | Finished: the same column `v_stock_on_hand` sums. Raw: conservation, kept by `private.refresh_balance` after each raw operation, since `v_stock_on_hand` reads `inventory_balances.qty_on_hand`. | Vitest after receive, produce, sell, void, adjust, and reverse |
| Value agreement: per kind, the sum of `value` equals `v_stock_value` raw and finished figures | new | `supabase/migrations/20261110031106_home_figures.sql` | Same expression, `remaining lbs times current cost`, unrounded. | View expression | Vitest, compared in SQL so no JavaScript sum is involved |
| Draw order: `draw_rank` 1 is the next lot the engine draws for that product | new | `SYSTEM-SPEC.md` §5 | Holds while the engine's order keys stay `date, seq`. | `row_number()` over `stock_date, seq` per product | Vitest: for one raw and one finished product, seed one older-dated lot plus three lots on one date, entered so the `receipt_seq` or `produced_seq` order differs from `id` order. A batch and a sale, each sized to span ranks 1 to 3, draw them in `draw_rank` order, read from `production_batch_lots` and `sale_items`. |
| Access: `security_invoker`; revoke all; select to `authenticated` and `service_role` | new | overview "Access model" | Same rule as the eight views. | Migration grants | `test/stock-lots.test.ts` grants and `reloptions` checks; `test/access.test.ts` catalog walk |
| Complete read: up to 500 rows, `listStockLots` returns one consistent snapshot; above 500, every page agrees on the count and the keys are distinct, or it throws | new | `supabase/config.toml` line 18, `max_rows = 1000`; `readAllPages` in `src/lib/trace.ts` | The page shows its error view, never a short list. | `readAllPages` with `stock_id` as the key, ordered by `code, draw_rank, stock_id` | Vitest in `test/stock-lots.test.ts`: `max_rows` + 1 (1,001) lots holding stock read whole in three pages; a 600-row stand-in whose count changes on every page throws after one retry |
| `readAllPages(readPage, keyOf, what)` | widened | `src/lib/trace.ts` | `trace.ts`, `production.ts`, and the three AC-0135 cases in `test/sales-data.test.ts` pass `(row) => row.sale_item_id` and `"sale lines"`, so their behavior and message stay the same. | TypeScript signature | The AC-0135 cases, given the two added arguments, pass; `npm run typecheck` |
| `StockLot` from `listStockLots`: `{ stockId, kind: "raw" \| "finished", productId, code, description, number, vendor: string \| null, stockDate, drawRank, lbsLeft, costPerLb, value }` | new | new | No current caller exists. | `kind` narrowing that throws on any other value; `vendor` kept nullable, and `required()` on every other column a view types as nullable, as `listStockOnHand` does | `npm run typecheck`; `test/home-reads.test.ts` |

| View column | Raw source | Finished source |
| --- | --- | --- |
| `stock_id` | `lots.id` | `finished_goods.id` |
| `kind` | `'raw'` | `'finished'` |
| `product_id` | `lots.product_id` | `finished_goods.finished_product_id` |
| `code`, `description` | `products` by `product_id` | `products` by `product_id` |
| `number` | `lots.lot_number` | `production_batches.batch_number` by `finished_goods.batch_id` |
| `vendor` | `vendors.name` by `lots.vendor_id` | null |
| `stock_date` | `lots.received_date` | `finished_goods.produced_date` |
| `draw_rank` | `row_number()` per product over `received_date, receipt_seq` | `row_number()` per product over `produced_date, produced_seq` |
| `lbs_left` | `lots.remaining_lbs` | `finished_goods.lbs_remaining` |
| `cost_per_lb` | `lots.current_unit_cost`, never the recorded `unit_cost` | `finished_goods.cost_per_lb` |
| `value` | `lbs_left * cost_per_lb`, unrounded, as in `v_stock_value` | `lbs_left * cost_per_lb`, unrounded, as in `v_stock_value` |

Three call sites shape the read and the view. The Today page adds `listStockLots(supabase)` to its `Promise.all` and passes the lines to the stock list part, which formats `lbsLeft` with `formatWeight`, `costPerLb` with `formatCostPerLb`, `value` with `formatMoney`, and `stockDate` with `formatDate` from `src/lib/format.ts`. `test/home-reads.test.ts` adds `["v_stock_lots", (client) => listStockLots(client)]` to `RELATIONS_AND_READS`, so a read whose grant is revoked throws rather than returning an empty list.

The third call site is SQL in `test/stock-lots.test.ts`: `lbsDisagreements()` left-joins `v_stock_lots` onto `v_stock_on_hand` by `product_id` and lists each product whose summed `lbs_left` differs from its lbs on hand, and `valueAgreement()` compares the sum of `value` where `kind = 'raw'` and where `kind = 'finished'` with `v_stock_value`'s `raw_value` and `finished_value`. Those calls need `product_id`, `kind`, `lbs_left`, and `value` in the view, and the page needs `code` and `productId` to group lines under each product. The `vendor` column lets a person match a raw lot to a case in the cooler, which the intent's de-risk found possible on 2026-12-06.

## 5. Data/State Migration

How does existing data or state move from its old shape to its new shape, and what happens if migration fails partway through?

| Data element | Old shape | New shape | Migration mechanism | Rollback |
| --- | --- | --- | --- | --- |
| `v_stock_lots` | absent | derived view over existing tables | One new file in `supabase/migrations/`, applied by `supabase migration up` locally and `supabase db push` to the hosted project with the developer's approval | A failed apply leaves nothing, because the CLI applies a file as one transaction. To retire it, a later migration drops the view after the app stops reading it. |

No stored data moves. The view is derived, so dropping it loses nothing, and the ledger tables stay the only authority for lbs, dates, and costs.

## 6. Deployment/Operational Change

What changes in how this is deployed, operated, or observed, relative to the baseline?

| Deployment unit | Change type | Baseline reference |
| --- | --- | --- |
| Local stack A and stack B schema | modified | `AGENTS.md` "Run two folders' tests at once" |
| Hosted project schema | modified | overview "The hosted project" |
| Next.js app build | modified | overview "Areas and change guidance" |

The migration reaches the hosted project before any app build that reads the view points there, as the overview's standing order already requires. The owner sees the Today error view, "Couldn't load this page.", and the `listStockLots failed:` reason appears only in the app server's log. Scale is one operator, and the count of lots holding stock is unknown until the real data loads, assumed to be in the hundreds.

## 7. Quality Regression and Verification

Which quality attributes could regress because of this change, and how do we verify they didn't?

| Attribute at risk | Baseline target | Stimulus that could regress it | Verification |
| --- | --- | --- | --- |
| Data integrity | §6 conservation; Today figures from the database | The list disagrees with stock on hand, or ranks a lot the engine does not draw next | The lbs, value, and draw-order Vitest cases in section 4 |
| Completeness | Every read fails loudly (`src/lib/home.ts` header) | More than 1000 lots hold stock, so a single PostgREST read would return a short list | The 1,001-lot and changing-count Vitest cases in section 4 |
| Consistency above 500 lots | One snapshot per read | A save that keeps the row count lands between two page reads, such as a batch that empties one raw lot and makes one finished lot | Accepted risk, owner's choice on 2026-12-06: Today can skip one lot and show one stale lot, with no error, until the next reload. Only two users exist, so such a save is unlikely. |
| Access | anon reads nothing; a non-operator reads no row (`test/access.test.ts` AC-0001, AC-0002) | A later `create or replace view` drops `security_invoker` | `test/access.test.ts` walks every view; `test/stock-lots.test.ts` checks `reloptions` |
| Today page speed | Each request ends within the 10-second client limit; `authenticated` has an 8-second statement timeout | A slow window over many lots | A probe of the page's real read over 1000 seeded lots holding stock on the local stack: two requests (select, order by `code`, `draw_rank`, `stock_id`, range of 500, exact count). Pass: each request under 100 ms. |
| Screen rules and costing | `test/e2e/home.spec.ts` contrast, axe, focus; golden costing suite | A new section breaks layout or rules; a migration touches engine math | `npm test` green, including `npm run test:costing` |
| Truth about the cooler | Intent `stock-by-batch` accepted risk, 2026-12-06 | The floor takes a newer case, so rank 1 sits in the ledger but not the cooler | Spec copy says the list shows the order the ledger uses; the cooler spot check in the intent's validation hook |

Integrity ranks first because a wrong "oldest" defeats the intent's whole job. Completeness is the operational risk, and paging removes the row-count cliff, so the Today page fails only when a read fails or the count keeps changing through two full reads. Above 500 lots, a count-keeping save between pages stays an accepted risk, and the cooler risk stays accepted too, so the screen must not claim to match the cooler.

## 8. Build Mapping

Where does each changed element map to in source, build, and deployment, and how does that differ from the baseline mapping?

| Semantic element | Change type | Source owner | Build unit | Deployable | Verification |
| --- | --- | --- | --- | --- | --- |
| `v_stock_lots` | new | `supabase/migrations/` | new migration file | local stacks, hosted project | `test/stock-lots.test.ts`; `test/access.test.ts` |
| View row type | modified | `src/lib/database.types.ts` | `npm run gen:types` | Next.js app build | `npm run typecheck` |
| `listStockLots`, `StockLot` | new | `src/lib/home.ts` | app | Next.js app build | `test/home-reads.test.ts` |
| `readAllPages` | modified | `src/lib/trace.ts`, with callers in `src/lib/trace.ts`, `src/lib/production.ts`, and `test/sales-data.test.ts` | app | Next.js app build | `test/sales-data.test.ts`; the new paging cases |
| Today read set | modified | `src/app/page.tsx` | app | Next.js app build | `test/home-reads.test.ts` source check; `test/e2e/home.spec.ts` section order |
| Stock list part | added | `src/app/home/stock-by-lot.tsx` | app | Next.js app build | `test/e2e/stock-by-lot.spec.ts` |
| Architecture and spec docs | modified | `docs/architecture/overview.md` (migrations row, Access model view list, `src/app/` row, `src/lib/` row, `test/` row, `test/e2e/` row), `SYSTEM-SPEC.md` §4 | docs | none | review |

The build mapping keeps every unit it has today. The only new build step is regenerating types after the migration, which `AGENTS.md` already names as `npm run gen:types`.
