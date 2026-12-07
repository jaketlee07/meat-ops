-- Lot locations on Today's "Stock by lot": each row's last recorded location,
-- and the lbs each product holds at each location.
--
-- v_stock_lots is dropped and created again, not replaced, because
-- `create or replace view` clears security_invoker. Its columns and rows stay
-- as they were, with location_id and location added at the end.
--
-- Each branch reads its row's location through a lateral lookup in
-- v_lot_locations. The limit keeps the planner from turning the lookup into a
-- join over every lot's latest move, so each read costs one index lookup per row
-- it returns, however long the move history grows.

drop view public.v_stock_lots;

-- The "Stock by lot" section on Today: one row for each lot and each finished
-- good that still holds stock, with its value at cost, its place in the order
-- the engine draws, and its last recorded location (empty with no move). It
-- runs as the caller, so row-level security decides each role's rows, and it
-- rounds nothing: the app rounds for display.
--
-- Each branch drops the rows with nothing left before it ranks, so draw_rank 1
-- is always the next row a batch (for a lot) or a sale (for a finished good)
-- draws: the oldest date first, then the order the rows were entered, as
-- produce_batch and record_sale draw.
create view public.v_stock_lots with (security_invoker = true) as
select
    l.id as stock_id,
    'raw'::text as kind,
    p.id as product_id,
    p.code,
    p.description,
    l.lot_number as number,
    v.name as vendor,
    l.received_date as stock_date,
    row_number() over (partition by l.product_id order by l.received_date, l.receipt_seq) as draw_rank,
    l.remaining_lbs as lbs_left,
    l.current_unit_cost as cost_per_lb,
    l.remaining_lbs * l.current_unit_cost as value,
    ll.location_id,
    ll.location
from public.lots l
join public.products p on p.id = l.product_id
join public.vendors v on v.id = l.vendor_id
left join lateral (
    select x.location_id, x.location
    from public.v_lot_locations x
    where x.kind = 'raw' and x.stock_id = l.id
    limit 1
) ll on true
where l.remaining_lbs > 0
union all
select
    fg.id,
    'finished'::text,
    p.id,
    p.code,
    p.description,
    b.batch_number,
    null::text,
    fg.produced_date,
    row_number() over (partition by fg.finished_product_id order by fg.produced_date, fg.produced_seq),
    fg.lbs_remaining,
    fg.cost_per_lb,
    fg.lbs_remaining * fg.cost_per_lb,
    ll.location_id,
    ll.location
from public.finished_goods fg
join public.products p on p.id = fg.finished_product_id
join public.production_batches b on b.id = fg.batch_id
left join lateral (
    select x.location_id, x.location
    from public.v_lot_locations x
    where x.kind = 'finished' and x.stock_id = fg.id
    limit 1
) ll on true
where fg.lbs_remaining > 0;

revoke all on public.v_stock_lots from public, anon, authenticated, service_role;
grant select on public.v_stock_lots to authenticated, service_role;

-- One row for each product and location holding lbs, and one for each
-- product's lbs with no location (location_id empty), summed exactly in the
-- database. A product's rows add up to its lbs_on_hand in v_stock_on_hand, and
-- a product with no lbs has no row, because v_stock_lots holds only rows with
-- lbs left.
create view public.v_location_stock with (security_invoker = true) as
select
    s.product_id,
    s.location_id,
    s.location,
    sum(s.lbs_left) as lbs
from public.v_stock_lots s
group by s.product_id, s.location_id, s.location;

revoke all on public.v_location_stock from public, anon, authenticated, service_role;
grant select on public.v_location_stock to authenticated, service_role;
