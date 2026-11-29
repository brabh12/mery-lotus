-- create_order: prices come only from the database, validation, idempotency, references,
-- deposit and due-date rules. Plus check_rate_limit and the order bookkeeping triggers.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(71);

-- ---------------------------------------------------------------------------------------------
-- Fixture
-- ---------------------------------------------------------------------------------------------
insert into public.settings (id) values (true) on conflict (id) do nothing;
update public.settings set
  orders_open = true,
  deposit_percent = 30,
  deposit_min_subtotal = 3000,
  deposit_always_wedding = true,
  wedding_ready_days_before = 3;

insert into public.categories (id, name, is_active) values
  ('c0000000-0000-4000-8000-0000000000a1', 'TEST شموع', true),
  ('c0000000-0000-4000-8000-0000000000a2', 'TEST مخفية', false);

insert into public.products (id, category_id, name, base_price, prep_days, is_custom_quote, is_wedding, is_active) values
  ('e0000000-0000-4000-8000-00000000000a', 'c0000000-0000-4000-8000-0000000000a1', 'شمعة A', 2000, 7, false, false, true),
  ('e0000000-0000-4000-8000-00000000000b', 'c0000000-0000-4000-8000-0000000000a1', 'رذاذ B', 1500, 12, false, false, true),
  ('e0000000-0000-4000-8000-00000000000c', 'c0000000-0000-4000-8000-0000000000a1', 'توزيعات Q', 999, 15, true, true, true),
  ('e0000000-0000-4000-8000-00000000000d', 'c0000000-0000-4000-8000-0000000000a1', 'غير نشط', 100, 5, false, false, false),
  ('e0000000-0000-4000-8000-00000000000e', 'c0000000-0000-4000-8000-0000000000a2', 'فئة مخفية', 100, 5, false, false, true),
  ('e0000000-0000-4000-8000-00000000000f', 'c0000000-0000-4000-8000-0000000000a1', 'شمعة زفاف بسعر', 1000, 5, false, true, true);

insert into public.product_options (id, product_id, group_name, name, price_delta, is_active) values
  ('f0000000-0000-4000-8000-0000000000a1', 'e0000000-0000-4000-8000-00000000000a', 'العطر', 'فانيليا', 0, true),
  ('f0000000-0000-4000-8000-0000000000a2', 'e0000000-0000-4000-8000-00000000000a', 'العطر', 'ياسمين', 300, true),
  ('f0000000-0000-4000-8000-0000000000a3', 'e0000000-0000-4000-8000-00000000000a', 'الحجم', 'كبير', 500, true),
  ('f0000000-0000-4000-8000-0000000000a4', 'e0000000-0000-4000-8000-00000000000a', 'الحجم', 'مخفي', 50, false),
  ('f0000000-0000-4000-8000-0000000000b1', 'e0000000-0000-4000-8000-00000000000b', 'العطر', 'قطن', 200, true);

insert into public.wilayas (code, name_ar) values (16, 'الجزائر') on conflict (code) do nothing;
insert into public.wilayas (code, name_ar) values (98, 'ولاية اختبار بلا توصيل'), (97, 'ولاية اختبار بلا بلديات');
insert into public.communes (id, wilaya_code, name_ar) values
  (900001, 16, 'بلدية اختبار'),
  (900002, 98, 'بلدية أخرى');

update public.delivery_companies set is_default = false;
insert into public.delivery_companies (id, name, is_default) values
  ('b0000000-0000-4000-8000-000000000001', 'TEST Express', true);
insert into public.delivery_rates (company_id, wilaya_code, home_fee, office_fee) values
  ('b0000000-0000-4000-8000-000000000001', 16, 600, 400),
  ('b0000000-0000-4000-8000-000000000001', 97, 700, 500);
delete from public.delivery_rates where wilaya_code = 98;

-- Builds a valid payload; p_patch is merged on top (shallow).
create function pg_temp.payload(p_items jsonb, p_patch jsonb default '{}'::jsonb, p_key text default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'idempotency_key', coalesce(p_key, gen_random_uuid()::text),
    'customer', jsonb_build_object('name', '  سارة   بن علي ', 'phone', '+213 550 12 34 56', 'instagram', '@sara.dz'),
    'delivery', jsonb_build_object('wilaya_code', 16, 'commune_id', 900001, 'type', 'home', 'address', 'حي الورود، عمارة 3'),
    'notes', 'من فضلكم تغليف هدية',
    'items', p_items
  ) || p_patch
$$;

-- ---------------------------------------------------------------------------------------------
-- 1. Client prices are ignored
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

create temp table r1 as
select public.create_order(pg_temp.payload(
  jsonb_build_array(
    jsonb_build_object(
      'product_id', 'e0000000-0000-4000-8000-00000000000a', 'qty', 2,
      'option_ids', jsonb_build_array('f0000000-0000-4000-8000-0000000000a2', 'f0000000-0000-4000-8000-0000000000a3'),
      'unit_price', 1, 'price', 1, 'line_total', 1
    ),
    jsonb_build_object('product_id', 'e0000000-0000-4000-8000-00000000000b', 'qty', 1, 'unit_price', 0)
  ),
  jsonb_build_object(
    'subtotal', 1, 'total', 1, 'delivery_fee', 0, 'discount', 99999,
    'deposit_required', 0, 'status', 'delivered', 'source', 'admin', 'is_quote', true
  ),
  'idem-key-0001'
)) as res;
grant select on r1 to public;

-- A: 2000 + 300 (ياسمين) + 500 (كبير) = 2800 x 2 = 5600; B: 1500 x 1. Subtotal 7100.
-- Home delivery to 16 = 600. Total 7700. Deposit 30% of 7100 = 2130 (>= 3000 minimum).
select is((select res -> 'subtotal' from r1), '7100'::jsonb, 'subtotal recomputed from DB prices and option deltas');
select is((select res -> 'delivery_fee' from r1), '600'::jsonb, 'delivery fee taken from delivery_rates');
select is((select res -> 'total' from r1), '7700'::jsonb, 'total = subtotal + delivery fee, client total ignored');
select is((select res -> 'deposit_required' from r1), '2130'::jsonb, 'deposit = ceil(30% of subtotal)');
select is((select res ->> 'status' from r1), 'awaiting_deposit', 'status awaiting_deposit, client status ignored');
select is((select (res ->> 'due_date')::date from r1), public.shop_today() + 12, 'due date = today + max(prep_days)');
select matches((select res ->> 'ref' from r1), '^ML-[0-9]{4}-[0-9]{4}$', 'reference format ML-YYYY-NNNN');
select is((select res -> 'duplicate' from r1), 'false'::jsonb, 'first call is not a duplicate');

reset role;

select is(
  (select array_agg(unit_price_snapshot order by sort_order) from public.order_items
   where order_id = (select (res ->> 'order_id')::uuid from r1)),
  array[2800, 1500]::bigint[],
  'stored unit prices are the DB prices'
);
select is(
  (select jsonb_array_length(options_snapshot) from public.order_items
   where order_id = (select (res ->> 'order_id')::uuid from r1) and sort_order = 1),
  2,
  'options snapshot stored'
);
select is(
  (select category_id from public.order_items
   where order_id = (select (res ->> 'order_id')::uuid from r1) and sort_order = 1),
  'c0000000-0000-4000-8000-0000000000a1'::uuid,
  'category snapshot stored on the line'
);
select is(
  (select row(o.discount, o.source::text, o.is_quote, o.customer_phone, o.customer_name, o.customer_instagram)::text
   from public.orders o where o.id = (select (res ->> 'order_id')::uuid from r1)),
  row(0::bigint, 'form', false, '0550123456', 'سارة بن علي', 'sara.dz')::text,
  'discount 0, source form, phone normalised, name trimmed'
);
select is(
  (select array_agg(type order by id) from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from r1)),
  array['created'],
  'exactly one complete created event'
);
select is(
  (select new -> 'total' from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from r1)),
  '7700'::jsonb,
  'created event carries the final total'
);
select is(
  (select count(*) from public.customers where phone = '0550123456'),
  1::bigint,
  'customer upserted by phone'
);

-- ---------------------------------------------------------------------------------------------
-- 2. Idempotency and references
-- ---------------------------------------------------------------------------------------------
set local role service_role;

create temp table r2 as
select public.create_order(pg_temp.payload(
  jsonb_build_array(jsonb_build_object('product_id', 'e0000000-0000-4000-8000-00000000000b', 'qty', 9)),
  '{}'::jsonb,
  'idem-key-0001'
)) as res;
grant select on r2 to public;

select is((select res ->> 'ref' from r2), (select res ->> 'ref' from r1), 'same idempotency key returns the same order');
select is((select res -> 'duplicate' from r2), 'true'::jsonb, 'second call is flagged duplicate');
select is((select res -> 'total' from r2), '7700'::jsonb, 'duplicate call does not change the order');

-- 3. Small order: below the deposit minimum, stop-desk, no address needed.
create temp table r3 as
select public.create_order(pg_temp.payload(
  jsonb_build_array(jsonb_build_object('product_id', 'e0000000-0000-4000-8000-00000000000a', 'qty', 1)),
  jsonb_build_object('delivery', jsonb_build_object('wilaya_code', 16, 'commune_id', 900001, 'type', 'office'))
)) as res;
grant select on r3 to public;

select is((select res -> 'total' from r3), '2400'::jsonb, 'office delivery fee 400 + 2000');
select is((select res -> 'deposit_required' from r3), '0'::jsonb, 'no deposit below the minimum subtotal');
select is((select res ->> 'status' from r3), 'new', 'status new when no deposit is due');
select is((select res -> 'due_date' from r3), to_jsonb(public.shop_today() + 7), 'due date uses the product prep days');
select is(
  split_part((select res ->> 'ref' from r3), '-', 3)::integer,
  split_part((select res ->> 'ref' from r1), '-', 3)::integer + 1,
  'references are consecutive'
);

reset role;
select is(
  (select address from public.orders where id = (select (res ->> 'order_id')::uuid from r3)),
  null,
  'address not stored for stop-desk delivery'
);
set local role service_role;

-- 4. Custom quote + wedding: prices 0, no deposit, status new, due date from the event.
create temp table r4 as
select public.create_order(pg_temp.payload(
  jsonb_build_array(jsonb_build_object('product_id', 'e0000000-0000-4000-8000-00000000000c', 'qty', 120)),
  jsonb_build_object(
    'delivery', jsonb_build_object('wilaya_code', 16, 'commune_id', 900001, 'type', 'office'),
    'wedding', jsonb_build_object('event_date', (public.shop_today() + 40)::text, 'guest_count', 150, 'theme_notes', 'أبيض وذهبي')
  )
)) as res;
grant select on r4 to public;

select is((select res -> 'is_quote' from r4), 'true'::jsonb, 'quote product makes the order a quote');
select is((select res -> 'subtotal' from r4), '0'::jsonb, 'quote lines are priced 0');
select is((select res -> 'deposit_required' from r4), '0'::jsonb, 'no deposit on a quote');
select is((select res ->> 'status' from r4), 'new', 'quote status is new');
select is((select (res ->> 'due_date')::date from r4), public.shop_today() + 40 - 3, 'wedding due date = event date - 3 days');

-- 5. Priced wedding product below the minimum: the deposit is still due (always for weddings).
create temp table r5 as
select public.create_order(pg_temp.payload(
  jsonb_build_array(jsonb_build_object('product_id', 'e0000000-0000-4000-8000-00000000000f', 'qty', 1)),
  jsonb_build_object('wedding', jsonb_build_object('event_date', (public.shop_today() + 2)::text))
)) as res;
grant select on r5 to public;

select is((select res -> 'deposit_required' from r5), '300'::jsonb, 'wedding deposit even below the minimum');
select is((select (res ->> 'due_date')::date from r5), public.shop_today(), 'close wedding: due today, never in the past');

-- Wilaya with no communes loaded: commune not required.
select lives_ok(
  $$select public.create_order(pg_temp.payload(
      '[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1}]'::jsonb,
      '{"delivery":{"wilaya_code":97,"type":"office"}}'::jsonb))$$,
  'commune optional when the wilaya has none loaded'
);

-- ---------------------------------------------------------------------------------------------
-- 6. Rejections
-- ---------------------------------------------------------------------------------------------
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":0}]'))$$,
  'P0001', 'ML_INVALID_QTY', 'qty 0 rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1001}]'))$$,
  'P0001', 'ML_INVALID_QTY', 'qty 1001 rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":2.5}]'))$$,
  'P0001', 'ML_INVALID_QTY', 'fractional qty rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":"2"}]'))$$,
  'P0001', 'ML_INVALID_QTY', 'string qty rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":-1}]'))$$,
  'P0001', 'ML_INVALID_QTY', 'negative qty rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1,"option_ids":["f0000000-0000-4000-8000-0000000000b1"]}]'))$$,
  'P0001', 'ML_INVALID_OPTIONS', 'option of another product rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1,"option_ids":["f0000000-0000-4000-8000-0000000000a1","f0000000-0000-4000-8000-0000000000a2"]}]'))$$,
  'P0001', 'ML_INVALID_OPTIONS', 'two options of the same group rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1,"option_ids":["f0000000-0000-4000-8000-0000000000a2","f0000000-0000-4000-8000-0000000000a2"]}]'))$$,
  'P0001', 'ML_INVALID_OPTIONS', 'duplicated option rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1,"option_ids":["f0000000-0000-4000-8000-0000000000a4"]}]'))$$,
  'P0001', 'ML_INVALID_OPTIONS', 'inactive option rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1,"option_ids":["not-a-uuid"]}]'))$$,
  'P0001', 'ML_INVALID_OPTIONS', 'malformed option id rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000d","qty":1}]'))$$,
  'P0001', 'ML_PRODUCT_UNAVAILABLE', 'inactive product rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000e","qty":1}]'))$$,
  'P0001', 'ML_PRODUCT_UNAVAILABLE', 'product of an inactive category rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"x'' or 1=1 --","qty":1}]'))$$,
  'P0001', 'ML_PRODUCT_UNAVAILABLE', 'garbage product id rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[]'))$$,
  'P0001', 'ML_INVALID_ITEMS', 'empty cart rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload(
      (select jsonb_agg(jsonb_build_object('product_id', 'e0000000-0000-4000-8000-00000000000a', 'qty', 1)) from generate_series(1, 31))))$$,
  'P0001', 'ML_INVALID_ITEMS', 'more than 30 lines rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1}]',
      '{"customer":{"name":"سارة","phone":"0123456789"}}'))$$,
  'P0001', 'ML_INVALID_PHONE', 'non-mobile phone rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1}]',
      '{"delivery":{"wilaya_code":16,"commune_id":900001,"type":"home"}}'))$$,
  'P0001', 'ML_INVALID_DELIVERY', 'home delivery without address rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1}]',
      '{"delivery":{"wilaya_code":16,"commune_id":900002,"type":"office"}}'))$$,
  'P0001', 'ML_INVALID_DELIVERY', 'commune of another wilaya rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1}]',
      '{"delivery":{"wilaya_code":16,"type":"office"}}'))$$,
  'P0001', 'ML_INVALID_DELIVERY', 'missing commune rejected when the wilaya has communes');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1}]',
      '{"delivery":{"wilaya_code":98,"commune_id":900002,"type":"office"}}'))$$,
  'P0001', 'ML_DELIVERY_UNAVAILABLE', 'wilaya without a delivery rate rejected');
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000c","qty":10}]'))$$,
  'P0001', 'ML_INVALID_EVENT_DATE', 'wedding order without event date rejected');
select throws_ok(
  format($$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000c","qty":10}]',
      '{"wedding":{"event_date":"%s"}}'))$$, public.shop_today() - 1),
  'P0001', 'ML_INVALID_EVENT_DATE', 'wedding date in the past rejected');
select throws_ok(
  $$select public.create_order('{"items":[]}')$$,
  'P0001', 'ML_INVALID_PAYLOAD', 'missing idempotency key rejected');

reset role;
update public.customers set is_blacklisted = true where phone = '0550123456';
set local role service_role;
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1}]'))$$,
  'P0001', 'ML_BLACKLISTED', 'blacklisted phone rejected');

reset role;
update public.settings set orders_open = false;
set local role service_role;
select throws_ok(
  $$select public.create_order(pg_temp.payload('[{"product_id":"e0000000-0000-4000-8000-00000000000a","qty":1}]',
      '{"customer":{"name":"ليلى","phone":"0661000000"}}'))$$,
  'P0001', 'ML_SHOP_CLOSED', 'closed shop rejects orders');

-- ---------------------------------------------------------------------------------------------
-- 7. Rate limit
-- ---------------------------------------------------------------------------------------------
select is(
  array[
    public.check_rate_limit('test:ip:1', 2, interval '1 hour'),
    public.check_rate_limit('test:ip:1', 2, interval '1 hour'),
    public.check_rate_limit('test:ip:1', 2, interval '1 hour')
  ],
  array[true, true, false],
  'third hit within the window is refused'
);
select is(public.check_rate_limit('test:ip:2', 2, interval '1 hour'), true, 'keys are independent');
reset role;
update public.rate_limits set expires_at = now() - interval '1 second' where key = 'test:ip:1';
set local role service_role;
select is(public.check_rate_limit('test:ip:1', 2, interval '1 hour'), true, 'a new window starts after expiry');
reset role;

-- ---------------------------------------------------------------------------------------------
-- 8. Admin edits: totals recomputed, audit written
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-0000000000aa', 'admin2@example.test');
insert into public.admins (user_id) values ('a0000000-0000-4000-8000-0000000000aa');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000aa","role":"authenticated"}', true);
set local role authenticated;

update public.order_items set qty = 3
where order_id = (select (res ->> 'order_id')::uuid from r1) and sort_order = 1;   -- 3 x 2800 = 8400

select is(
  (select row(subtotal, total)::text from public.orders where id = (select (res ->> 'order_id')::uuid from r1)),
  row(9900::bigint, 10500::bigint)::text,
  'editing a line recomputes subtotal (8400 + 1500) and total (+600)'
);

update public.orders set discount = 500, total = 1, subtotal = 1
where id = (select (res ->> 'order_id')::uuid from r1);

select is(
  (select row(subtotal, total)::text from public.orders where id = (select (res ->> 'order_id')::uuid from r1)),
  row(9900::bigint, 10000::bigint)::text,
  'discount applied; subtotal/total cannot be set directly'
);

update public.orders set status = 'delivered' where id = (select (res ->> 'order_id')::uuid from r1);
select isnt((select delivered_at from public.orders where id = (select (res ->> 'order_id')::uuid from r1)), null, 'delivered_at set on delivery');
update public.orders set status = 'returned' where id = (select (res ->> 'order_id')::uuid from r1);
select is((select delivered_at from public.orders where id = (select (res ->> 'order_id')::uuid from r1)), null, 'delivered_at cleared when the order leaves delivered');

insert into public.payments (order_id, kind, method, amount)
values ((select (res ->> 'order_id')::uuid from r1), 'deposit', 'ccp', 2130);

select is(
  (select array_agg(type order by id) from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from r1)),
  array['created', 'item_updated', 'money_changed', 'money_changed', 'status_changed', 'status_changed', 'payment_added'],
  'every money and status change is in the audit log'
);
select is(
  (select actor from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from r1) and type = 'payment_added'),
  'a0000000-0000-4000-8000-0000000000aa'::uuid,
  'audit actor is the admin'
);
select is(
  (select row(old ->> 'discount', new ->> 'discount', new ->> 'total')::text from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from r1) and type = 'money_changed'
   order by id desc limit 1),
  row('0', '500', '10000')::text,
  'money_changed keeps old and new values'
);

update public.orders set discount = 50000 where id = (select (res ->> 'order_id')::uuid from r3);
select is((select total from public.orders where id = (select (res ->> 'order_id')::uuid from r3)), 0::bigint, 'total never goes below 0');

-- Deleting: admins cannot delete orders at all (13_audit_fixes). As the owner, an order
-- without payments goes (items and events cascade through the triggers); an order with
-- payments cannot be deleted, so cash history never changes silently.
reset role;
select lives_ok(
  format($$delete from public.orders where id = %L$$, (select res ->> 'order_id' from r3)),
  'the owner can delete an order without payments'
);
select is((select count(*) from public.order_items where order_id = (select (res ->> 'order_id')::uuid from r3)), 0::bigint, 'its items are gone');
select throws_matching(
  format($$delete from public.orders where id = %L$$, (select res ->> 'order_id' from r1)),
  'payments_order_id_fkey',
  'an order with payments cannot be deleted'
);

select * from finish();
rollback;
