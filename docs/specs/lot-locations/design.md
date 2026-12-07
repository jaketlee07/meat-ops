# Architecture Change: where each lot sits, and moving it

**Decision sought:** approve one master-data table, `locations`; one history table, `lot_moves`, as the only home of where a lot sits; one engine operation, `move_lot`, that writes it; two `security_invoker` views, `v_lot_locations` and `v_location_stock`, plus two columns on `v_stock_lots`; and a Move dialog on Today's "Stock by lot".
**Author(s):** Claude, for jaketlee07
**Status:** Approved
**Last updated:** 2026-12-07
**Reviewers:** jaketlee07; the coordinating session (meat-ops-69)

**Baseline, current architecture:** `docs/architecture/overview.md` (sections "Areas and change guidance", "Access model", "Write path", and "The hosted project"), with `SYSTEM-SPEC.md` §4, §5, §6, and §11, on `main` at `44597c5` (the merge of PR #72, stock-by-batch). The product intent is `docs/product/intents/lot-locations.md`, under `docs/product/intents/warehouse-locations.md`.

## 1. Scope and Baseline

| Delta item | In scope | Why it's changing |
| --- | --- | --- |
| Table `locations` | yes | The developer loads the list of places stock can sit, as vendors are loaded. |
| Table `lot_moves` | yes | Each move is kept with who made it, when, and from where to where, because the parent intent's spot check names who moved each misplaced lot. |
| Operation `move_lot` | yes | Every write goes through an engine operation (§11), and the move needs locks that agree with the eight operations. |
| Views `v_lot_locations`, `v_location_stock`; two columns on `v_stock_lots` | yes | Today reads where each lot sits and the lbs at each location, summed in the database. |
| Reads `listLocations`, `listLocationStock`; `listStockLots` lines; the call `moveLot` | yes | Today reads through typed reads that throw on failure, and writes through typed operation calls. |
| Today: `src/app/page.tsx`, `src/app/home/stock-by-lot.tsx`, new `src/app/move/` | yes | It shows locations and the Move control. |
| The eight operations, their tables, `v_stock_on_hand`, `v_stock_value` | no | A move changes no lbs and no cost. |
| A location field at entry, Trace, an edit page, split lots, a per-location average | no | Owned by `lot-location-at-entry`, `trace-lot-location`, and the parent intent's not-cut list. |

| Unchanged context | Link |
| --- | --- |
| Row-level security, the operator check, view grants, the master-data exception | `docs/architecture/overview.md` "Access model" |
| The eight operations and their lock order | `SYSTEM-SPEC.md` §5; `docs/architecture/overview.md` "Write path" |
| Stock by lot's lines, order, and layout | `docs/specs/stock-by-batch/spec.md` |
| Where Today's reads live | `docs/specs/home-screen/spec.md` AC-0036 |
| Migration order to the hosted project | `docs/architecture/overview.md` "The hosted project" |

The goals are the history, conservation, and lock-order rules in section 4, each testable from outside the code. Non-goals: no lbs of one lot split across places, no location on Receiving or Production in this slice, and no screen that shows who moved a lot.

## 2. Structural Change

```mermaid
erDiagram
    locations ||--o{ lot_moves : "to (always), from (optional)"
    lots ||--o{ lot_moves : "lot_id (raw)"
    finished_goods ||--o{ lot_moves : "finished_goods_id (finished)"
    lot_moves }o--|| v_lot_locations : "latest move per lot"
    v_lot_locations ||--o{ v_stock_lots : "location_id, location"
    v_stock_lots ||--o{ v_location_stock : "sum of lbs_left"
```

- `locations`: `id`, `name`, `created_at`. Master data: the developer's admin tooling loads and renames rows through `service_role`, and operators may too, as with `vendors`. No row is ever deleted, so every move keeps a place to point at.
- `lot_moves`: `id`, `lot_id` or `finished_goods_id` (exactly one), `from_location_id` (null when the lot had none), `to_location_id`, `moved_by`, `moved_at`, `move_seq` (identity). A ledger table: only `move_lot` writes it, and nothing updates or deletes a row.
- `moved_by` holds `auth.uid()`, with no foreign key to `auth.users`, so the history outlives an account. It is null only for a move a database login makes (the seed or test setup), since `private.assert_caller` lets those through with no claims.
- `move_lot(p_kind text, p_stock_id uuid, p_location_id uuid) returns public.lot_moves`: `SECURITY DEFINER`, empty `search_path`, EXECUTE for `authenticated` only.
- `v_lot_locations`: the latest move per lot, the one place the rule "where a lot sits is its move with the highest `move_seq`" is written. `v_stock_lots` and `move_lot` both read it, and `trace-lot-location` will.
- `src/app/move/`: the Move button, the shared dialog and status line, the move's decision, and its server action. The parts under `src/app/home/` only place the button and the area; they import nothing from `src/lib/` but `format.ts` and types, and nothing from `src/app/_server/`, so home-screen AC-0036 holds as worded. Receiving keeps its Correct dialog beside its action the same way.

### Choice 1: where a lot's location is stored

| Option | Verdict |
| --- | --- |
| A. `lot_moves` alone; the current location is its latest move, read through `v_lot_locations` | Chosen (meat-ops-69, 2026-12-07). One home for the fact; the history comes by construction and cannot be overwritten. |
| B. A `location_id` column on `lots` and `finished_goods`, plus a history table | Not chosen. Two homes that must agree, and it changes two engine tables that the `lots` trigger and the eight operations guard. |

### Choice 2: how Stock by lot reads locations

| Option | Verdict |
| --- | --- |
| A. `v_stock_lots` gains `location_id` and `location` from `v_lot_locations`; `v_location_stock` sums lbs per product and location in the database | Chosen. One paged read still lists the lines, and the per-location lbs are exact numerics added in Postgres (hard rule 3). |
| B. The app reads `v_lot_locations` separately, joins by `stock_id`, and adds up lbs in JavaScript | Not chosen. Floating-point sums, and a read that grows with every lot ever moved. |

`v_stock_lots` changes by `drop view` and `create view ... with (security_invoker = true)`, then the same revoke and grant, because `create or replace view` clears `security_invoker`. Nothing depends on it before this migration.

### Choice 3: the move's lock order

| Option | Verdict |
| --- | --- |
| A. The product-level row first (a raw lot's `inventory_balances` row `FOR UPDATE`; a finished lot's `products` row `FOR NO KEY UPDATE`), then the lot's own row `FOR UPDATE` | Chosen. It is the order every operation already follows (§5), proved by the probe below. |
| B. The lot's own row only | Not chosen. It leaves the documented order, so any later step that needs the product row would invert it. |

## 3. Runtime Change

`move_lot`, in order:

1. `private.assert_caller('move_lot')`: a non-operator is refused with 42501 before any argument is read (AC-0014).
2. Argument checks, before any lock: the kind; a location given; the location exists in `locations`.
3. Look up the lot's product (raw: `lots.product_id`; finished: `finished_goods.finished_product_id`), refusing an id that does not exist.
4. Lock: raw, `inventory_balances` of the product `FOR UPDATE`, then the `lots` row `FOR UPDATE`; finished, `products` of the finished product `FOR NO KEY UPDATE`, then the `finished_goods` row `FOR UPDATE`.
5. State checks, after the lock: void (raw `voided_at`; finished, its batch's `reversed_at`), then no lbs left, then a last recorded location equal to the one asked for (read from `v_lot_locations`). AC-0013 gives this order as the order of its refusals.
6. Insert the `lot_moves` row with `from_location_id` the current location or null, `moved_by` `auth.uid()`, and return it.

Today: `src/app/page.tsx` adds `listLocations` and `listLocationStock` to its one `Promise.all`. With no location, "Stock by lot" renders as it does today. With locations, the section's body sits inside the Move area: a client component that holds one dialog and one status line for the section. Each Move button opens that dialog for its line. After a move or a refusal the area closes the dialog, writes the status line under the heading, and moves focus to it, because a lot moved out of "Needs a location" takes its button with it. The action calls `revalidatePath("/")`, so the section re-renders with the new location while the area keeps its status line.

## 4. Contract and Invariant Change

- **History is never rewritten:** no role writes `lot_moves` directly, and `move_lot` only inserts (AC-0007, AC-0011).
- **No lbs and no cost change:** `move_lot` writes no row outside `lot_moves` (AC-0012), so the seven invariants and the golden numbers in `docs/costing.md` hold.
- **Conservation at each location:** a product's lbs across its `v_location_stock` rows equal its `lbs_on_hand` (AC-0022), §6 invariant 6 per location.
- **A lot never returns to no location:** `to_location_id` is never null (AC-0002, AC-0013).
- **Lock order:** every operation that row-locks a lot or finished lot already holds that lot's product-level row (§5, and the function bodies read from stack B on 2026-12-07: the six raw operations take `inventory_balances` first; `record_sale`, `void_sale`, `correct_receipt`, and `reverse_batch` take the finished product's `products` row before any finished lot). `move_lot` takes the same product-level row first and its one lot row after it. So it waits either at the product-level row, holding no row lock, or at its lot row, behind a transaction that does not hold that product-level row. The only such transaction is one that inserts a row naming the lot, such as the watch's new cost alert (`refresh_alerts`), which holds a key-share lock on the lot and takes only its advisory lock and key-share locks, none the move holds. No cycle forms (AC-0015, AC-0016).

Probe of 2026-12-07 on stack B, whose tree equals `44597c5`: a throwaway Vitest file ran the move's two lock statements against each operation on the same lot, both ways round, and read `pg_locks` while the second waited. The file was deleted after the run.

| Move of | Against | Who waits, and where | Row locks held while waiting |
| --- | --- | --- | --- |
| lot B (raw) | `produce_batch`, `adjust_lot`, `correct_receipt`, `reverse_batch` | each waits for the other at `inventory_balances` | `inventory_balances` and its key only |
| lot B (raw) | `record_sale` | neither waits | none |
| batch 2's finished lot | `record_sale` | each waits for the other at `products` | `products` and its indexes only |
| batch 2's finished lot | `correct_receipt`, `reverse_batch` | the move waits at `products` holding only `products`; the operation waits at `products` holding `inventory_balances` (and `lots`), which the move never takes | as stated |
| batch 2's finished lot | `produce_batch`, `adjust_lot` | neither waits | none |

## 5. Data/State Migration

The two tables start empty, so every lot shows no location until it is moved, and Today shows nothing new until the first location is loaded. No existing row changes. The previous app build keeps working on the migrated schema: it reads `v_stock_lots` by named columns, the two new columns come last, and it never reads the new tables or views. So the first rollback of a bad build is redeploying the previous build, with both migrations left in place. Only as a last resort, a later migration restores `v_stock_lots` without the two columns and drops the two views, the operation, and the two tables, once the app stops reading them; it loses every recorded move.

## 6. Deployment/Operational Change

- The migration reaches each local stack before an app build that reads it, and the hosted project later, with the owner's approval, in the order the overview's "The hosted project" section gives.
- The developer then loads the real locations on the hosted project through the admin tooling (`service_role`), as vendors are loaded. Real place names never enter git (AGENTS.md hard rule 8); tests and docs use made-up names.
- The parent intent's spot check reads the history with a query like this one, run by the developer:

```sql
select coalesce(l.lot_number, b.batch_number) as number, f.name as moved_from, t.name as moved_to,
       u.email as moved_by, m.moved_at
from public.lot_moves m
left join public.lots l on l.id = m.lot_id
left join public.finished_goods fg on fg.id = m.finished_goods_id
left join public.production_batches b on b.id = fg.batch_id
left join public.locations f on f.id = m.from_location_id
join public.locations t on t.id = m.to_location_id
left join auth.users u on u.id = m.moved_by
order by m.move_seq;
```

## 7. Quality Regression and Verification

| Attribute at risk | Baseline target | Stimulus that could regress it | Verification |
| --- | --- | --- | --- |
| Costing | Seven invariants, golden numbers | A move touches a ledger row | AC-0012; `npm run test:costing` inside the full suite |
| Concurrency | No deadlock among the eight operations | A move that locks in another order | AC-0015 to AC-0019, read from `pg_locks` and held transactions |
| Access | anon reads nothing; non-operators read no row; no direct ledger write | A new table or view without RLS, grants, or `security_invoker` | AC-0003 to AC-0009, AC-0023; `test/access.test.ts` walks every relation and function |
| History | Who, when, from, and to stay readable | An update or delete of a move | AC-0007, AC-0011 |
| Today page speed | Each request under 100 ms with 1,000 lots (stock-by-batch AC-0026) | The latest-move join | AC-0045 |
| Today when unused | Stock by lot as stock-by-batch shipped it | Location text or controls with no list loaded | AC-0028 |
| Screen rules | `checkPageState`, no sideways scroll | A Location column, totals line, list, and dialog | AC-0040, AC-0041 |

## 8. Build Mapping

| Semantic element | Change type | Source owner | Build unit | Deployable | Verification |
| --- | --- | --- | --- | --- | --- |
| `locations`, `lot_moves`, `v_lot_locations`, `move_lot` | new | `supabase/migrations/` | first new migration | local stacks, hosted project | `test/lot-moves.test.ts`; `test/access.test.ts` |
| `v_stock_lots` columns, `v_location_stock` | new, modified | `supabase/migrations/` | second new migration | local stacks, hosted project | `test/location-stock.test.ts`; `test/stock-lots.test.ts` |
| Row and function types | modified | `src/lib/database.types.ts` | `npm run gen:types` | Next.js app build | `npm run typecheck` |
| `listLocations`, `listLocationStock`, `StockLot` location | new, modified | `src/lib/home.ts` | app | Next.js app build | `test/location-stock.test.ts`; `test/home-reads.test.ts` |
| `moveLot` call, move failure texts | new | `src/lib/rpc.ts`, `src/lib/failures.ts` | app | Next.js app build | `test/move-lot.test.ts` |
| Move decision and action, Move area and button | new | `src/app/move/` | app | Next.js app build | `test/move-lot.test.ts`; `test/e2e/lot-locations.spec.ts` |
| Today reads and Stock by lot | modified | `src/app/page.tsx`, `src/app/home/stock-by-lot.tsx` | app | Next.js app build | `test/home-reads.test.ts`; `test/e2e/stock-by-lot.spec.ts`; `test/e2e/lot-locations.spec.ts` |
| Spec and architecture docs | modified | `SYSTEM-SPEC.md` §4, §5, §11; `docs/architecture/overview.md` | docs | none | review |
