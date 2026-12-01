-- Photo requests and the catalog switch (20261201100000_photo_requests.sql): settings flags and
-- their privileges, get_public_catalog while hidden, create_order with a photo request (alone,
-- mixed, refused), the placeholder line, audit, the new attachment kind, and pricing the line.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(52);

-- ---------------------------------------------------------------------------------------------
-- Fixture
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-0000000001a1', 'photo-admin@example.test'),
  ('a0000000-0000-4000-8000-0000000001a2', 'photo-other@example.test');
insert into public.admins (user_id, display_name)
values ('a0000000-0000-4000-8000-0000000001a1', 'Admin');

insert into public.settings (id) values (true) on conflict (id) do nothing;

-- 1. Defaults (checked before the fixture changes anything)
select is(
  (select column_default from information_schema.columns
   where table_schema = 'public' and table_name = 'settings' and column_name = 'catalog_visible'),
  'true', 'catalog_visible defaults to true (existing behaviour)'
);
select is(
  (select column_default from information_schema.columns
   where table_schema = 'public' and table_name = 'settings' and column_name = 'photo_requests_enabled'),
  'true', 'photo_requests_enabled defaults to true'
);

update public.settings set
  orders_open = true,
  catalog_visible = true,
  photo_requests_enabled = true,
  deposit_percent = 30,
  deposit_min_subtotal = 0,
  deposit_always_wedding = true,
  default_prep_days = 12;

insert into public.categories (id, name, is_active) values
  ('c0000000-0000-4000-8000-0000000001a1', 'TEST صور', true);
insert into public.products (id, category_id, name, base_price, prep_days, is_custom_quote, is_wedding, is_active) values
  ('e0000000-0000-4000-8000-0000000001a1', 'c0000000-0000-4000-8000-0000000001a1', 'شمعة صورة', 2000, 5, false, false, true),
  ('e0000000-0000-4000-8000-0000000001a2', 'c0000000-0000-4000-8000-0000000001a1', 'شمعة متأخرة', 1000, 20, false, false, true),
  ('e0000000-0000-4000-8000-0000000001a3', 'c0000000-0000-4000-8000-0000000001a1', 'توزيعات عرس', 500, 5, false, true, true);

insert into public.wilayas (code, name_ar) values (16, 'الجزائر') on conflict (code) do nothing;
insert into public.communes (id, wilaya_code, name_ar) values (910001, 16, 'بلدية صور');

update public.delivery_companies set is_default = false;
insert into public.delivery_companies (id, name, is_default) values
  ('b0000000-0000-4000-8000-0000000001a1', 'TEST Photo Express', true);
insert into public.delivery_rates (company_id, wilaya_code, home_fee, office_fee) values
  ('b0000000-0000-4000-8000-0000000001a1', 16, 600, 400)
on conflict (company_id, wilaya_code) do update set home_fee = 600, office_fee = 400;

create function pg_temp.payload(p_items jsonb, p_photo jsonb default null, p_key text default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'idempotency_key', coalesce(p_key, gen_random_uuid()::text),
    'customer', jsonb_build_object('name', 'ليلى صور', 'phone', '0551112233', 'instagram', ''),
    'delivery', jsonb_build_object('wilaya_code', 16, 'commune_id', 910001, 'type', 'office', 'address', ''),
    'notes', '',
    'items', p_items
  ) || case when p_photo is null then '{}'::jsonb else jsonb_build_object('photo_request', p_photo) end
$$;

create function pg_temp.one_item() returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object(
    'product_id', 'e0000000-0000-4000-8000-0000000001a1', 'qty', 2, 'option_ids', '[]'::jsonb))
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Settings: constraint and privileges
-- ---------------------------------------------------------------------------------------------
select throws_ok(
  $$update public.settings set catalog_visible = false, photo_requests_enabled = false$$,
  '23514', null, 'the catalog and photo requests cannot both be off'
);
select is(
  has_column_privilege('anon', 'public.settings', 'photo_requests_enabled', 'SELECT,UPDATE'),
  false, 'anon has no privilege on photo_requests_enabled'
);
select is(
  has_column_privilege('anon', 'public.settings', 'catalog_visible', 'SELECT,UPDATE'),
  false, 'anon has no privilege on catalog_visible'
);
select is(
  has_column_privilege('anon', 'public.orders', 'photo_request', 'SELECT'),
  false, 'anon cannot read orders.photo_request'
);

-- A signed-in non-admin changes nothing.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000001a2","role":"authenticated"}', true);
set local role authenticated;
update public.settings set photo_requests_enabled = false;
reset role;
select is(
  (select photo_requests_enabled from public.settings), true,
  'a non-admin cannot switch photo requests off'
);

-- The admin can.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000001a1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$update public.settings set catalog_visible = false where id$$,
  'the admin can hide the catalog'
);
select is((select catalog_visible from public.settings), false, 'the admin change is saved');
select lives_ok(
  $$update public.settings set catalog_visible = true where id$$,
  'the admin can show the catalog again'
);
reset role;

-- ---------------------------------------------------------------------------------------------
-- 3. get_public_catalog
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is(
  (select public.get_public_catalog() -> 'settings' -> 'catalog_visible'), 'true'::jsonb,
  'the catalog exposes catalog_visible'
);
select is(
  (select public.get_public_catalog() -> 'settings' -> 'photo_requests_enabled'), 'true'::jsonb,
  'the catalog exposes photo_requests_enabled'
);
select is(
  (select public.get_public_catalog() -> 'settings' -> 'default_prep_days'), '12'::jsonb,
  'the catalog exposes default_prep_days (ready date preview)'
);
select ok(
  (select jsonb_array_length(public.get_public_catalog() -> 'products') > 0),
  'visible catalog lists products'
);
reset role;

update public.settings set catalog_visible = false;

set local role anon;
select is((select public.get_public_catalog() -> 'products'), '[]'::jsonb, 'hidden catalog lists no product');
select is((select public.get_public_catalog() -> 'categories'), '[]'::jsonb, 'hidden catalog lists no category');
select ok(
  (select jsonb_array_length(public.get_public_catalog() -> 'wilayas') > 0
      and public.get_public_catalog() -> 'settings' is not null
      and public.get_public_catalog() ? 'today'),
  'hidden catalog still sends settings, wilayas and today'
);
reset role;

-- ---------------------------------------------------------------------------------------------
-- 4. create_order while the catalog is hidden
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

select throws_ok(
  $$select public.create_order(pg_temp.payload(pg_temp.one_item()))$$,
  'P0001', 'ML_CATALOG_HIDDEN', 'catalog items are refused while the catalog is hidden'
);

create temp table r_photo as
select public.create_order(pg_temp.payload('[]'::jsonb, '{"description":"  مثل الصورة باللون الوردي  "}'::jsonb, 'photo-key-0001')) as res;

select ok((select res ->> 'order_id' is not null from r_photo), 'a photo-only order is accepted while the catalog is hidden');
reset role;

select results_eq(
  $$ select o.status::text, o.is_quote, o.subtotal, o.deposit_required, o.total, o.photo_request
     from public.orders o where o.id = (select (res ->> 'order_id')::uuid from r_photo) $$,
  $$ values ('new', true, 0::bigint, 0::bigint, 400::bigint, 'مثل الصورة باللون الوردي') $$,
  'photo-only order: new quote, no deposit, total = delivery fee, trimmed description'
);
select is(
  (select due_date from public.orders where id = (select (res ->> 'order_id')::uuid from r_photo)),
  public.shop_today() + 12,
  'photo-only order is due after the default preparation time'
);
select results_eq(
  $$ select count(*), min(product_id::text), bool_and(is_custom_quote), sum(unit_price_snapshot), min(name_snapshot), sum(qty)
     from public.order_items where order_id = (select (res ->> 'order_id')::uuid from r_photo) $$,
  $$ values (1::bigint, null::text, true, 0::numeric, 'طلب بالصورة', 1::bigint) $$,
  'one free placeholder line stands for the photo request'
);
select is(
  (select res -> 'photo_request' from r_photo), 'true'::jsonb,
  'the result says the order has a photo request'
);
select is(
  (select new ->> 'photo_request' from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from r_photo) and type = 'created'),
  'مثل الصورة باللون الوردي',
  'the created event records the description'
);
select is(
  (select jsonb_array_length(new -> 'items') from public.order_events
   where order_id = (select (res ->> 'order_id')::uuid from r_photo) and type = 'created'),
  1,
  'the created event lists the placeholder line'
);

set local role service_role;
select is(
  (select public.create_order(pg_temp.payload('[]'::jsonb, '{"description":"أخرى"}'::jsonb, 'photo-key-0001')) ->> 'order_id'),
  (select res ->> 'order_id' from r_photo),
  'same idempotency key returns the same photo order'
);
select is(
  (select public.create_order(pg_temp.payload('[]'::jsonb, '{"description":"أخرى"}'::jsonb, 'photo-key-0001')) -> 'duplicate'),
  'true'::jsonb,
  'and says it is a duplicate'
);
reset role;
select is(
  (select count(*) from public.orders where idempotency_key = 'photo-key-0001'),
  1::bigint, 'only one order exists for the key'
);

update public.settings set catalog_visible = true;

-- ---------------------------------------------------------------------------------------------
-- 5. Validation
-- ---------------------------------------------------------------------------------------------
set local role service_role;
select throws_ok(
  $$select public.create_order(pg_temp.payload('[]'::jsonb))$$,
  'P0001', 'ML_INVALID_ITEMS', 'no item and no photo request is still refused'
);
select throws_ok(
  $$select public.create_order(pg_temp.payload('[]'::jsonb, '{"description":"   "}'::jsonb))$$,
  'P0001', 'ML_INVALID_PHOTO_REQUEST', 'a blank description is refused'
);
select throws_ok(
  $$select public.create_order(pg_temp.payload('[]'::jsonb, '{}'::jsonb))$$,
  'P0001', 'ML_INVALID_PHOTO_REQUEST', 'a missing description is refused'
);
select throws_ok(
  $$select public.create_order(pg_temp.payload('[]'::jsonb, '{"description":"اب"}'::jsonb))$$,
  'P0001', 'ML_INVALID_PHOTO_REQUEST', 'a 2-character description is refused'
);
select throws_ok(
  format($$select public.create_order(pg_temp.payload('[]'::jsonb, jsonb_build_object('description', %L)))$$, repeat('ب', 501)),
  'P0001', 'ML_INVALID_PHOTO_REQUEST', 'a 501-character description is refused'
);
select lives_ok(
  format($$select public.create_order(pg_temp.payload('[]'::jsonb, jsonb_build_object('description', %L)))$$, repeat('ب', 500)),
  'a 500-character description is accepted'
);
select throws_ok(
  $$select public.create_order(pg_temp.payload('[]'::jsonb, '"text"'::jsonb))$$,
  'P0001', 'ML_INVALID_PHOTO_REQUEST', 'a photo_request that is not an object is refused'
);
select lives_ok(
  $$select public.create_order(pg_temp.payload(pg_temp.one_item(), 'null'::jsonb))$$,
  'photo_request: null is the same as no photo request'
);

-- ---------------------------------------------------------------------------------------------
-- 6. Mixed order (catalog items + photo request)
-- ---------------------------------------------------------------------------------------------
create temp table r_mixed as
select public.create_order(pg_temp.payload(
  jsonb_build_array(
    jsonb_build_object('product_id', 'e0000000-0000-4000-8000-0000000001a1', 'qty', 2, 'option_ids', '[]'::jsonb),
    jsonb_build_object('product_id', 'e0000000-0000-4000-8000-0000000001a2', 'qty', 1, 'option_ids', '[]'::jsonb)
  ),
  '{"description":"وأريد أيضاً هذه الهدية"}'::jsonb
)) as res;
reset role;

select results_eq(
  $$ select o.status::text, o.is_quote, o.subtotal, o.deposit_required, o.due_date
     from public.orders o where o.id = (select (res ->> 'order_id')::uuid from r_mixed) $$,
  $$ values ('new', true, 5000::bigint, 0::bigint, public.shop_today() + 20) $$,
  'mixed order: items priced from the database, quote, no deposit, longest preparation wins'
);
select results_eq(
  $$ select name_snapshot, sort_order from public.order_items
     where order_id = (select (res ->> 'order_id')::uuid from r_mixed) order by sort_order $$,
  $$ values ('شمعة صورة', 1), ('شمعة متأخرة', 2), ('طلب بالصورة', 3) $$,
  'the placeholder line comes after the catalog lines'
);

-- A wedding product with a photo request: a quote (no deposit, even with deposit_always_wedding),
-- ready before the event.
create temp table r_wedding as
select public.create_order(pg_temp.payload(
  jsonb_build_array(jsonb_build_object('product_id', 'e0000000-0000-4000-8000-0000000001a3', 'qty', 50, 'option_ids', '[]'::jsonb)),
  '{"description":"علب بنفس لون الصورة"}'::jsonb
) || jsonb_build_object('wedding', jsonb_build_object('event_date', (public.shop_today() + 40)::text))) as res;
reset role;
select results_eq(
  $$ select o.is_quote, o.is_wedding, o.deposit_required, o.due_date
     from public.orders o where o.id = (select (res ->> 'order_id')::uuid from r_wedding) $$,
  $$ values (true, true, 0::bigint, public.shop_today() + 40 - (select wedding_ready_days_before from public.settings)) $$,
  'wedding + photo request: quote without deposit, ready before the event'
);

-- 30 lines at most, the photo request being one of them.
create function pg_temp.many(n integer) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('product_id', 'e0000000-0000-4000-8000-0000000001a1', 'qty', 1, 'option_ids', '[]'::jsonb))
  from generate_series(1, n)
$$;
set local role service_role;
select lives_ok(
  $$select public.create_order(pg_temp.payload(pg_temp.many(29), '{"description":"مثل الصورة"}'::jsonb))$$,
  '29 catalog lines + a photo request (30 lines) are accepted'
);
select throws_ok(
  $$select public.create_order(pg_temp.payload(pg_temp.many(30), '{"description":"مثل الصورة"}'::jsonb))$$,
  'P0001', 'ML_INVALID_ITEMS', '30 catalog lines + a photo request (31 lines) are refused'
);
select lives_ok(
  $$select public.create_order(pg_temp.payload(pg_temp.many(30)))$$,
  '30 catalog lines without a photo request are still accepted'
);
select lives_ok(
  $$select public.create_order(pg_temp.payload('[]'::jsonb, '{"description":"🌸🌸🌸"}'::jsonb))$$,
  'a 3-emoji description counts as 3 characters'
);
reset role;

-- ---------------------------------------------------------------------------------------------
-- 7. Photo requests switched off
-- ---------------------------------------------------------------------------------------------
update public.settings set photo_requests_enabled = false;
set local role service_role;
select throws_ok(
  $$select public.create_order(pg_temp.payload('[]'::jsonb, '{"description":"مثل الصورة"}'::jsonb))$$,
  'P0001', 'ML_PHOTO_REQUESTS_OFF', 'a photo-only order is refused while photo requests are off'
);
select throws_ok(
  $$select public.create_order(pg_temp.payload(pg_temp.one_item(), '{"description":"مثل الصورة"}'::jsonb))$$,
  'P0001', 'ML_PHOTO_REQUESTS_OFF', 'a mixed order is refused while photo requests are off'
);
select lives_ok(
  $$select public.create_order(pg_temp.payload(pg_temp.one_item()))$$,
  'catalog orders still work while photo requests are off'
);
reset role;
select is(
  (select public.get_public_catalog() -> 'settings' -> 'photo_requests_enabled'), 'false'::jsonb,
  'the catalog says photo requests are off'
);
update public.settings set photo_requests_enabled = true;

-- ---------------------------------------------------------------------------------------------
-- 8. Attachments and the admin pricing the placeholder line
-- ---------------------------------------------------------------------------------------------
select lives_ok(
  $$insert into public.order_attachments (order_id, kind, storage_path)
    values ((select (res ->> 'order_id')::uuid from r_photo), 'request_photo', 'orders/test/photo-1.jpg')$$,
  'request_photo is an accepted attachment kind'
);
select throws_ok(
  $$insert into public.order_attachments (order_id, kind, storage_path)
    values ((select (res ->> 'order_id')::uuid from r_photo), 'bogus', 'orders/test/bogus.jpg')$$,
  '23514', null, 'an unknown attachment kind is refused'
);

grant select on r_photo to authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000001a1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $q$ select public.admin_save_order_item((select (res ->> 'order_id')::uuid from r_photo), jsonb_build_object(
        'id', (select id from public.order_items where order_id = (select (res ->> 'order_id')::uuid from r_photo)),
        'name', 'شمعة وردية كما في الصورة', 'qty', 3, 'unit_price', 1500, 'option_ids', null)) $q$,
  'the admin prices the photo request line'
);
reset role;
select results_eq(
  $$ select o.is_quote, o.subtotal, o.total from public.orders o
     where o.id = (select (res ->> 'order_id')::uuid from r_photo) $$,
  $$ values (false, 4500::bigint, 4900::bigint) $$,
  'once priced, the photo order is no longer a quote and its totals follow'
);
select is(
  (select name_snapshot from public.order_items where order_id = (select (res ->> 'order_id')::uuid from r_photo)),
  'شمعة وردية كما في الصورة',
  'the admin can rename the placeholder line'
);

select * from finish();
rollback;
