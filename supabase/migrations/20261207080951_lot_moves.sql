-- Lot locations: a list of places, the record of every move of a raw lot or a
-- finished lot, each lot's last recorded place, and move_lot, the one operation
-- that moves a lot. A move changes no lbs and no cost.
--
-- The new tables, the identity sequence, the view, and the function revoke the
-- local default privileges before they grant.

-- ------------------------------------------------------------
-- 1. The places
-- ------------------------------------------------------------

-- Master data, as vendors: operators and service_role insert and rename, no
-- role deletes. A name has 1 to 40 characters, no white space at either end,
-- and is unique ignoring letter case.
create table public.locations (
    id         uuid primary key default gen_random_uuid(),
    name       text not null
               constraint locations_name_shape check (
                   char_length(name) between 1 and 40 and name = btrim(name, E' \t\r\n')),
    created_at timestamptz not null default now()
);
create unique index locations_name_unique on public.locations (lower(name));

revoke all on table public.locations from public, anon, authenticated, service_role;
grant select, insert, update on table public.locations to authenticated, service_role;
alter table public.locations enable row level security;
create policy operators_select on public.locations
    for select to authenticated using ((select private.is_operator()));
create policy operators_insert on public.locations
    for insert to authenticated with check ((select private.is_operator()));
create policy operators_update on public.locations
    for update to authenticated
    using ((select private.is_operator())) with check ((select private.is_operator()));

-- ------------------------------------------------------------
-- 2. The record of moves
-- ------------------------------------------------------------

-- One row per move of one raw lot or one finished lot. from_location_id is
-- empty for a lot's first move; to_location_id is always set, so a lot never
-- returns to no location. moved_by is the caller's user id, empty for a move a
-- database login made. move_seq orders moves: two in one transaction share a
-- time. Only move_lot writes here, and it only inserts.
create table public.lot_moves (
    id                uuid primary key default gen_random_uuid(),
    lot_id            uuid references public.lots(id),
    finished_goods_id uuid references public.finished_goods(id),
    from_location_id  uuid references public.locations(id),
    to_location_id    uuid not null references public.locations(id),
    moved_by          uuid,
    moved_at          timestamptz not null default now(),
    move_seq          bigint generated always as identity
                      constraint lot_moves_move_seq_unique unique,
    constraint lot_moves_one_stock check (num_nonnulls(lot_id, finished_goods_id) = 1),
    constraint lot_moves_moves check (from_location_id <> to_location_id)
);
create index lot_moves_lot on public.lot_moves (lot_id, move_seq);
create index lot_moves_finished_goods on public.lot_moves (finished_goods_id, move_seq);

revoke all on table public.lot_moves from public, anon, authenticated, service_role;
revoke all on sequence public.lot_moves_move_seq_seq
    from public, anon, authenticated, service_role;
alter table public.lot_moves enable row level security;
create policy operators_select on public.lot_moves
    for select to authenticated using ((select private.is_operator()));
grant select on table public.lot_moves to authenticated, service_role;

-- ------------------------------------------------------------
-- 3. Each lot's last recorded place
-- ------------------------------------------------------------

-- One row per raw lot or finished lot with at least one move: the place of its
-- move with the highest move_seq. The only place the latest move is chosen.
--
-- One branch per kind, each picking on its own id column, so a filter on kind
-- and stock_id reaches lot_moves_lot or lot_moves_finished_goods: a lookup of
-- one lot reads that lot's moves, not the whole history.
create view public.v_lot_locations with (security_invoker = true) as
select
    'raw'::text as kind,
    m.lot_id as stock_id,
    m.to_location_id as location_id,
    l.name as location
from (
    select distinct on (lot_id) lot_id, to_location_id
    from public.lot_moves
    where lot_id is not null
    order by lot_id, move_seq desc
) m
join public.locations l on l.id = m.to_location_id
union all
select
    'finished'::text,
    m.finished_goods_id,
    m.to_location_id,
    l.name
from (
    select distinct on (finished_goods_id) finished_goods_id, to_location_id
    from public.lot_moves
    where finished_goods_id is not null
    order by finished_goods_id, move_seq desc
) m
join public.locations l on l.id = m.to_location_id;

revoke all on public.v_lot_locations from public, anon, authenticated, service_role;
grant select on public.v_lot_locations to authenticated, service_role;

-- ------------------------------------------------------------
-- 4. move_lot
-- ------------------------------------------------------------

-- Moves a whole raw lot ('raw', a lots id) or finished lot ('finished', a
-- finished_goods id) to a location. Locks: the lot's product-level row first,
-- as every operation that locks a lot takes it (the raw product's
-- inventory_balances row, or the finished product's products row), then the
-- lot's own row. The state checks run after the locks, so a move queued behind
-- an adjustment, a void, or a reversal reads what that change left. The
-- refusals run in this order: the kind, no location, an unknown location, a
-- lot that does not exist, void or reversed, no lbs left, already there.
create function public.move_lot(p_kind text, p_stock_id uuid, p_location_id uuid)
returns public.lot_moves
language plpgsql security definer
set search_path = ''
as $$
declare
    v_product uuid;
    v_lot     public.lots;
    v_fg      public.finished_goods;
    v_batch   public.production_batches;
    v_label   text;
    v_lbs     numeric;
    v_to      text;
    v_from    uuid;
    v_move    public.lot_moves;
begin
    perform private.assert_caller('move_lot');

    if p_kind is null or p_kind not in ('raw', 'finished') then
        raise exception 'move_lot: Invalid kind, use raw or finished';
    end if;
    if p_location_id is null then
        raise exception 'move_lot: Choose a location';
    end if;
    select name into v_to from public.locations where id = p_location_id;
    if not found then
        raise exception 'move_lot: That location doesn''t exist';
    end if;

    if p_kind = 'raw' then
        select product_id into v_product from public.lots where id = p_stock_id;
        if not found then
            raise exception 'move_lot: Lot % not found', p_stock_id;
        end if;
        perform 1 from public.inventory_balances where product_id = v_product for update;
        select * into v_lot from public.lots where id = p_stock_id for update;
        v_label := 'Lot ' || v_lot.lot_number;
        if v_lot.voided_at is not null then
            raise exception 'move_lot: % is void', v_label;
        end if;
        v_lbs := v_lot.remaining_lbs;
    else
        select finished_product_id into v_product from public.finished_goods where id = p_stock_id;
        if not found then
            raise exception 'move_lot: Finished lot % not found', p_stock_id;
        end if;
        -- NO KEY UPDATE, as record_sale and reverse_batch take it.
        perform 1 from public.products where id = v_product for no key update;
        select * into v_fg from public.finished_goods where id = p_stock_id for update;
        select * into v_batch from public.production_batches where id = v_fg.batch_id;
        v_label := 'Batch ' || v_batch.batch_number;
        if v_batch.reversed_at is not null then
            raise exception 'move_lot: % is reversed', v_label;
        end if;
        v_lbs := v_fg.lbs_remaining;
    end if;

    if v_lbs <= 0 then
        raise exception 'move_lot: % has no lbs left', v_label;
    end if;

    select location_id into v_from
    from public.v_lot_locations
    where kind = p_kind and stock_id = p_stock_id;
    if v_from = p_location_id then
        raise exception 'move_lot: % is already recorded at %', v_label, v_to;
    end if;

    insert into public.lot_moves (lot_id, finished_goods_id, from_location_id, to_location_id, moved_by)
    values (
        case when p_kind = 'raw' then p_stock_id end,
        case when p_kind = 'finished' then p_stock_id end,
        v_from,
        p_location_id,
        auth.uid())
    returning * into v_move;

    return v_move;
end $$;
revoke all on function public.move_lot(text, uuid, uuid)
    from public, anon, authenticated, service_role;
grant execute on function public.move_lot(text, uuid, uuid) to authenticated;
