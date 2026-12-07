-- Lot location at entry: receive_lot, produce_batch, and confirm_import_draft
-- each take an optional location, last and null by default. Given one, each
-- refuses a location that does not exist before its first lock, and records
-- the new lot's first move in lot_moves in the same transaction, from no
-- location to the one given. The move changes no lbs and no cost. With no
-- location, each runs the statements it ran before this migration.
--
-- Each is dropped and created again with the new argument last, so one named
-- call never has two candidates, then revoked and granted as before. A call
-- that leaves the location out resolves to the one function and gets null, so
-- an app build from before this change keeps saving.
--
-- The first move waits on no lock beyond the operation's first one: the
-- location check is a plain read, and the insert's foreign keys take key-share
-- locks, on the new lot, which only this transaction can see, and on the
-- location, which a rename does not block (the name's uniqueness is an
-- expression index, so a rename is not a key update).

-- ------------------------------------------------------------
-- 1. receive_lot
-- ------------------------------------------------------------

drop function public.receive_lot(uuid, uuid, numeric, numeric, date, text, text);

-- Receive raw: insert a lot, then refresh the average from stock on hand.
create function public.receive_lot(
    p_product_id  uuid,
    p_vendor_id   uuid,
    p_weight_lbs  numeric,
    p_unit_cost   numeric,
    p_received    date default current_date,
    p_lot_number  text default null,
    p_notes       text default null,
    p_location_id uuid default null
) returns public.lots
language plpgsql security definer
set search_path = ''
as $$
declare
    v_lot    public.lots;
    v_kind   text;
    v_active boolean;
    v_prior  numeric;
    v_lot_no text;
begin
    perform private.assert_caller('receive_lot');

    if p_weight_lbs is null or p_weight_lbs = 'NaN'::numeric or p_weight_lbs <= 0 then
        raise exception 'receive_lot: invalid weight, must be above 0';
    end if;
    if p_unit_cost is null or p_unit_cost = 'NaN'::numeric or p_unit_cost < 0 then
        raise exception 'receive_lot: invalid unit cost, must be 0 or above';
    end if;
    if p_received is null then
        raise exception 'receive_lot: invalid received date';
    end if;

    select kind, active into v_kind, v_active from public.products where id = p_product_id;
    if v_kind is distinct from 'raw' then
        raise exception 'receive_lot: invalid product %, not a raw product', p_product_id;
    end if;
    if not v_active then
        raise exception 'receive_lot: product % is inactive', p_product_id;
    end if;

    if p_vendor_id is null
       or not exists (select 1 from public.vendors where id = p_vendor_id) then
        raise exception 'receive_lot: invalid vendor %', p_vendor_id;
    end if;

    if p_location_id is not null
       and not exists (select 1 from public.locations where id = p_location_id) then
        raise exception 'receive_lot: That location doesn''t exist';
    end if;

    -- Lock the balance row before reading it, so writers on this raw product queue up.
    insert into public.inventory_balances(product_id) values (p_product_id)
    on conflict (product_id) do nothing;

    select moving_avg_cost into v_prior
    from public.inventory_balances where product_id = p_product_id for update;

    v_lot_no := coalesce(p_lot_number,
        'L-' || to_char(p_received, 'YYYYMMDD') || '-' || substr(gen_random_uuid()::text, 1, 6));

    insert into public.lots(lot_number, product_id, vendor_id, received_date,
                            weight_lbs, unit_cost, remaining_lbs, prior_avg_cost, notes)
    values (v_lot_no, p_product_id, p_vendor_id, p_received,
            p_weight_lbs, p_unit_cost, p_weight_lbs, v_prior, p_notes)
    returning * into v_lot;

    perform private.refresh_balance(p_product_id);

    -- The lot's first move. moved_at keeps its default, now(), which is also
    -- the lot's created_at: a move with moved_at equal to its lot's
    -- created_at was made with the save, as a later move on Today is not.
    if p_location_id is not null then
        insert into public.lot_moves (lot_id, to_location_id, moved_by)
        values (v_lot.id, p_location_id, auth.uid());
    end if;

    return v_lot;
end $$;
revoke all on function public.receive_lot(uuid, uuid, numeric, numeric, date, text, text, uuid)
    from public, anon, authenticated, service_role;
grant execute on function public.receive_lot(uuid, uuid, numeric, numeric, date, text, text, uuid)
    to authenticated;

-- ------------------------------------------------------------
-- 2. produce_batch
-- ------------------------------------------------------------

drop function public.produce_batch(uuid, numeric, numeric, date, text, text, numeric, numeric);

-- The batch's location goes to its finished lot.
create function public.produce_batch(
    p_finished_product_id uuid,
    p_raw_lbs_in          numeric,
    p_finished_lbs_out    numeric default null,   -- measured yield; null => computed from shrink
    p_production_date     date default current_date,
    p_batch_number        text default null,
    p_notes               text default null,
    p_crew_size           numeric default null,   -- numeric, so a fraction gets this function's own message
    p_crew_hours          numeric default null,
    p_location_id         uuid default null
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
    v_finished_id    uuid;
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

    if p_location_id is not null
       and not exists (select 1 from public.locations where id = p_location_id) then
        raise exception 'produce_batch: That location doesn''t exist';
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

    -- The finished lot's first move. moved_at keeps its default, now(), which
    -- is also the batch's created_at. The lot's id is read here, not returned
    -- by the insert above, so a call with no location runs the base's statements.
    if p_location_id is not null then
        select id into v_finished_id from public.finished_goods where batch_id = v_batch.id;
        insert into public.lot_moves (finished_goods_id, to_location_id, moved_by)
        values (v_finished_id, p_location_id, auth.uid());
    end if;

    return v_batch;
end $$;
revoke all on function public.produce_batch(uuid, numeric, numeric, date, text, text, numeric, numeric, uuid)
    from public, anon, authenticated, service_role;
grant execute on function public.produce_batch(uuid, numeric, numeric, date, text, text, numeric, numeric, uuid)
    to authenticated;

-- ------------------------------------------------------------
-- 3. confirm_import_draft
-- ------------------------------------------------------------

-- Value checks first, then the draft row lock. A second concurrent call waits
-- on the lock, finds the draft confirmed, and is refused. Lines enter in
-- (product id, line number) order, so two saves never lock products in
-- opposite orders and one product's lines keep their line order. Each
-- receive_lot call re-raises its refusal with the line's number; the raise
-- rolls back every lot made so far. The one location, checked after the value
-- checks, goes to every lot the draft saves.
drop function public.confirm_import_draft(uuid, jsonb);

create function public.confirm_import_draft(
    p_draft_id    uuid,
    p_lines       jsonb,
    p_location_id uuid default null
) returns setof public.lots
language plpgsql security definer
set search_path = ''
as $$
declare
    c_uuid   constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
    c_number constant text := '^-?([0-9]+\.?[0-9]*|\.[0-9]+)$';
    v_draft public.import_drafts;
    v_line  jsonb;
    v_pos   int;
    v_no    int;
    v_id    uuid;
    v_seen  uuid[] := '{}';
    v_field text;
    v_text  text;
    v_lot   public.lots;
    r       record;
begin
    perform private.assert_caller('confirm_import_draft');

    if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
        raise exception 'confirm_import_draft: no line to save';
    end if;

    for v_line, v_pos in
        select e.value, e.ordinality::int
        from jsonb_array_elements(p_lines) with ordinality as e(value, ordinality)
        order by e.ordinality
    loop
        if jsonb_typeof(v_line) <> 'object' then
            raise exception 'confirm_import_draft: line % is not an object', v_pos;
        end if;

        v_text := v_line ->> 'line_id';
        if v_text is null then
            raise exception 'confirm_import_draft: line % is missing line_id', v_pos;
        end if;
        if v_text !~* c_uuid then
            raise exception 'confirm_import_draft: line % has a line_id that is not a valid id', v_pos;
        end if;
        v_id := v_text::uuid;
        if v_id = any (v_seen) then
            raise exception 'confirm_import_draft: line % is given twice', v_id;
        end if;
        v_seen := v_seen || v_id;

        -- Name the line by its number in the draft when it is one of its lines.
        select d.line_no into v_no
        from public.import_draft_lines d
        where d.id = v_id and d.import_draft_id = p_draft_id;
        v_no := coalesce(v_no, v_pos);

        foreach v_field in array array['product_id', 'vendor_id', 'weight_lbs', 'unit_cost', 'received_date'] loop
            v_text := v_line ->> v_field;
            if v_text is null then
                raise exception 'confirm_import_draft: line % is missing %', v_no, v_field;
            end if;
            if v_field in ('product_id', 'vendor_id') and v_text !~* c_uuid then
                raise exception 'confirm_import_draft: line % % is not a valid id', v_no, v_field;
            end if;
            if v_field in ('weight_lbs', 'unit_cost') and v_text !~ c_number then
                raise exception 'confirm_import_draft: line % % is not a number', v_no, v_field;
            end if;
            if v_field = 'received_date' then
                begin
                    if v_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
                        raise exception 'bad date format';
                    end if;
                    perform v_text::date;
                exception when others then
                    raise exception 'confirm_import_draft: line % received_date is not a valid date', v_no;
                end;
            end if;
        end loop;
    end loop;

    if p_location_id is not null
       and not exists (select 1 from public.locations where id = p_location_id) then
        raise exception 'confirm_import_draft: That location doesn''t exist';
    end if;

    select * into v_draft from public.import_drafts where id = p_draft_id for update;
    if not found then
        raise exception 'confirm_import_draft: draft % not found', p_draft_id;
    end if;
    if v_draft.status <> 'pending' then
        raise exception 'confirm_import_draft: draft % is already saved or discarded', p_draft_id;
    end if;

    foreach v_id in array v_seen loop
        if not exists (
            select 1 from public.import_draft_lines d
            where d.id = v_id and d.import_draft_id = p_draft_id
        ) then
            raise exception 'confirm_import_draft: line % is not in this draft', v_id;
        end if;
    end loop;

    for r in
        select e.value as given, d.id as line_id, d.line_no
        from jsonb_array_elements(p_lines) e(value)
        join public.import_draft_lines d on d.id = (e.value ->> 'line_id')::uuid
        order by (e.value ->> 'product_id')::uuid, d.line_no
    loop
        begin
            v_lot := public.receive_lot(
                p_product_id  => (r.given ->> 'product_id')::uuid,
                p_vendor_id   => (r.given ->> 'vendor_id')::uuid,
                p_weight_lbs  => (r.given ->> 'weight_lbs')::numeric,
                p_unit_cost   => (r.given ->> 'unit_cost')::numeric,
                p_received    => (r.given ->> 'received_date')::date,
                p_location_id => p_location_id
            );
        exception when others then
            raise exception using
                message = format('line %s: %s', r.line_no, sqlerrm),
                errcode = sqlstate;
        end;
        update public.import_draft_lines
        set status = 'saved', lot_id = v_lot.id
        where id = r.line_id;
    end loop;

    update public.import_draft_lines
    set status = 'skipped'
    where import_draft_id = p_draft_id and status = 'pending';

    update public.import_drafts
    set status = 'confirmed', settled_at = now()
    where id = p_draft_id;

    return query
        select l.*
        from public.lots l
        join public.import_draft_lines d on d.lot_id = l.id
        where d.import_draft_id = p_draft_id
        order by d.line_no;
end $$;
revoke all on function public.confirm_import_draft(uuid, jsonb, uuid)
    from public, anon, authenticated, service_role;
grant execute on function public.confirm_import_draft(uuid, jsonb, uuid) to authenticated;
