-- raw_cost_report: what the business paid for each raw product over a period,
-- for /reports. One row for each active raw product and each inactive raw
-- product with a receipt in the period, in product code order.
--
-- A period receipt is a lot that is not voided and whose received_date falls
-- from p_from to p_to, both included. It counts at its current weight and
-- cost, so a corrected receipt counts as corrected.
--
-- average_paid is weighted by weight: the sum of weight times cost over the
-- sum of weight, rounded to 4 places. It never divides by 0: the sum covers
-- only the product's period receipts, and lots.weight_lbs and
-- lots.corrected_weight_lbs each carry a check that they are above 0. A
-- product with no period receipt takes 0 receipts and 0 lbs, and null for
-- every other figure, vendor, and date.
--
-- For each of the lowest and the highest cost, the vendor and received date
-- are those of the latest period receipt at that cost: latest by
-- received_date, then by the order entered (receipt_seq).
--
-- SECURITY INVOKER: it runs as the caller, so the tables' RLS applies behind
-- the operator check. It is one query and it writes nothing.
create function public.raw_cost_report(p_from date, p_to date)
returns table (
    product_id       uuid,
    code             text,
    description      text,
    receipts         integer,
    lbs_received     numeric,
    average_paid     numeric,
    lowest_paid      numeric,
    lowest_vendor    text,
    lowest_received  date,
    highest_paid     numeric,
    highest_vendor   text,
    highest_received date
)
language plpgsql stable security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
    if private.is_operator() is not true then
        raise exception 'raw_cost_report: not allowed (caller is not an operator)'
            using errcode = '42501';
    end if;

    if p_from is null or p_to is null then
        raise exception 'raw_cost_report: from and to dates are required';
    end if;
    if p_from > p_to then
        raise exception 'raw_cost_report: from date must be on or before to date';
    end if;

    return query
    with r as (
        select l.product_id, l.current_weight_lbs as lbs, l.current_unit_cost as cost,
               v.name as vendor, l.received_date, l.receipt_seq
        from public.lots l
        join public.vendors v on v.id = l.vendor_id
        where l.voided_at is null
          and l.received_date between p_from and p_to
    ),
    totals as (
        select r.product_id,
               count(*)::integer as n,
               sum(r.lbs) as lbs,
               round(sum(r.lbs * r.cost) / sum(r.lbs), 4) as average
        from r
        group by r.product_id
    ),
    lowest as (
        select distinct on (r.product_id) r.product_id, r.cost, r.vendor, r.received_date
        from r
        order by r.product_id, r.cost, r.received_date desc, r.receipt_seq desc
    ),
    highest as (
        select distinct on (r.product_id) r.product_id, r.cost, r.vendor, r.received_date
        from r
        order by r.product_id, r.cost desc, r.received_date desc, r.receipt_seq desc
    )
    select p.id, p.code, p.description,
           coalesce(t.n, 0),
           coalesce(t.lbs, 0),
           t.average,
           lo.cost, lo.vendor, lo.received_date,
           hi.cost, hi.vendor, hi.received_date
    from public.products p
    left join totals t on t.product_id = p.id
    left join lowest lo on lo.product_id = p.id
    left join highest hi on hi.product_id = p.id
    where p.kind = 'raw' and (p.active or t.product_id is not null)
    order by p.code;
end $$;
revoke all on function public.raw_cost_report(date, date)
    from public, anon, authenticated, service_role;
grant execute on function public.raw_cost_report(date, date) to authenticated;
