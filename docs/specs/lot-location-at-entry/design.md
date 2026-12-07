# Architecture Change: a lot's location picked as it is entered

- **Spec:** [`spec.md`](spec.md)
- **Plan:** [`plan.md`](plan.md)
- **Scope:** architecture change
- **Base:** `main` at `35c81e4`, plus the `lot-locations` spec and design approved at `aa101a6` (`docs/specs/lot-locations/`), which supply `locations`, `lot_moves`, `v_lot_locations`, `move_lot`, and `listLocations`.

This note settles what the intent's delivery contract left to the spec's design: the three new signatures and how the old ones go, where the first move is written, the expected lock order, and how the invoice review carries one location. The coordinating session (meat-ops-69) accepted each default here on the owner's delegation on 2026-12-07.

## 1. Scope and Baseline

- Three engine operations change: `receive_lot`, `produce_batch`, and `confirm_import_draft`. Each gains one optional argument. Nothing else in the database changes: no table, view, policy, or other function.
- Three forms change: Receiving's New receipt, Production's batch form, and the invoice review's Save receipts. Each offers one optional Location select, and each result shows the location given.
- At the base, a lot's place has one home, `lot_moves`, read through `v_lot_locations` (`lot-locations` design, Choice 1). A new lot has no `lot_moves` row until someone moves it on Today.

## 2. Structural Change

### Choice 1: where the first move is written

| Option | Verdict |
| --- | --- |
| A. Inside `receive_lot` and `produce_batch`, as one more insert after the lot row exists; `confirm_import_draft` passes its location to each `receive_lot` call | Chosen. Each operation already owns its transaction and its first lock, so the insert adds no lock step, and `move_lot` stays unchanged. |
| B. One private helper that `move_lot` also calls | Not chosen. It changes `move_lot`, which `lot-locations` owns, and `move_lot`'s checks (void, no lbs left, already there) mean nothing for a lot that did not exist a moment ago. |
| C. A second call from the app after the save | Not chosen. Two transactions: a save could land without its move, and the app would need `move_lot`'s "no lbs left" refusal not to fire on a lot used in the same second. |

### Choice 2: how the old signatures go

Each operation is dropped and created with the new argument last, `p_location_id uuid default null`, then revoked and granted exactly as the base does. This is how `20261207031959_crew_labor.sql` replaced `produce_batch`, "so one named call never has two candidates". A call that leaves the argument out resolves to the one function and gets null, so an app build from before this change keeps working while the migration lands first (AC-0006).

The name `p_location_id` matches `move_lot`'s argument.

### Choice 3: one location for an invoice draft

`confirm_import_draft(p_draft_id uuid, p_lines jsonb, p_location_id uuid default null)` takes the location as its own argument, not as a field of each line. The review shows one select for the whole draft, after the last line. A delivery split across two places is saved blank and each lot is moved on Today (the intent's Assumptions).

## 3. Runtime Change

`receive_lot`, in order:

1. `private.assert_caller('receive_lot')`, unchanged.
2. The existing argument checks, unchanged: weight, unit cost, received date, product, vendor.
3. When `p_location_id` is not null and `locations` holds no row with that id: raise `receive_lot: That location doesn't exist`.
4. The existing balance lock, lot insert, and `private.refresh_balance`, unchanged.
5. When `p_location_id` is not null: insert the lot's first `lot_moves` row, with `lot_id` the new lot, `from_location_id` null, `to_location_id` the location, `moved_by` `auth.uid()`, and `moved_at` left to its default, `now()` (`lot-locations` plan, Data & schema), as `move_lot` writes it. The kill-line read in section 6 relies on that default.
6. Return the lot, unchanged.

`produce_batch` follows the same pattern. The location check goes after the existing raw-input checks and before the balance lock. The finished-lot insert returns its id, and the first move names that id as `finished_goods_id`.

`confirm_import_draft` checks the location once, after the line value checks and before the draft row lock, raising `confirm_import_draft: That location doesn't exist`. It passes `p_location_id` to each `receive_lot` call. Since `receive_lot` runs its own check too, a location that vanished between the two checks would read `line N: receive_lot: That location doesn't exist`. No role can delete a location (`lot-locations` AC-0005), so the app never meets that text.

The app, for each of the three saves:

- The page reads `listLocations` with its other reads. With no location, the form has no select, and the save sends no location field.
- The select's value is caller input. When a location value is posted, after the caller check and the form's own rules, the save decision looks it up in a location list it reads before the write. A value the list does not hold, an id or not, is refused with the form's not-saved sentence and "That location doesn't exist. Reload to see the latest locations.", and no write call is made. The same text answers the engine's own refusal, in `src/lib/failures.ts`. A save with no location value reads no list, so it can fail only where the base's save fails.
- The name shown in the result comes from that same list.

## 4. Contract and Invariant Change

- **Blank equals the base:** with no location, each operation runs exactly the base's statements and writes no `lot_moves` row (AC-0005, AC-0006), and each form saves as the base does (AC-0031). The golden numbers in `docs/costing.md` hold.
- **One home:** a location given at entry is written only as the lot's first `lot_moves` row. No column on `lots`, `finished_goods`, `production_batches`, or the import tables holds it (AC-0004, AC-0027).
- **No lbs and no cost change:** given a location, every other public table ends with the rows the same call writes without one (AC-0004).
- **The caller is the mover:** `moved_by` is `auth.uid()`, never an argument.
- **Lock order (expected; proven by AC-0009, AC-0010, and AC-0029 on the build's own stack after `lot-locations` merges):**
  - Each operation keeps its existing first lock: `receive_lot` and `produce_batch` the raw product's `inventory_balances` row `FOR UPDATE`, `confirm_import_draft` the draft's `import_drafts` row `FOR UPDATE`.
  - The location check is a plain read of `locations`, before that lock, so it takes no row lock.
  - The first move inserts the lot's first `lot_moves` row after the lot row exists, in the same transaction, so it locks no existing lot row. Its foreign key to `lots` or `finished_goods` takes a key-share lock on a row only this transaction can see.
  - Its foreign key to `locations` takes only a key-share lock on the location row. A rename takes `FOR NO KEY UPDATE`, which does not conflict with key share, because the name's uniqueness is an expression index on `lower(name)` (`lot-locations` plan, Data & schema), which Postgres does not count as a key. If `lot-locations` builds that uniqueness as a plain unique constraint instead, a rename takes a key-update lock and AC-0010 fails: the design is then revisited before this build continues.
  - `move_lot` takes the product-level row first and then the lot row (`lot-locations` design, Choice 3). It cannot see a lot this transaction has not committed, so the two never wait on each other's lot row. No cycle forms.

## 5. Data/State Migration

- One migration: drop and create the three operations, then revoke and grant each as the base does. No table changes and no data moves.
- Rollback: a later migration creates the base signatures again in the same way. The first moves already written stay, since `lot_moves` is history that no one rewrites.
- Order: this rollback migration, and an app build without the Location field, come before any rollback of `lot-locations` (its design, section 5, drops `locations` and `lot_moves` once the app stops reading them). After this change, three operations and three pages read `locations`, so dropping it first would break every save on Receiving, Production, and the invoice review.

## 6. Deployment/Operational Change

- The migration reaches each local stack before an app build that reads it. Because every call without the location still saves (AC-0006), the migration may also land before the app build on the hosted project.
- The hosted project gets this migration after `lot-locations`' migrations, with the owner's approval (AGENTS.md hard rule 7), in the order the overview's "The hosted project" section gives.
- The kill line in the intent reads the lots entered in a window that have no `lot_moves` row, split by the form that entered them. Every lot entered in the window counts, voided and reversed ones included, as the kill condition reads (the coordinating session, meat-ops-69, confirmed this on the owner's delegation on 2026-12-07). The `placed_at_entry` column counts lots whose first move came with the save: a first move written in the same transaction as its lot carries the same `now()` as the lot's created time (a batch's, for a finished lot), so a lot placed later by Move counts as placed but not as placed at entry. A form whose field goes unused then shows on its own. The developer runs a query like this one, with the window's start and end:

```sql
select form,
       count(*) as entered,
       count(*) filter (where placed_at_entry) as placed_at_entry,
       count(*) filter (where not placed) as no_location
from (
  select case when exists (select 1 from public.import_draft_lines d where d.lot_id = l.id)
              then 'invoice' else 'receiving' end as form,
         exists (select 1 from public.lot_moves m where m.lot_id = l.id) as placed,
         exists (select 1 from public.lot_moves m
                 where m.lot_id = l.id and m.from_location_id is null
                   and m.moved_at = l.created_at) as placed_at_entry
  from public.lots l
  where l.created_at >= $1 and l.created_at < $2
  union all
  select 'production',
         exists (select 1 from public.lot_moves m where m.finished_goods_id = f.id),
         exists (select 1 from public.lot_moves m
                 where m.finished_goods_id = f.id and m.from_location_id is null
                   and m.moved_at = b.created_at)
  from public.finished_goods f
  join public.production_batches b on b.id = f.batch_id
  where b.created_at >= $1 and b.created_at < $2
) entered
group by form
order by form;
```

## 7. Quality Regression and Verification

- The golden costing suite and every suite that calls the three operations without a location pass unchanged (AC-0026, AC-0028).
- The catalog keeps one function per name, each `SECURITY DEFINER` with an empty `search_path` (AC-0011) and EXECUTE for `authenticated` only (AC-0030).
- The forms keep their base Tab stops with no location loaded (AC-0012), and gain one stop in a fixed place with locations (AC-0014).

## 8. Build Mapping

- Sections 2 and 3 (the operations) and section 4: plan task T1.
- Section 3 (the app): plan tasks T2 to T5.
- Section 6: plan task T6, into the overview's Access model.
