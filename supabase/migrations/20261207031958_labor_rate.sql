-- The one hourly labor rate that produce_batch costs a crew at. It changes only
-- through set_labor_rate, so the operator's caller check guards every write, and
-- service_role reads it but never writes it.

create table public.labor_rate (
    id            boolean primary key default true check (id),
    rate_per_hour numeric(5,2) not null check (rate_per_hour > 0),
    updated_at    timestamptz not null default now()
);
comment on table public.labor_rate is
    'The one labor rate, in dollars per hour. At most one row; written only by set_labor_rate.';

revoke all on table public.labor_rate from public, anon, authenticated, service_role;
alter table public.labor_rate enable row level security;
create policy operators_select on public.labor_rate
    for select to authenticated using ((select private.is_operator()));
grant select on table public.labor_rate to authenticated, service_role;

-- Sets the rate, replacing any rate already set. A batch saved earlier keeps the
-- rate it was costed with.
create function public.set_labor_rate(p_rate numeric)
returns public.labor_rate
language plpgsql security definer
set search_path = ''
as $$
declare
    v_row public.labor_rate;
begin
    perform private.assert_caller('set_labor_rate');

    if p_rate is null then
        raise exception 'set_labor_rate: invalid rate, a rate is required';
    end if;
    if p_rate = 'NaN'::numeric or p_rate = 'Infinity'::numeric or p_rate = '-Infinity'::numeric then
        raise exception 'set_labor_rate: invalid rate, must be a finite number';
    end if;
    if p_rate <= 0 then
        raise exception 'set_labor_rate: invalid rate, must be above 0';
    end if;
    if p_rate >= 1000 then
        raise exception 'set_labor_rate: invalid rate, must be below 1000';
    end if;
    if p_rate <> round(p_rate, 2) then
        raise exception 'set_labor_rate: invalid rate, has more than 2 decimal places';
    end if;

    insert into public.labor_rate (id, rate_per_hour, updated_at)
    values (true, p_rate, now())
    on conflict (id) do update
        set rate_per_hour = excluded.rate_per_hour, updated_at = excluded.updated_at
    returning * into v_row;

    return v_row;
end $$;
revoke all on function public.set_labor_rate(numeric)
    from public, anon, authenticated, service_role;
grant execute on function public.set_labor_rate(numeric) to authenticated;
