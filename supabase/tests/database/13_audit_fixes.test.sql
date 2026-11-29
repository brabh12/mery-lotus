-- Audit fixes (20261130090000_audit_fixes.sql): quotes not outstanding (M1), deposit capped to
-- the total (M2), category moves audited (M5), admins cannot delete orders (S6), settings row
-- without the seed (P3), direction marks in phone numbers (P7).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(18);

-- ---------------------------------------------------------------------------------------------
-- P3. Settings row (created by the migration, placeholders filled by the seed)
-- ---------------------------------------------------------------------------------------------
select is((select count(*) from public.settings), 1::bigint, 'the settings row exists');
select is(
  (select row(deposit_percent, payment_info like 'TODO_CLIENT%', closed_message is not null)::text
   from public.settings),
  row(30, true, true)::text,
  'the seed placeholders landed on the row the migration created'
);

-- ---------------------------------------------------------------------------------------------
-- P7. Direction marks
-- ---------------------------------------------------------------------------------------------
select is(public.normalize_phone_dz(U&'\202B+213 550 12 34 56\202C'), '0550123456', 'U+202B / U+202C stripped');
select is(public.normalize_phone_dz(U&'\20660550-12-34-56\2069'), '0550123456', 'U+2066 / U+2069 stripped');
select is(
  public.normalize_phone_dz(
    U&'\202A0\202B5\202C5\202D0\202E1\20662\20673\20684\20695\200E6\200F'
  ),
  '0550123456',
  'every mark: U+200E, U+200F, U+202A-202E, U+2066-2069'
);
select is(public.normalize_phone_dz('(0550) 12.34.56'), '0550123456', 'spaces, dots and brackets still stripped');

-- ---------------------------------------------------------------------------------------------
-- Fixture
-- ---------------------------------------------------------------------------------------------
truncate public.payments, public.order_events, public.order_items, public.order_attachments,
         public.orders, public.order_ref_counters cascade;

insert into auth.users (id, email) values ('a0000000-0000-4000-8000-000000000013', 'audit-admin@example.test');
insert into public.admins (user_id) values ('a0000000-0000-4000-8000-000000000013');
update public.settings set deposit_percent = 30, deposit_min_subtotal = 0;
insert into public.categories (id, name) values
  ('c0000000-0000-4000-8000-000000000131', 'TEST 13 شموع'),
  ('c0000000-0000-4000-8000-000000000132', 'TEST 13 باقات');

-- A quote: the custom line has no price yet, the delivery fee is charged.
insert into public.orders (id, customer_name, customer_phone, delivery_fee, is_quote)
values ('d0000000-0000-4000-8000-000000000131', 'زبونة عرض', '0550000131', 400, true);
insert into public.order_items (order_id, name_snapshot, qty, unit_price_snapshot, is_custom_quote)
values ('d0000000-0000-4000-8000-000000000131', 'باقة حسب الطلب', 1, 0, true);
-- A priced order: 2000 + 400 owed.
insert into public.orders (id, customer_name, customer_phone, delivery_fee)
values ('d0000000-0000-4000-8000-000000000132', 'زبونة', '0550000132', 400);
insert into public.order_items (order_id, name_snapshot, qty, unit_price_snapshot)
values ('d0000000-0000-4000-8000-000000000132', 'شمعة', 1, 2000);

create function pg_temp.manual(p_key text, p_items jsonb, p_patch jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'idempotency_key', p_key,
    'customer', jsonb_build_object('name', 'أمينة', 'phone', '0661000013'),
    'items', p_items
  ) || p_patch
$$;

create function pg_temp.line(p_cat text, p_qty integer, p_price bigint) returns jsonb language sql as $$
  select jsonb_build_object('name', 'شمعة', 'category_id', 'c0000000-0000-4000-8000-00000000013' || p_cat,
                            'qty', p_qty, 'unit_price', p_price)
$$;

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000013","role":"authenticated"}', true);
set local role authenticated;

-- ---------------------------------------------------------------------------------------------
-- M1. Quotes are not outstanding
-- ---------------------------------------------------------------------------------------------
select is(
  (select row(balance, is_open)::text from public.order_balances
   where order_id = 'd0000000-0000-4000-8000-000000000131'),
  row(400::bigint, false)::text,
  'an unpriced quote is not an open balance'
);
select is(
  (select row(s ->> 'outstanding', s ->> 'outstanding_count')::text
   from public.finance_summary(public.shop_today(), public.shop_today()) s),
  row('2400', '1')::text,
  'finance_summary.outstanding leaves the quote out'
);
select ok(
  (select 'security_invoker=true' = any (c.reloptions) from pg_class c where c.oid = 'public.order_balances'::regclass)
  and has_table_privilege('authenticated', 'public.order_balances', 'SELECT')
  and not has_table_privilege('authenticated', 'public.order_balances', 'INSERT,UPDATE,DELETE'),
  'order_balances stays security invoker and read-only'
);

-- ---------------------------------------------------------------------------------------------
-- S6. Admins cannot delete orders
-- ---------------------------------------------------------------------------------------------
select throws_ok(
  $$delete from public.orders where id = 'd0000000-0000-4000-8000-000000000132'$$,
  '42501', null, 'an admin cannot delete an order (cancel it instead)'
);

-- ---------------------------------------------------------------------------------------------
-- M2. Deposit capped to the total
-- ---------------------------------------------------------------------------------------------
-- 5 x 2000 = 10000, discount 8000, fee 600: total 2600, the 30% rule gives 3000.
create temp table m_rule as
select public.admin_create_order(pg_temp.manual('audit13-rule', jsonb_build_array(pg_temp.line('1', 5, 2000)),
  '{"discount": 8000, "delivery": {"type": "home", "fee": 600}}')) as res;
select is(
  (select row(total, deposit_required)::text from public.orders where id = (select (res ->> 'order_id')::uuid from m_rule)),
  row(2600::bigint, 2600::bigint)::text,
  'create: the deposit rule is capped to the total'
);

create temp table m_typed as
select public.admin_create_order(pg_temp.manual('audit13-typed', jsonb_build_array(pg_temp.line('1', 1, 2000)),
  '{"deposit_required": 9999}')) as res;
select is(
  (select deposit_required from public.orders where id = (select (res ->> 'order_id')::uuid from m_typed)),
  2000::bigint,
  'create: a typed deposit above the total is capped'
);

create temp table m_plain as
select public.admin_create_order(pg_temp.manual('audit13-plain', jsonb_build_array(pg_temp.line('1', 1, 2000)),
  '{"delivery": {"type": "home", "fee": 600}}')) as res;
select is(
  (select deposit_required from public.orders where id = (select (res ->> 'order_id')::uuid from m_plain)),
  600::bigint,
  'create: a deposit below the total is unchanged'
);

-- Lines 1 x 2000 and 2 x 2000, typed deposit 5000, no delivery: total 6000.
create temp table m_edit as
select public.admin_create_order(pg_temp.manual('audit13-edit',
  jsonb_build_array(pg_temp.line('1', 1, 2000), pg_temp.line('1', 2, 2000)),
  '{"deposit_required": 5000}')) as res;
create temp table m_lines as
select i.id, i.sort_order from public.order_items i where i.order_id = (select (res ->> 'order_id')::uuid from m_edit);

select public.admin_delete_order_item((select (res ->> 'order_id')::uuid from m_edit),
                                      (select id from m_lines where sort_order = 2));
select is(
  (select row(total, deposit_required)::text from public.orders where id = (select (res ->> 'order_id')::uuid from m_edit)),
  row(2000::bigint, 2000::bigint)::text,
  'line removed: the deposit comes down to the new total'
);
select is(
  (select row(old ->> 'deposit_required', new ->> 'deposit_required')::text from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from m_edit) and type = 'money_changed'
     and new ? 'deposit_required'),
  row('5000', '2000')::text,
  'the capped deposit is in the audit log'
);

select public.admin_save_order_item((select (res ->> 'order_id')::uuid from m_edit),
  jsonb_build_object('id', (select id from m_lines where sort_order = 1), 'qty', 1, 'unit_price', 1500));
select is(
  (select deposit_required from public.orders where id = (select (res ->> 'order_id')::uuid from m_edit)),
  1500::bigint,
  'line edited: the deposit comes down to the new total'
);

select public.admin_save_order_item((select (res ->> 'order_id')::uuid from m_edit),
  jsonb_build_object('id', (select id from m_lines where sort_order = 1), 'qty', 3, 'unit_price', 1500));
select is(
  (select row(total, deposit_required)::text from public.orders where id = (select (res ->> 'order_id')::uuid from m_edit)),
  row(4500::bigint, 1500::bigint)::text,
  'a larger total never raises the deposit by itself'
);

-- ---------------------------------------------------------------------------------------------
-- M5. Category move audited
-- ---------------------------------------------------------------------------------------------
select public.admin_save_order_item((select (res ->> 'order_id')::uuid from m_edit),
  jsonb_build_object('id', (select id from m_lines where sort_order = 1), 'qty', 3, 'unit_price', 1500,
                     'category_id', 'c0000000-0000-4000-8000-000000000132'));
select is(
  (select row(old ->> 'category_id', new ->> 'category_id')::text from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from m_edit) and type = 'item_updated'
   order by id desc limit 1),
  row('c0000000-0000-4000-8000-000000000131', 'c0000000-0000-4000-8000-000000000132')::text,
  'moving a line to another category is logged'
);

reset role;

select * from finish();
rollback;
