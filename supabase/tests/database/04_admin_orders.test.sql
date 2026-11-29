-- Admin order functions: access, database-side pricing, audit trail, delivered confirmation,
-- cancel / return refunds, list filters.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(48);

-- ---------------------------------------------------------------------------------------------
-- Fixture
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-0000000000f1', 'orders-admin@example.test'),
  ('a0000000-0000-4000-8000-0000000000f2', 'orders-other@example.test');
insert into public.admins (user_id, display_name)
values ('a0000000-0000-4000-8000-0000000000f1', 'Admin');

insert into public.settings (id) values (true) on conflict (id) do nothing;
update public.settings set deposit_percent = 30, deposit_min_subtotal = 0,
  deposit_always_wedding = true, wedding_ready_days_before = 3, default_prep_days = 4;

insert into public.categories (id, name) values ('c0000000-0000-4000-8000-0000000000f1', 'TEST طلبيات');
insert into public.products (id, category_id, name, base_price, prep_days, is_custom_quote, is_wedding, is_active) values
  ('e0000000-0000-4000-8000-0000000000f1', 'c0000000-0000-4000-8000-0000000000f1', 'شمعة', 2000, 7, false, false, true),
  ('e0000000-0000-4000-8000-0000000000f2', 'c0000000-0000-4000-8000-0000000000f1', 'باقة حسب الطلب', 999, 12, true, false, true),
  ('e0000000-0000-4000-8000-0000000000f3', 'c0000000-0000-4000-8000-0000000000f1', 'منتج متوقف', 800, 5, false, false, false);
insert into public.product_options (id, product_id, group_name, name, price_delta) values
  ('f0000000-0000-4000-8000-0000000000f1', 'e0000000-0000-4000-8000-0000000000f1', 'الحجم', 'عادي', 0),
  ('f0000000-0000-4000-8000-0000000000f2', 'e0000000-0000-4000-8000-0000000000f1', 'الحجم', 'كبير', 500);

insert into public.wilayas (code, name_ar) values (16, 'الجزائر') on conflict (code) do nothing;
update public.delivery_companies set is_default = false;
insert into public.delivery_companies (id, name, is_default) values
  ('b0000000-0000-4000-8000-0000000000f1', 'TEST Admin Express', true);
insert into public.delivery_rates (company_id, wilaya_code, home_fee, office_fee) values
  ('b0000000-0000-4000-8000-0000000000f1', 16, 600, 400);

create function pg_temp.manual(p_key text, p_items jsonb, p_patch jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object(
    'idempotency_key', p_key,
    'customer', jsonb_build_object('name', 'أمينة  حداد', 'phone', '+213 661 00 00 01'),
    'delivery', jsonb_build_object('wilaya_code', 16, 'type', 'home', 'address', 'حي الأمل'),
    'items', p_items
  ) || p_patch
$$;

-- ---------------------------------------------------------------------------------------------
-- 1. Only admins
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"a0000000-0000-4000-8000-0000000000f2"}', true);
set local role authenticated;

select throws_ok(
  $q$ select public.admin_list_orders() $q$,
  '42501', 'ML_FORBIDDEN', 'a signed-in non-admin cannot list orders'
);
select throws_ok(
  $q$ select public.admin_create_order('{}'::jsonb) $q$,
  '42501', 'ML_FORBIDDEN', 'a signed-in non-admin cannot create an order'
);
select throws_ok(
  $q$ select public.admin_save_order_item(gen_random_uuid(), '{}'::jsonb) $q$,
  '42501', 'ML_FORBIDDEN', 'a signed-in non-admin cannot edit lines'
);
select throws_ok(
  $q$ select public.admin_delete_order_item(gen_random_uuid(), gen_random_uuid()) $q$,
  '42501', 'ML_FORBIDDEN', 'a signed-in non-admin cannot remove lines'
);
select throws_ok(
  $q$ select public.admin_close_order(gen_random_uuid(), 'cancelled', 'new') $q$,
  '42501', 'ML_FORBIDDEN', 'a signed-in non-admin cannot close an order'
);

reset role;
select ok(
  not has_function_privilege('anon', 'public.admin_create_order(jsonb)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public._admin_line(jsonb)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public._admin_lock_order(uuid, boolean)', 'EXECUTE'),
  'anon has no admin function and helpers are not callable'
);

select set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"a0000000-0000-4000-8000-0000000000f1"}', true);
set local role authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. Manual order: database prices, defaults, one audit event, idempotent
-- ---------------------------------------------------------------------------------------------
create temp table m1 as
select public.admin_create_order(pg_temp.manual(
  'manual-key-0001',
  jsonb_build_array(
    jsonb_build_object('product_id', 'e0000000-0000-4000-8000-0000000000f1', 'qty', 2,
      'option_ids', jsonb_build_array('f0000000-0000-4000-8000-0000000000f2')),
    jsonb_build_object('name', 'علبة خاصة', 'qty', 1, 'unit_price', 700)
  )
)) as res;
create temp table o1 as
select o.* from public.orders o, m1 where o.id = (m1.res ->> 'order_id')::uuid;

-- (2000 + 500) x 2 + 700 = 5700; home delivery 600; total 6300; deposit 30% of 5700 = 1710.
select results_eq(
  $q$ select subtotal, delivery_fee, total, deposit_required from o1 $q$,
  $q$ values (5700::bigint, 600::bigint, 6300::bigint, 1710::bigint) $q$,
  'prices, delivery fee and deposit come from the database when not typed'
);
select results_eq(
  $q$ select source::text, status::text, customer_name, customer_phone, due_date from o1 $q$,
  $q$ values ('admin', 'new', 'أمينة حداد', '0661000001', public.shop_today() + 7) $q$,
  'source admin, cleaned customer, due date from the longest preparation'
);
select ok(
  (select customer_id from o1) = (select id from public.customers where phone = '0661000001'),
  'the order is linked to the customer by phone'
);
select results_eq(
  $q$ select type, actor from public.order_events where order_id = (select id from o1) $q$,
  $q$ values ('created', 'a0000000-0000-4000-8000-0000000000f1'::uuid) $q$,
  'a manual order writes a single created event, signed by the admin'
);
select is(
  (select public.admin_create_order(pg_temp.manual(
     'manual-key-0001',
     jsonb_build_array(jsonb_build_object('name', 'أخرى', 'qty', 1, 'unit_price', 1))
   )) ->> 'duplicate'),
  'true',
  'the same key returns the first order'
);
select is(
  (select count(*) from public.orders where customer_phone = '0661000001'),
  1::bigint,
  'no second order was created'
);

create temp table m2 as
select public.admin_create_order(pg_temp.manual(
  'manual-key-0002',
  jsonb_build_array(
    jsonb_build_object('product_id', 'e0000000-0000-4000-8000-0000000000f3', 'qty', 1, 'unit_price', 1234)
  ),
  jsonb_build_object(
    'status', 'delivered', 'discount', 34, 'deposit_required', 100,
    'due_date', '2026-12-31',
    'delivery', jsonb_build_object('wilaya_code', null, 'type', 'office', 'fee', null)
  )
)) as res;

select results_eq(
  $q$ select status::text, subtotal, delivery_fee, total, deposit_required, due_date,
             delivered_at is not null
      from public.orders where id = (select (res ->> 'order_id')::uuid from m2) $q$,
  $q$ values ('delivered', 1234::bigint, 0::bigint, 1200::bigint, 100::bigint, '2026-12-31'::date, true) $q$,
  'typed price, discount, deposit and date win; no wilaya means no fee; inactive product allowed'
);

select throws_ok(
  $q$ select public.admin_create_order(pg_temp.manual('manual-key-0003',
        jsonb_build_array(jsonb_build_object('name', 'بلا سعر', 'qty', 1)))) $q$,
  'ML_INVALID_PRICE', 'a free line needs a price'
);
select throws_ok(
  $q$ select public.admin_create_order(pg_temp.manual('manual-key-0004',
        jsonb_build_array(jsonb_build_object('name', 'x', 'qty', 1, 'unit_price', -5)))) $q$,
  'ML_INVALID_PRICE', 'negative prices are refused'
);
select throws_ok(
  $q$ select public.admin_create_order(pg_temp.manual('manual-key-0005',
        jsonb_build_array(jsonb_build_object('name', 'x', 'qty', 1, 'unit_price', 100)),
        '{"discount": 5000}'::jsonb)) $q$,
  'ML_DISCOUNT_TOO_HIGH', 'a discount larger than the order is refused'
);
select throws_ok(
  $q$ select public.admin_create_order(pg_temp.manual('manual-key-0006',
        jsonb_build_array(jsonb_build_object('product_id', 'e0000000-0000-4000-8000-0000000000f1', 'qty', 1,
          'option_ids', jsonb_build_array('f0000000-0000-4000-8000-0000000000f1', 'f0000000-0000-4000-8000-0000000000f2'))))) $q$,
  'ML_INVALID_OPTIONS', 'two options of one group are refused'
);

-- Quote: custom product without a price.
create temp table m3 as
select public.admin_create_order(pg_temp.manual(
  'manual-key-0007',
  jsonb_build_array(
    jsonb_build_object('id', 'x', 'product_id', 'e0000000-0000-4000-8000-0000000000f2', 'qty', 1)
  )
)) as res;
create temp table o3 as
select (res ->> 'order_id')::uuid as id from m3;
grant select on o3 to public;

select results_eq(
  $q$ select is_quote, subtotal, deposit_required from public.orders where id = (select id from o3) $q$,
  $q$ values (true, 0::bigint, 0::bigint) $q$,
  'an unpriced custom product makes a quote without deposit'
);

-- ---------------------------------------------------------------------------------------------
-- 3. Editing lines
-- ---------------------------------------------------------------------------------------------
select lives_ok(
  $q$ select public.admin_save_order_item((select id from o3), jsonb_build_object(
        'id', (select id from public.order_items where order_id = (select id from o3)),
        'qty', 2, 'unit_price', 1800, 'option_ids', null)) $q$,
  'pricing a quote line'
);
select results_eq(
  $q$ select is_quote, subtotal, total from public.orders where id = (select id from o3) $q$,
  $q$ values (false, 3600::bigint, 4200::bigint) $q$,
  'totals follow and the order is no longer a quote'
);
select is(
  (select count(*) from public.order_events
   where order_id = (select id from o3) and type in ('item_updated', 'money_changed')),
  2::bigint,
  'the price change is in the history'
);

select lives_ok(
  $q$ select public.admin_save_order_item((select id from o3), jsonb_build_object(
        'id', '99999999-0000-4000-8000-0000000000f1',
        'product_id', 'e0000000-0000-4000-8000-0000000000f1', 'qty', 1,
        'option_ids', jsonb_build_array('f0000000-0000-4000-8000-0000000000f2'))) $q$,
  'adding a product line'
);
select lives_ok(
  $q$ select public.admin_save_order_item((select id from o3), jsonb_build_object(
        'id', '99999999-0000-4000-8000-0000000000f1',
        'product_id', 'e0000000-0000-4000-8000-0000000000f1', 'qty', 1, 'unit_price', 2500,
        'option_ids', jsonb_build_array('f0000000-0000-4000-8000-0000000000f2'))) $q$,
  'sending the same new line again'
);
select results_eq(
  $q$ select count(*), (select subtotal from public.orders where id = (select id from o3))
      from public.order_items where order_id = (select id from o3) $q$,
  $q$ values (2::bigint, 6100::bigint) $q$,
  'the repeated add did not create a second line; catalog price 2500 was used'
);

-- The catalog option disappears: the stored snapshot survives a quantity edit.
reset role;
delete from public.product_options where id = 'f0000000-0000-4000-8000-0000000000f2';
set local role authenticated;

select lives_ok(
  $q$ select public.admin_save_order_item((select id from o3), jsonb_build_object(
        'id', '99999999-0000-4000-8000-0000000000f1', 'qty', 3, 'unit_price', 2400)) $q$,
  'editing quantity and price without touching options'
);
select results_eq(
  $q$ select qty, unit_price_snapshot, options_snapshot -> 0 ->> 'name', line_total
      from public.order_items where id = '99999999-0000-4000-8000-0000000000f1' $q$,
  $q$ values (3, 2400::bigint, 'كبير', 7200::bigint) $q$,
  'the option snapshot is kept'
);

select throws_ok(
  $q$ select public.admin_save_order_item((select id from o1), jsonb_build_object(
        'id', '99999999-0000-4000-8000-0000000000f1', 'qty', 1, 'unit_price', 1)) $q$,
  'ML_INVALID_ITEMS', 'a line cannot be edited through another order'
);

select lives_ok(
  $q$ select public.admin_delete_order_item((select id from o3), '99999999-0000-4000-8000-0000000000f1') $q$,
  'removing a line'
);
select throws_ok(
  $q$ select public.admin_delete_order_item((select id from o3),
        (select id from public.order_items where order_id = (select id from o3))) $q$,
  'ML_LAST_ITEM', 'the last line stays'
);

-- ---------------------------------------------------------------------------------------------
-- 4. Delivered orders need a confirmation
-- ---------------------------------------------------------------------------------------------
update public.orders set status = 'delivered' where id = (select id from o3);

select throws_ok(
  $q$ select public.admin_save_order_item((select id from o3), jsonb_build_object(
        'id', (select id from public.order_items where order_id = (select id from o3)),
        'qty', 1, 'unit_price', 1800)) $q$,
  'ML_CONFIRM_REQUIRED', 'editing a delivered order needs the confirmation'
);
select lives_ok(
  $q$ select public.admin_save_order_item((select id from o3), jsonb_build_object(
        'id', (select id from public.order_items where order_id = (select id from o3)),
        'qty', 1, 'unit_price', 1800), true) $q$,
  'and passes once confirmed'
);

-- ---------------------------------------------------------------------------------------------
-- 5. Cancel / return
-- ---------------------------------------------------------------------------------------------
update public.orders set status = 'confirmed' where id = (select id from o3);
insert into public.payments (order_id, kind, method, amount) values ((select id from o3), 'deposit', 'ccp', 1000);

select throws_ok(
  $q$ select public.admin_close_order((select id from o3), 'cancelled', 'new') $q$,
  'ML_STATUS_CONFLICT', 'an out-of-date screen cannot close the order'
);
select throws_ok(
  $q$ select public.admin_close_order((select id from o3), 'cancelled', 'confirmed',
        '{"id":"99999999-0000-4000-8000-0000000000f2","amount":1001,"method":"cash"}'::jsonb) $q$,
  'ML_REFUND_TOO_HIGH', 'a refund cannot exceed what was paid'
);
select is(
  (select status::text from public.orders where id = (select id from o3)),
  'confirmed',
  'a refused refund leaves the status alone'
);
select lives_ok(
  $q$ select public.admin_close_order((select id from o3), 'cancelled', 'confirmed',
        '{"id":"99999999-0000-4000-8000-0000000000f2","amount":400,"method":"baridimob"}'::jsonb) $q$,
  'cancel with a partial refund'
);
select results_eq(
  $q$ select status::text, paid_net, refunded from public.order_balances where order_id = (select id from o3) $q$,
  $q$ values ('cancelled', 600::bigint, 400::bigint) $q$,
  'the refund is a payment and the rest is kept'
);
select is(
  (select new from public.order_events where order_id = (select id from o3) and type = 'deposit_decision'),
  '{"paid": 1000, "refunded": 400, "kept": 600}'::jsonb,
  'the decision about the deposit is recorded'
);
select throws_ok(
  $q$ select public.admin_close_order((select id from o3), 'cancelled', 'cancelled') $q$,
  'ML_STATUS_CONFLICT', 'cancelling twice is refused'
);
select lives_ok(
  $q$ select public.admin_close_order((select id from o1), 'returned', 'new') $q$,
  'returning an order with nothing paid'
);
select is(
  (select count(*) from public.order_events
   where order_id = (select id from o1) and type = 'deposit_decision'),
  0::bigint,
  'no deposit decision when nothing was paid'
);

-- ---------------------------------------------------------------------------------------------
-- 6. List
-- ---------------------------------------------------------------------------------------------
update public.orders set due_date = public.shop_today() - 1, status = 'in_production'
where id = (select (res ->> 'order_id')::uuid from m1);

select is(
  (select jsonb_array_length(public.admin_list_orders(p_search => 'امينه') -> 'rows')),
  3,
  'name search ignores hamza and ta marbuta'
);
select is(
  (select (public.admin_list_orders(p_search => '+213 661 00') ->> 'total')::integer),
  3,
  'phone search accepts the international form'
);
select is(
  (select public.admin_list_orders(p_search => (select ref from o1)) -> 'rows' -> 0 ->> 'ref'),
  (select ref from o1),
  'reference search'
);
select is(
  (select public.admin_list_orders(p_search => 'امينه', p_status => 'cancelled') -> 'counts'),
  '{"cancelled": 1, "delivered": 1, "in_production": 1}'::jsonb,
  'counts keep every status whatever tab is selected'
);
select results_eq(
  $q$ select (r ->> 'total')::integer, r -> 'rows' -> 0 ->> 'ref'
      from public.admin_list_orders(p_search => 'امينه', p_overdue => true) as r $q$,
  $q$ select 1, ref from o1 $q$,
  'overdue filter'
);
select is(
  (select (public.admin_list_orders(
     p_search => 'امينه', p_category_id => 'c0000000-0000-4000-8000-0000000000f1') ->> 'total')::integer),
  3,
  'category filter matches orders that contain a line of the category'
);
select results_eq(
  $q$ select (r ->> 'total')::integer, jsonb_array_length(r -> 'rows')
      from public.admin_list_orders(p_search => 'امينه', p_limit => 2, p_offset => 2) as r $q$,
  $q$ values (3, 1) $q$,
  'paging'
);
select is(
  (select (public.admin_list_orders(
     p_search => 'امينه', p_date_field => 'due',
     p_from => '2026-12-31', p_to => '2026-12-31') ->> 'total')::integer),
  1,
  'date range on the due date'
);

select * from finish();
rollback;
