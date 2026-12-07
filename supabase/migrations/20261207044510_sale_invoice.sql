-- Customer invoices: payment terms on each customer, the business's own details
-- for the invoice header, and one invoice row per sale with a customer. The view
-- computes each figure; the app only reads it and rounds for display.

-- Payment terms in whole days. 0 means due on receipt.
alter table public.customers
    add column payment_terms_days integer not null default 0
    constraint customers_payment_terms_days_range check (payment_terms_days between 0 and 365);

-- The business's own name, address, and phone, printed on every invoice. The key
-- is always true, so a second record is a key conflict. Each field needs a
-- character that is not white space. No timestamp: nothing would keep one current
-- on a direct update.
create table public.business_details (
    id            boolean primary key default true
                  constraint business_details_one_record check (id),
    business_name text not null constraint business_details_name_set check (business_name ~ '\S'),
    address       text not null constraint business_details_address_set check (address ~ '\S'),
    phone         text not null constraint business_details_phone_set check (phone ~ '\S')
);

-- Master data, as in the access lockdown: operators and service_role may insert
-- and update it, no role may delete it.
revoke all on public.business_details from public, anon, authenticated, service_role;
grant select, insert, update on public.business_details to authenticated, service_role;
alter table public.business_details enable row level security;
create policy operators_select on public.business_details
    for select to authenticated using ((select private.is_operator()));
create policy operators_insert on public.business_details
    for insert to authenticated with check ((select private.is_operator()));
create policy operators_update on public.business_details
    for update to authenticated
    using ((select private.is_operator())) with check ((select private.is_operator()));

-- One row per sale that has a customer, voided or not. A sale holds one product
-- at one price, so the group is one row. The total is exact; the due date is the
-- sale date plus the customer's terms. No cost column and no customer notes.
create view public.v_sale_invoice with (security_invoker = true) as
select
    s.id as sale_id, s.sale_number, s.sale_date,
    c.name as customer,
    fp.code as product_code, fp.description as product,
    sum(si.lbs_sold) as lbs_sold,
    min(si.price_per_lb) as price_per_lb,
    sum(si.lbs_sold * si.price_per_lb) as total,
    c.payment_terms_days,
    s.sale_date + c.payment_terms_days as due_date,
    s.voided_at
from public.sales s
join public.customers c       on c.id = s.customer_id
join public.sale_items si     on si.sale_id = s.id
join public.finished_goods fg on fg.id = si.finished_goods_id
join public.products fp       on fp.id = fg.finished_product_id
group by s.id, c.id, fp.id;

revoke all on public.v_sale_invoice from public, anon, authenticated, service_role;
grant select on public.v_sale_invoice to authenticated, service_role;
