-- The "Stock by lot" section on Today: one row for each lot and each finished
-- good that still holds stock, with its value at cost and its place in the
-- order the engine draws. It runs as the caller, so row-level security decides
-- each role's rows, and it rounds nothing: the app rounds for display.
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
    l.remaining_lbs * l.current_unit_cost as value
from public.lots l
join public.products p on p.id = l.product_id
join public.vendors v on v.id = l.vendor_id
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
    fg.lbs_remaining * fg.cost_per_lb
from public.finished_goods fg
join public.products p on p.id = fg.finished_product_id
join public.production_batches b on b.id = fg.batch_id
where fg.lbs_remaining > 0;

revoke all on public.v_stock_lots from public, anon, authenticated, service_role;
grant select on public.v_stock_lots to authenticated, service_role;
