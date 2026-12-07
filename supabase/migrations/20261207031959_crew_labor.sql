-- A batch may be saved with the crew that worked it. With a labor rate set, the
-- crew's hours at that rate replace the product's `labor` fee for that batch, and
-- the batch keeps the rate it was costed with. With no crew, or no rate, a batch
-- costs what it did before this migration.

alter table public.production_batches
    add column crew_size             integer,
    add column crew_hours            numeric(5,2),
    add column labor_rate_per_hour   numeric(5,2),
    add column labor_per_finished_lb numeric(12,4),
    add constraint production_batches_crew_size_range
        check (crew_size between 1 and 999),
    add constraint production_batches_crew_hours_positive
        check (crew_hours > 0),
    add constraint production_batches_crew_pair
        check ((crew_size is null) = (crew_hours is null)),
    add constraint production_batches_labor_pair
        check ((labor_rate_per_hour is null) = (labor_per_finished_lb is null)),
    add constraint production_batches_labor_rate_positive
        check (labor_rate_per_hour > 0),
    add constraint production_batches_labor_per_lb_not_negative
        check (labor_per_finished_lb >= 0),
    add constraint production_batches_labor_needs_crew
        check (labor_rate_per_hour is null or crew_size is not null);

comment on column public.production_batches.labor_per_finished_lb is
    'Crew size x crew hours x the labor rate, divided by finished lbs out, rounded to 4 decimals. Null when the batch was not costed with crew labor.';

-- A new signature replaces the old one, so one named call never has two candidates.
drop function public.produce_batch(uuid, numeric, numeric, date, text, text);

create function public.produce_batch(
    p_finished_product_id uuid,
    p_raw_lbs_in          numeric,
    p_finished_lbs_out    numeric default null,   -- measured yield; null => computed from shrink
    p_production_date     date default current_date,
    p_batch_number        text default null,
    p_notes               text default null,
    p_crew_size           numeric default null,   -- numeric, so a fraction gets this function's own message
    p_crew_hours          numeric default null
) returns public.production_batches
language plpgsql security definer
set search_path = ''
as $$
declare
    v_raw_product_id uuid;
    v_shrink         numeric;
    v_active         boolean;
    v_raw_active     boolean;
    v_finished_out   numeric;
    v_need           numeric;
    v_raw_cost_total numeric := 0;
    v_lot            record;
    v_take           numeric;
    v_proc_fee       numeric;
    v_batch          public.production_batches;
    v_batch_no       text;
    v_cost_per_lb    numeric;
    v_avail          numeric;
    v_rate           numeric;
    v_labor          numeric;
begin
    perform private.assert_caller('produce_batch');

    if p_raw_lbs_in is null or p_raw_lbs_in = 'NaN'::numeric or p_raw_lbs_in <= 0 then
        raise exception 'produce_batch: invalid raw lbs in, must be above 0';
    end if;
    if p_finished_lbs_out is not null
       and (p_finished_lbs_out = 'NaN'::numeric
            or p_finished_lbs_out <= 0
            or p_finished_lbs_out > p_raw_lbs_in) then
        raise exception 'produce_batch: invalid measured yield, must be above 0 and at most raw lbs in';
    end if;
    if p_production_date is null then
        raise exception 'produce_batch: invalid production date';
    end if;
    if p_crew_size is null and p_crew_hours is not null then
        raise exception 'produce_batch: invalid crew, crew hours need a crew size';
    end if;
    if p_crew_size is not null and p_crew_hours is null then
        raise exception 'produce_batch: invalid crew, a crew size needs crew hours';
    end if;
    -- NaN sorts above every number, so the range checks refuse it too.
    if p_crew_size is not null
       and (p_crew_size = 'NaN'::numeric
            or p_crew_size < 1
            or p_crew_size >= 1000
            or p_crew_size <> trunc(p_crew_size)) then
        raise exception 'produce_batch: invalid crew size, must be a whole number from 1 to 999';
    end if;
    if p_crew_hours is not null
       and (p_crew_hours = 'NaN'::numeric
            or p_crew_hours <= 0
            or p_crew_hours >= 1000
            or p_crew_hours <> round(p_crew_hours, 2)) then
        raise exception 'produce_batch: invalid crew hours, must be above 0 and below 1000 with at most 2 decimal places';
    end if;

    select raw_product_id, shrink_pct, active
    into v_raw_product_id, v_shrink, v_active
    from public.products where id = p_finished_product_id and kind = 'finished';
    if not found or v_raw_product_id is null then
        raise exception 'produce_batch: invalid product %, not a finished product with a recipe', p_finished_product_id;
    end if;
    if not v_active then
        raise exception 'produce_batch: product % is inactive', p_finished_product_id;
    end if;

    select active into v_raw_active
    from public.products where id = v_raw_product_id and kind = 'raw';
    if v_raw_active is null then
        raise exception 'produce_batch: invalid raw input %, not a raw product', v_raw_product_id;
    end if;
    if not v_raw_active then
        raise exception 'produce_batch: raw input % is inactive', v_raw_product_id;
    end if;

    -- Lock first, read stock after: a second writer on this raw product waits here.
    perform 1 from public.inventory_balances where product_id = v_raw_product_id for update;

    select coalesce(sum(remaining_lbs), 0) into v_avail
    from public.lots
    where product_id = v_raw_product_id
      and received_date <= p_production_date
      and remaining_lbs > 0;
    if v_avail < p_raw_lbs_in then
        raise exception 'produce_batch: shortfall, only % lbs raw available on or before %, need %',
            v_avail, p_production_date, p_raw_lbs_in;
    end if;

    v_finished_out := coalesce(p_finished_lbs_out, round(p_raw_lbs_in * (1 - v_shrink), 3));
    if v_finished_out <= 0 then
        raise exception 'produce_batch: invalid yield, finished lbs out would be 0';
    end if;

    -- The rate is read once; the batch keeps it, whatever rate is set later.
    if p_crew_size is not null then
        select rate_per_hour into v_rate from public.labor_rate;
    end if;

    v_batch_no := coalesce(p_batch_number,
        'B-' || to_char(p_production_date, 'YYYYMMDD') || '-' || substr(gen_random_uuid()::text, 1, 6));

    insert into public.production_batches(batch_number, finished_product_id, production_date,
        raw_lbs_in, shrink_pct_used, finished_lbs_out, raw_cost_total, cost_per_finished_lb, notes,
        crew_size, crew_hours)
    values (v_batch_no, p_finished_product_id, p_production_date,
        p_raw_lbs_in, v_shrink, v_finished_out, 0, 0, p_notes,
        p_crew_size::integer, p_crew_hours)
    returning * into v_batch;

    -- FIFO consumption: oldest received first, insertion order within a date.
    v_need := p_raw_lbs_in;
    for v_lot in
        select * from public.lots
        where product_id = v_raw_product_id
          and received_date <= p_production_date
          and remaining_lbs > 0
        order by received_date, receipt_seq
        for update
    loop
        exit when v_need <= 0;
        v_take := least(v_lot.remaining_lbs, v_need);

        insert into public.production_batch_lots(batch_id, lot_id, lbs_consumed, lot_unit_cost)
        values (v_batch.id, v_lot.id, v_take, v_lot.current_unit_cost);

        update public.lots set remaining_lbs = remaining_lbs - v_take where id = v_lot.id;
        v_raw_cost_total := v_raw_cost_total + v_take * v_lot.current_unit_cost;
        v_need := v_need - v_take;
    end loop;

    -- Second net behind the availability check.
    if v_need > 0 then
        raise exception 'produce_batch: shortfall, eligible lots ran out with % lbs still needed', v_need;
    end if;

    perform private.refresh_balance(v_raw_product_id);

    -- Costed with crew labor, the batch leaves out the product's `labor` fee.
    select coalesce(sum(pf.amount_per_lb), 0) into v_proc_fee
    from public.product_fees pf join public.fee_types ft on ft.id = pf.fee_type_id
    where pf.product_id = p_finished_product_id and ft.kind = 'processing'
      and (v_rate is null or ft.code <> 'labor');

    -- Dividing true raw cost by the smaller finished weight bakes shrinkage into cost/lb.
    -- Crew labor is rounded on its own and added after the rest is rounded, so
    -- correct_receipt's fee recovery (stored cost minus rounded raw cost per lb)
    -- returns the other fees plus crew labor exactly.
    if v_rate is not null then
        v_labor := round(p_crew_size * p_crew_hours * v_rate / v_finished_out, 4);
    end if;
    v_cost_per_lb := round(v_raw_cost_total / v_finished_out + v_proc_fee, 4) + coalesce(v_labor, 0);

    update public.production_batches
    set raw_cost_total = v_raw_cost_total, cost_per_finished_lb = v_cost_per_lb,
        labor_rate_per_hour = v_rate, labor_per_finished_lb = v_labor
    where id = v_batch.id returning * into v_batch;

    insert into public.finished_goods(batch_id, finished_product_id, lbs_produced, lbs_remaining, cost_per_lb, produced_date)
    values (v_batch.id, p_finished_product_id, v_finished_out, v_finished_out, v_cost_per_lb, p_production_date);

    return v_batch;
end $$;
revoke all on function public.produce_batch(uuid, numeric, numeric, date, text, text, numeric, numeric)
    from public, anon, authenticated, service_role;
grant execute on function public.produce_batch(uuid, numeric, numeric, date, text, text, numeric, numeric)
    to authenticated;
