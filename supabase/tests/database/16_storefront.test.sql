-- Storefront (20261224120000_storefront.sql): promotions, coupons, stock, bundles, announcements,
-- reviews, public workshops, privileges on every new object, and finance.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(237);

-- ---------------------------------------------------------------------------------------------
-- Fixture. Ids end in 16xx. Category A: candle, spray, bundle. Category B: stocked products, quote.
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000001601', 'store-admin@example.test'),
  ('a0000000-0000-4000-8000-000000001602', 'store-other@example.test');
insert into public.admins (user_id, display_name) values ('a0000000-0000-4000-8000-000000001601', 'Admin');

update public.settings set orders_open = true, catalog_visible = true, photo_requests_enabled = true,
  deposit_percent = 30, deposit_min_subtotal = 3000, deposit_always_wedding = true,
  default_prep_days = 12, wedding_ready_days_before = 2;

insert into public.categories (id, name) values
  ('c0000000-0000-4000-8000-000000001601', 'TEST متجر أ'),
  ('c0000000-0000-4000-8000-000000001602', 'TEST متجر ب'),
  ('c0000000-0000-4000-8000-000000001603', 'TEST فارغة');

insert into public.products (id, category_id, name, base_price, prep_days, is_custom_quote, stock_qty, backorder, is_bundle) values
  ('e0000000-0000-4000-8000-000000001601', 'c0000000-0000-4000-8000-000000001601', 'شمعة', 1999, 7, false, null, true, false),
  ('e0000000-0000-4000-8000-000000001602', 'c0000000-0000-4000-8000-000000001601', 'رذاذ', 1000, 4, false, null, true, false),
  ('e0000000-0000-4000-8000-000000001603', 'c0000000-0000-4000-8000-000000001602', 'جاهزة', 800, 5, false, 5, true, false),
  ('e0000000-0000-4000-8000-000000001604', 'c0000000-0000-4000-8000-000000001602', 'محدودة', 700, 6, false, 2, false, false),
  ('e0000000-0000-4000-8000-000000001605', 'c0000000-0000-4000-8000-000000001602', 'حسب الطلب', 0, 15, true, null, true, false),
  ('e0000000-0000-4000-8000-000000001606', 'c0000000-0000-4000-8000-000000001601', 'علبة', 2500, 3, false, null, true, true);
insert into public.product_options (id, product_id, group_name, name, price_delta) values
  ('f0000000-0000-4000-8000-000000001601', 'e0000000-0000-4000-8000-000000001601', 'الحجم', 'كبير', 500);
insert into public.bundle_items (bundle_id, product_id, qty, sort_order) values
  ('e0000000-0000-4000-8000-000000001606', 'e0000000-0000-4000-8000-000000001601', 1, 1),
  ('e0000000-0000-4000-8000-000000001606', 'e0000000-0000-4000-8000-000000001602', 2, 2);

insert into public.wilayas (code, name_ar) values (16, 'الجزائر') on conflict (code) do nothing;
insert into public.communes (id, wilaya_code, name_ar) values (916001, 16, 'بلدية متجر');
update public.delivery_companies set is_default = false;
insert into public.delivery_companies (id, name, is_default) values
  ('b0000000-0000-4000-8000-000000001601', 'TEST Store Express', true);
insert into public.delivery_rates (company_id, wilaya_code, home_fee, office_fee) values
  ('b0000000-0000-4000-8000-000000001601', 16, 600, 400);

create function pg_temp.pid(n int) returns uuid language sql immutable as
  $$ select ('e0000000-0000-4000-8000-00000000160' || n)::uuid $$;
create function pg_temp.line(n int, q int, extra jsonb default '{}') returns jsonb language sql as
  $$ select jsonb_build_object('product_id', pg_temp.pid(n), 'qty', q) || extra $$;
create function pg_temp.big() returns jsonb language sql as
  $$ select '{"option_ids": ["f0000000-0000-4000-8000-000000001601"]}'::jsonb $$;
create function pg_temp.pay(p_items jsonb, p_patch jsonb default '{}', p_phone text default '0551160001')
returns jsonb language sql as $$
  select jsonb_build_object(
    'idempotency_key', gen_random_uuid()::text,
    'customer', jsonb_build_object('name', 'ليلى متجر', 'phone', p_phone),
    'delivery', jsonb_build_object('wilaya_code', 16, 'commune_id', 916001, 'type', 'office'),
    'items', p_items) || p_patch
$$;
create function pg_temp.buy(p_items jsonb, p_patch jsonb default '{}', p_phone text default '0551160001')
returns jsonb language sql volatile as $$ select public.create_order(pg_temp.pay(p_items, p_patch, p_phone)) $$;
create function pg_temp.manual(p_key text, p_items jsonb, p_patch jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('idempotency_key', p_key,
    'customer', jsonb_build_object('name', 'أمينة متجر', 'phone', '0661160001'), 'items', p_items) || p_patch
$$;
create function pg_temp.prod(n int) returns jsonb language sql as $$
  select e.value from jsonb_array_elements(public.get_public_catalog() -> 'products') e
  where e.value ->> 'id' = pg_temp.pid(n)::text
$$;
create function pg_temp.stock(n int) returns int language sql as
  $$ select stock_qty from public.products where id = pg_temp.pid(n) $$;
create function pg_temp.oid(r jsonb) returns uuid language sql as $$ select (r ->> 'order_id')::uuid $$;
create function pg_temp.taken(r jsonb) returns int[] language sql as $$
  select array_agg(stock_taken order by sort_order) from public.order_items where order_id = (r ->> 'order_id')::uuid
$$;
create temp table t (k text primary key, r jsonb);
grant all on t to public;
create function pg_temp.r(p_k text) returns jsonb language sql as $$ select r from t where k = p_k $$;

-- ---------------------------------------------------------------------------------------------
-- 1. Schema rules
-- ---------------------------------------------------------------------------------------------
select ok((select count(distinct code) = count(*) and min(code) >= 1 from public.products), 'every product has its own code');
select ok((select count(distinct code) = count(*) and min(code) >= 1 from public.categories), 'every category has its own code');
select throws_ok($$insert into public.products (category_id, name, code) select category_id, 'x', code from public.products limit 1$$,
  '23505', null, 'a product code cannot be used twice');
select throws_ok($$update public.products set stock_qty = -1 where id = pg_temp.pid(3)$$, '23514', null, 'stock never goes below zero');
select throws_ok($$update public.products set stock_qty = 100001 where id = pg_temp.pid(3)$$, '23514', null, 'stock has an upper limit');
select throws_ok($$update public.products set is_custom_quote = true where id = pg_temp.pid(6)$$, '23514', null, 'a bundle is not a custom quote');
select throws_ok($$update public.products set is_wedding = true where id = pg_temp.pid(6)$$, '23514', null, 'a bundle is not a wedding product');
select throws_ok($$insert into public.bundle_items values (pg_temp.pid(1), pg_temp.pid(2), 1, 1)$$, 'P0001', 'ML_INVALID_BUNDLE', 'only a bundle has contents');
select throws_ok($$insert into public.bundle_items values (pg_temp.pid(6), pg_temp.pid(6), 1, 1)$$, 'P0001', 'ML_INVALID_BUNDLE', 'a bundle is never a component');
select throws_ok($$insert into public.bundle_items values (pg_temp.pid(6), pg_temp.pid(5), 1, 1)$$, 'P0001', 'ML_INVALID_BUNDLE', 'a custom quote is never a component');
select throws_ok($$update public.products set is_bundle = true where id = pg_temp.pid(1)$$, 'P0001', 'ML_INVALID_BUNDLE', 'a component cannot become a bundle');
select throws_ok($$update public.products set is_custom_quote = true where id = pg_temp.pid(2)$$, 'P0001', 'ML_INVALID_BUNDLE', 'a component cannot become a custom quote');
select throws_ok($$insert into public.bundle_items values (pg_temp.pid(6), pg_temp.pid(3), 101, 1)$$, '23514', null, 'bundle qty is at most 100');
select throws_ok($$delete from public.products where id = pg_temp.pid(2)$$, '23503', null, 'a component of a bundle cannot be deleted');
insert into public.products (id, category_id, name, base_price, is_bundle) values
  (pg_temp.pid(9), 'c0000000-0000-4000-8000-000000001601', 'علبة مؤقتة', 10, true);
insert into public.bundle_items (bundle_id, product_id) values (pg_temp.pid(9), pg_temp.pid(3));
update public.products set is_bundle = false where id = pg_temp.pid(9);
select is((select count(*) from public.bundle_items where bundle_id = pg_temp.pid(9)), 0::bigint, 'a product that is no longer a bundle loses its contents');
delete from public.products where id = pg_temp.pid(9);

select throws_ok($$insert into public.promotions (name, kind, value, scope) values ('x', 'percent', 91, 'products')$$, '23514', null, 'percent at most 90');
select throws_ok($$insert into public.promotions (name, kind, value, scope) values ('x', 'percent', 0, 'products')$$, '23514', null, 'percent at least 1');
select throws_ok($$insert into public.promotions (name, kind, value, scope) values ('x', 'fixed_price', 0, 'products')$$, '23514', null, 'a fixed price is positive');
select throws_ok($$insert into public.promotions (name, kind, value, scope, category_id) values ('x', 'fixed_price', 500, 'category', 'c0000000-0000-4000-8000-000000001601')$$, '23514', null, 'no fixed price on a category');
select throws_ok($$insert into public.promotions (name, kind, value, scope) values ('x', 'percent', 10, 'category')$$, '23514', null, 'a category promotion names its category');
select throws_ok($$insert into public.promotions (name, kind, value, scope, ends_at) values ('x', 'percent', 10, 'products', now())$$, '23514', null, 'a promotion ends after it starts');
select throws_ok($$insert into public.coupons (code, kind, value) values ('lower', 'percent', 10)$$, '23514', null, 'coupon codes are upper-case');
select throws_ok($$insert into public.coupons (code, kind, value) values ('AB', 'percent', 10)$$, '23514', null, 'coupon codes have 3 characters or more');
select throws_ok($$insert into public.announcements (message, link_kind) values ('إعلان', 'product')$$, '23514', null, 'a product link needs its product');
select throws_ok($$insert into public.announcements (message) values (repeat('x', 91))$$, '23514', null, 'an announcement has 90 characters at most');

-- ---------------------------------------------------------------------------------------------
-- 2. Promotions
-- ---------------------------------------------------------------------------------------------
select is(public._promo_price(1999, 0, 'percent', 15), 1700::bigint, 'percent: 1999 - floor(299.85) = 1700');
select is(public._promo_price(1999, 500, 'percent', 15), 2125::bigint, 'percent covers the options: 2499 - floor(374.85) = 2125');
select is(public._promo_price(1999, 500, 'fixed_price', 1500), 2000::bigint, 'fixed price replaces the base, option deltas are added');
select is(public._promo_price(1000, 500, 'fixed_price', 1200), 1500::bigint, 'fixed price is never above the list price');
select is(public._promo_price(5, 0, 'percent', 10), 5::bigint, 'a reduction below one dinar is nothing');
select is(public._promo_price(1999, 500, null, null), 2499::bigint, 'no promotion: list price');

select is(pg_temp.prod(1) -> 'promotion', 'null'::jsonb, 'no promotion yet');

insert into public.promotions (id, name, kind, value, scope, category_id, starts_at, ends_at, is_active) values
  ('90000000-0000-4000-8000-000000001601', 'عرض الفئة', 'percent', 15, 'category', 'c0000000-0000-4000-8000-000000001601', now() - interval '1 day', now() + interval '1 day', true),
  ('90000000-0000-4000-8000-000000001602', 'لم يبدأ', 'percent', 80, 'category', 'c0000000-0000-4000-8000-000000001601', now() + interval '1 minute', null, true),
  ('90000000-0000-4000-8000-000000001603', 'انتهى', 'percent', 80, 'category', 'c0000000-0000-4000-8000-000000001601', now() - interval '2 days', now(), true),
  ('90000000-0000-4000-8000-000000001604', 'متوقف', 'percent', 80, 'category', 'c0000000-0000-4000-8000-000000001601', now() - interval '2 days', null, false),
  ('90000000-0000-4000-8000-000000001605', 'فئة ب', 'percent', 50, 'category', 'c0000000-0000-4000-8000-000000001602', now(), null, false);

select results_eq(
  $$select x ->> 'name', x ->> 'kind', (x ->> 'value')::int, (x ->> 'ends_at')::timestamptz from (select pg_temp.prod(1) -> 'promotion' x) q$$,
  $$values ('عرض الفئة', 'percent', 15, now() + interval '1 day')$$,
  'only the running promotion counts: not started, ended this instant and switched off are ignored');
select is(pg_temp.prod(6) -> 'promotion', 'null'::jsonb, 'a bundle is not reduced through its category');
select is(pg_temp.prod(3) -> 'promotion', 'null'::jsonb, 'another category is not reduced');

insert into t select 'promo', pg_temp.buy(jsonb_build_array(pg_temp.line(1, 2, pg_temp.big()), pg_temp.line(6, 1), pg_temp.line(3, 1)),
  '{"items_total": 1, "subtotal": 1, "total": 1, "discount": 9999, "delivery_fee": 0, "promotion": {"value": 99}}');
select is((pg_temp.r('promo') ->> 'subtotal')::bigint, (2125 * 2 + 2500 + 800)::bigint, 'subtotal is net of promotions; amounts sent by the browser are ignored');
select results_eq(
  $$select unit_price_snapshot, list_price_snapshot, promotion_name from public.order_items
    where order_id = pg_temp.oid(pg_temp.r('promo')) order by sort_order$$,
  $$values (2125::bigint, 2499::bigint, 'عرض الفئة'), (2500, null, null), (800, null, null)$$,
  'the reduced line keeps its list price and the promotion name; the others have none');
select is(pg_temp.r('promo') ->> 'discount', '0', 'a promotion is not counted again as a discount');
select is(
  pg_temp.buy(jsonb_build_array(pg_temp.line(2, 1, '{"unit_price": 1, "price": 1, "list_price": 1, "promotion_name": "x", "stock_taken": 9}'))) ->> 'subtotal',
  '850', 'prices tampered with inside a line are ignored');

-- Best promotion
insert into public.promotions (id, name, kind, value, scope) values
  ('90000000-0000-4000-8000-000000001606', 'سعر ثابت', 'fixed_price', 1600, 'products'),
  ('90000000-0000-4000-8000-000000001607', 'علبة مخفضة', 'percent', 10, 'products'),
  ('90000000-0000-4000-8000-000000001608', 'أعلى من السعر', 'fixed_price', 5000, 'products');
insert into public.promotion_products values
  ('90000000-0000-4000-8000-000000001606', pg_temp.pid(1)),
  ('90000000-0000-4000-8000-000000001607', pg_temp.pid(6)),
  ('90000000-0000-4000-8000-000000001607', pg_temp.pid(5)),
  ('90000000-0000-4000-8000-000000001608', pg_temp.pid(3));
select is(pg_temp.prod(1) #>> '{promotion,name}', 'سعر ثابت', 'two running promotions: the lowest price wins (1600 < 1700)');
select is(pg_temp.buy(jsonb_build_array(pg_temp.line(1, 1))) ->> 'subtotal', '1600', 'create_order uses the same promotion, not stacked');
select is(pg_temp.buy(jsonb_build_array(pg_temp.line(1, 1, pg_temp.big()))) ->> 'subtotal', '2100', 'fixed price + option delta');
select is(pg_temp.prod(6) #>> '{promotion,name}', 'علبة مخفضة', 'a bundle is reduced by a promotion that names it');
select is(pg_temp.buy(jsonb_build_array(pg_temp.line(6, 1))) ->> 'subtotal', '2250', 'the bundle costs 2500 - 10%');
select is(pg_temp.prod(5) -> 'promotion', 'null'::jsonb, 'a custom quote never has a promotion, even when named');
select is(pg_temp.prod(3) -> 'promotion', 'null'::jsonb, 'a fixed price above the list price is not a promotion');
update public.promotions set value = 20, name = 'أفضل نسبة' where id = '90000000-0000-4000-8000-000000001601';
update public.promotions set value = 1600 where id = '90000000-0000-4000-8000-000000001606';
select is(pg_temp.prod(1) #>> '{promotion,kind}', 'percent', '1999 - 20% = 1600 as well: percent first, it also reduces the options');
update public.promotions set is_active = false where id in ('90000000-0000-4000-8000-000000001606', '90000000-0000-4000-8000-000000001607');
update public.promotions set value = 15, name = 'عرض الفئة' where id = '90000000-0000-4000-8000-000000001601';

-- Bundle contents in the catalog
select is(pg_temp.prod(6) -> 'bundle_value', '3400'::jsonb, 'bundle value = 1700 + 2 x 850, the discounted prices of today');
select is(
  (select array_agg((e ->> 'code')::int = p.code and (e ->> 'qty')::int = b.qty order by b.sort_order)
   from jsonb_array_elements(pg_temp.prod(6) -> 'bundle_items') e
   join public.products p on p.id = (e ->> 'product_id')::uuid
   join public.bundle_items b on b.product_id = p.id and b.bundle_id = pg_temp.pid(6)),
  array[true, true], 'bundle contents carry the code and qty of each product');
update public.products set is_active = false where id = pg_temp.pid(2);
select is(pg_temp.prod(6) #> '{bundle_items,1,code}', 'null'::jsonb, 'a component that is not on sale has no address');
update public.products set is_active = true where id = pg_temp.pid(2);
update public.products set base_price = 3400 where id = pg_temp.pid(6);
select is(pg_temp.prod(6) -> 'bundle_value', 'null'::jsonb, 'no bundle value when it is not above the price');
update public.products set base_price = 2500 where id = pg_temp.pid(6);

-- expected_total: product 1000 - 15% = 850, delivery 400
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(2, 1)), '{"expected_total": 1400}', '0551160099')$$,
  'P0001', 'ML_PRICE_CHANGED', 'a total that differs from what the customer saw is refused');
select is(
  (select count(*) from public.orders where customer_phone = '0551160099')
  + (select count(*) from public.customers where phone = '0551160099'), 0::bigint, 'and nothing is written');
select is(pg_temp.buy(jsonb_build_array(pg_temp.line(2, 1)), '{"expected_total": 1250}') ->> 'total', '1250', 'the matching total goes through');
select lives_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(2, 1)), '{"expected_total": null}')$$, 'expected_total is optional');
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(2, 1)), '{"expected_total": "1250"}')$$,
  'P0001', 'ML_INVALID_PAYLOAD', 'expected_total must be a number');

-- ---------------------------------------------------------------------------------------------
-- 3. Coupons (running: category A at -15%; product 3 = 800 and 4 = 700 are not reduced)
-- ---------------------------------------------------------------------------------------------
update public.products set stock_qty = null where id in (pg_temp.pid(3), pg_temp.pid(4));
insert into public.coupons (id, code, kind, value, min_subtotal, starts_at, ends_at, max_uses, once_per_phone, is_active) values
  ('91000000-0000-4000-8000-000000001601', 'TEN16', 'percent', 13, 0, now() - interval '1 day', null, null, false, true),
  ('91000000-0000-4000-8000-000000001602', 'AMOUNT16', 'amount', 5000, 0, now(), null, null, false, true),
  ('91000000-0000-4000-8000-000000001603', 'MIN16', 'percent', 10, 1500, now(), null, null, false, true),
  ('91000000-0000-4000-8000-000000001604', 'LATER16', 'percent', 10, 0, now() + interval '1 minute', null, null, false, true),
  ('91000000-0000-4000-8000-000000001605', 'OVER16', 'percent', 10, 0, now() - interval '2 days', now(), null, false, true),
  ('91000000-0000-4000-8000-000000001606', 'OFF16', 'percent', 10, 0, now(), null, null, false, false),
  ('91000000-0000-4000-8000-000000001607', 'ONE16', 'percent', 10, 0, now(), null, 1, false, true),
  ('91000000-0000-4000-8000-000000001608', 'PHONE16', 'percent', 10, 0, now(), null, null, true, true);
create function pg_temp.chk(p_code text, p_items jsonb, p_phone text default null) returns text language sql as $$
  select coalesce(r ->> 'reason', r ->> 'discount') from (select public.check_coupon(p_code, p_items, p_phone) r) q
$$;

-- reduced candle 1700, bundle 2500, eligible 800: floor(800 * 13%) = 104
select is(pg_temp.chk('TEN16', jsonb_build_array(pg_temp.line(1, 1), pg_temp.line(6, 1), pg_temp.line(3, 1))), '104',
  'the coupon covers only lines that are neither reduced nor bundles');
select is(pg_temp.chk('TEN16', jsonb_build_array(pg_temp.line(4, 1), pg_temp.line(4, 2))), '273', 'percent of the eligible sum: 2100 x 13%');
select is(pg_temp.chk('TEN16', jsonb_build_array(pg_temp.line(4, 1), pg_temp.line(3, 1), pg_temp.line(3, 1, '{"unit_price": 1}'))), '299', 'rounded down once, on the sum: 2300 x 13% = 299');
select is(pg_temp.chk(' ten16 ', jsonb_build_array(pg_temp.line(3, 1))), '104', 'case and spaces around the code do not matter');
select is(pg_temp.chk('AMOUNT16', jsonb_build_array(pg_temp.line(1, 1), pg_temp.line(3, 1))), '800', 'an amount never exceeds the eligible part');
select is(
  public.check_coupon('MIN16', jsonb_build_array(pg_temp.line(1, 5), pg_temp.line(3, 1))),
  '{"ok": false, "reason": "ML_COUPON_MINIMUM", "min_subtotal": 1500}'::jsonb, 'the minimum looks at the eligible amount and is returned');
select is(
  public.check_coupon('MIN16', jsonb_build_array(pg_temp.line(3, 2))),
  '{"ok": true, "code": "MIN16", "kind": "percent", "value": 10, "min_subtotal": 1500, "discount": 160}'::jsonb, 'the full answer for a good code, without the coupon id');
select is(pg_temp.chk('NOPE16', jsonb_build_array(pg_temp.line(3, 1))), 'ML_COUPON_INVALID', 'unknown code');
select is(pg_temp.chk(null, jsonb_build_array(pg_temp.line(3, 1))), 'ML_COUPON_INVALID', 'no code');
select is(pg_temp.chk('LATER16', jsonb_build_array(pg_temp.line(3, 1))), 'ML_COUPON_INVALID', 'not started');
select is(pg_temp.chk('OFF16', jsonb_build_array(pg_temp.line(3, 1))), 'ML_COUPON_INVALID', 'switched off');
select is(pg_temp.chk('OVER16', jsonb_build_array(pg_temp.line(3, 1))), 'ML_COUPON_EXPIRED', 'ended this instant');
select is(pg_temp.chk('TEN16', jsonb_build_array(pg_temp.line(1, 1), pg_temp.line(6, 1))), 'ML_COUPON_NOT_APPLICABLE', 'every line already reduced');
select is(pg_temp.chk('TEN16', jsonb_build_array(pg_temp.line(5, 1))), 'ML_COUPON_QUOTE', 'only quote lines');
select is(pg_temp.chk('TEN16', '[]'), 'ML_COUPON_QUOTE', 'a photo request alone is a quote');
select is(pg_temp.chk('TEN16', jsonb_build_array(pg_temp.line(5, 1), pg_temp.line(3, 1))), '104', 'a quote line beside a priced one: the priced part is reduced');
select is(pg_temp.chk('TEN16', jsonb_build_array(pg_temp.line(5, 1), pg_temp.line(1, 1))), 'ML_COUPON_NOT_APPLICABLE', 'a quote line beside a reduced one: nothing eligible');
select throws_ok($$select public.check_coupon('TEN16', '{}'::jsonb)$$, 'P0001', 'ML_INVALID_ITEMS', 'items must be a list');
select throws_ok($$select public.check_coupon('TEN16', '[{"product_id": "x", "qty": 1}]'::jsonb)$$, 'P0001', 'ML_PRODUCT_UNAVAILABLE', 'an unknown product is reported as in create_order');

-- In an order: 4 x 800 = 3200 >= 3000, but 3200 - 416 = 2784 is under the deposit minimum
insert into t select 'cp1', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 4)), '{"coupon_code": "ten16", "expected_total": 3184}');
select is(
  (select row(r ->> 'subtotal', r ->> 'discount', r ->> 'coupon_code', r ->> 'total', r ->> 'deposit_required', r ->> 'status')::text from t where k = 'cp1'),
  row('3200', '416', 'TEN16', '3184', '0', 'new')::text, 'order amounts; deposit minimum compared with the net amount');
select is(
  (select row(coupon_id, coupon_code, discount, subtotal, total)::text from public.orders where id = pg_temp.oid(pg_temp.r('cp1'))),
  row('91000000-0000-4000-8000-000000001601', 'TEN16', 416, 3200, 3184)::text, 'the coupon is kept on the order');
-- 5 x 800 = 4000, - 520 = 3480, 30% = 1044
select is(pg_temp.buy(jsonb_build_array(pg_temp.line(3, 5)), '{"coupon_code": "TEN16"}') ->> 'deposit_required', '1044', 'deposit = 30% of subtotal - discount');
select is(pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "AMOUNT16"}') ->> 'total', '400', 'delivery is never reduced');
select is((select count(*) from public.orders where coupon_id is not null and customer_phone = '0551160001'), 3::bigint, 'an unlimited coupon can be reused');
select lives_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "  "}')$$, 'a blank code is no code');
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "NOPE16"}')$$, 'P0001', 'ML_COUPON_INVALID', 'create_order refuses a bad code');
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "MIN16"}')$$, 'P0001', 'ML_COUPON_MINIMUM', 'create_order applies the minimum');
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(5, 1)), '{"coupon_code": "TEN16"}')$$, 'P0001', 'ML_COUPON_QUOTE', 'create_order refuses a coupon on quote lines only');
select throws_ok($$select pg_temp.buy('[]', '{"coupon_code": "TEN16", "photo_request": {"description": "مثل الصورة"}}')$$, 'P0001', 'ML_COUPON_QUOTE', 'and on a photo request alone');

-- Mixed quote order: the coupon stays on the priced part, before and after the owner prices the rest
insert into t select 'mix', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1), pg_temp.line(5, 1)),
  '{"coupon_code": "TEN16", "photo_request": {"description": "مثل الصورة"}}');
select is(
  (select row(r -> 'is_quote', r -> 'discount', r -> 'total', r -> 'deposit_required', r ->> 'status')::text from t where k = 'mix'),
  row('true'::jsonb, '104'::jsonb, '1096'::jsonb, '0'::jsonb, 'new')::text, 'priced line + quote line + photo request: still a quote, coupon on the priced part');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000001601"}', true);
select lives_ok($$
  select public.admin_save_order_item(i.order_id, jsonb_build_object('id', i.id, 'qty', 1, 'unit_price', 6000))
  from public.order_items i where i.order_id = pg_temp.oid(pg_temp.r('mix')) and i.is_custom_quote$$, 'the owner prices the quote lines');
select is(
  (select row(is_quote, subtotal, discount, total)::text from public.orders where id = pg_temp.oid(pg_temp.r('mix'))),
  row(false, 12800, 104, 13096)::text, 'pricing them does not change the discount');
insert into t select 'cut', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 5)), '{"coupon_code": "TEN16"}');
update public.orders set discount = 3000 where id = pg_temp.oid(pg_temp.r('cut'));
select lives_ok($$
  select public.admin_save_order_item(i.order_id, jsonb_build_object('id', i.id, 'qty', 1, 'unit_price', i.unit_price_snapshot))
  from public.order_items i where i.order_id = pg_temp.oid(pg_temp.r('cut'))$$, 'the owner reduces a coupon order');
select is(
  (select row(subtotal, discount, total = delivery_fee)::text from public.orders where id = pg_temp.oid(pg_temp.r('cut'))),
  row(800, 800, true)::text, 'the coupon amount never exceeds what is left, so delivery is still paid');

-- Uses
insert into t select 'one', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "ONE16"}', '0551160002');
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "ONE16"}', '0551160003')$$, 'P0001', 'ML_COUPON_USED_UP', 'max_uses reached');
select is(pg_temp.chk('ONE16', jsonb_build_array(pg_temp.line(3, 1))), 'ML_COUPON_USED_UP', 'check_coupon says so too');
update public.orders set status = 'cancelled' where id = pg_temp.oid(pg_temp.r('one'));
select is(pg_temp.chk('ONE16', jsonb_build_array(pg_temp.line(3, 1))), '80', 'a cancelled order gives the use back');
insert into t select 'phone', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "PHONE16"}', '0551160004');
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "PHONE16"}', '+213 551 16 00 04')$$, 'P0001', 'ML_COUPON_USED_UP', 'once per phone, whatever way it is written');
select is(pg_temp.chk('PHONE16', jsonb_build_array(pg_temp.line(3, 1)), '0551 16 00 04'), 'ML_COUPON_USED_UP', 'check_coupon with the same phone');
select is(pg_temp.chk('PHONE16', jsonb_build_array(pg_temp.line(3, 1))), '80', 'check_coupon without a phone cannot know');
select lives_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "PHONE16"}', '0551160005')$$, 'another phone can use it');
insert into t select 'dup', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)), '{"coupon_code": "PHONE16", "idempotency_key": "store-dup-0001"}', '0551160006');
select is(
  (select r ->> 'duplicate' || '/' || (r ->> 'discount') from (select pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1)),
    '{"coupon_code": "PHONE16", "expected_total": 1, "idempotency_key": "store-dup-0001"}', '0551160006') r) q),
  'true/80', 'a retry with the same key returns the first order, not a coupon or price error');
delete from public.coupons where code = 'PHONE16';
select is(
  (select row(coupon_id, coupon_code, discount)::text from public.orders where id = pg_temp.oid(pg_temp.r('phone'))),
  row(null::uuid, 'PHONE16', 80)::text, 'deleting a coupon keeps the code and the amount on past orders');

-- ---------------------------------------------------------------------------------------------
-- 4. Stock
-- ---------------------------------------------------------------------------------------------
update public.products set stock_qty = 5 where id = pg_temp.pid(3);
update public.products set stock_qty = 2 where id = pg_temp.pid(4);
select is(
  (select row(p -> 'stock_qty', p -> 'backorder', p -> 'is_bundle', p -> 'bundle_items', p -> 'bundle_value', p -> 'rating')::text from (select pg_temp.prod(4) p) q),
  row('2'::jsonb, 'false'::jsonb, 'false'::jsonb, '[]'::jsonb, 'null'::jsonb, 'null'::jsonb)::text, 'the catalog shows stock, back order, bundle and rating fields');

insert into t select 's1', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 3)));
select is(pg_temp.stock(3), 2, 'an order takes its pieces');
select is(pg_temp.taken(pg_temp.r('s1')), array[3], 'and the line holds them');
select is((pg_temp.r('s1') ->> 'due_date')::date, public.shop_today(), 'fully ready: due today, no preparation');
insert into t select 's2', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 3)));
select is(row(pg_temp.stock(3), pg_temp.taken(pg_temp.r('s2')))::text, row(2, array[0])::text, 'a line the stock does not cover takes none');
select is((pg_temp.r('s2') ->> 'due_date')::date, public.shop_today() + 5, 'and is made to order');
insert into t select 's3', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 1), pg_temp.line(2, 1)));
select is((pg_temp.r('s3') ->> 'due_date')::date, public.shop_today() + 4, 'ready + made to order: only the second line counts');
update public.products set stock_qty = 4 where id = pg_temp.pid(3);
insert into t select 's4', pg_temp.buy(jsonb_build_array(pg_temp.line(3, 3), pg_temp.line(3, 2), pg_temp.line(3, 1)));
select is(row(pg_temp.stock(3), pg_temp.taken(pg_temp.r('s4')))::text, row(0, array[3, 0, 1])::text, 'lines of one product share its stock, in order');
select is((pg_temp.r('s4') ->> 'due_date')::date, public.shop_today() + 5, 'the uncovered line sets the due date');

select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(4, 3)))$$, 'P0001', 'ML_OUT_OF_STOCK', 'no back order: more than the stock is refused');
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(4, 1), pg_temp.line(4, 2)))$$, 'P0001', 'ML_OUT_OF_STOCK', 'also when split over two lines');
select is(pg_temp.stock(4), 2, 'a refused order takes nothing');
insert into t select 's5', pg_temp.buy(jsonb_build_array(pg_temp.line(4, 1), pg_temp.line(4, 1)));
select is(pg_temp.stock(4), 0, 'the last pieces can be bought');
select throws_ok($$select pg_temp.buy(jsonb_build_array(pg_temp.line(4, 1)))$$, 'P0001', 'ML_OUT_OF_STOCK', 'then it is sold out');
update public.products set stock_qty = 3 where id = pg_temp.pid(6);
insert into t select 's6', pg_temp.buy(jsonb_build_array(pg_temp.line(6, 2)));
select is(row(pg_temp.stock(6), pg_temp.stock(1), pg_temp.stock(2))::text, row(1, null::int, null::int)::text, 'a bundle uses its own stock, not its components');

-- Cancel, reopen, return
update public.orders set status = 'cancelled' where id = pg_temp.oid(pg_temp.r('s5'));
select is(row(pg_temp.stock(4), pg_temp.taken(pg_temp.r('s5')))::text, row(2, array[0, 0])::text, 'cancelling gives the pieces back');
update public.orders set notes = 'x' where id = pg_temp.oid(pg_temp.r('s5'));
select is(pg_temp.stock(4), 2, 'once only');
update public.orders set status = 'confirmed' where id = pg_temp.oid(pg_temp.r('s5'));
select is(row(pg_temp.stock(4), pg_temp.taken(pg_temp.r('s5')))::text, row(0, array[1, 1])::text, 'reopening takes them again');
update public.orders set status = 'cancelled' where id = pg_temp.oid(pg_temp.r('s5'));
update public.products set stock_qty = 1 where id = pg_temp.pid(4);
select lives_ok($$update public.orders set status = 'new' where id = pg_temp.oid(pg_temp.r('s5'))$$, 'the owner can reopen without enough stock');
select is(row(pg_temp.stock(4), pg_temp.taken(pg_temp.r('s5')))::text, row(0, array[1, 0])::text, 'and takes what is possible, never below zero');
update public.orders set status = 'delivered' where id = pg_temp.oid(pg_temp.r('s5'));
update public.orders set status = 'returned' where id = pg_temp.oid(pg_temp.r('s5'));
select is(row(pg_temp.stock(4), pg_temp.taken(pg_temp.r('s5')))::text, row(0, array[1, 0])::text, 'a return does not put pieces back by itself');

-- History
select ok(
  (select count(*) = 1 and bool_and(type = 'created')
     and bool_and(new #> '{items,0}' ?& array['list_price', 'promotion_name', 'stock_taken']) and bool_and(new ? 'coupon_code')
     and bool_and(new #>> '{items,0,stock_taken}' = '3')
   from public.order_events where order_id = pg_temp.oid(pg_temp.r('s1'))), 'one created event, with the new keys');
select ok(exists (
  select 1 from public.order_events where order_id = pg_temp.oid(pg_temp.r('s5')) and type = 'item_updated'
    and old ->> 'stock_taken' = '1' and new ->> 'stock_taken' = '0'), 'stock given back is logged on the line');
select is(
  (select new ->> 'coupon_code' || ' ' || (new ->> 'discount') from public.order_events where order_id = pg_temp.oid(pg_temp.r('cp1')) and type = 'created'),
  'TEN16 416', 'the created event names the coupon');

-- ---------------------------------------------------------------------------------------------
-- 5. Admin orders
-- ---------------------------------------------------------------------------------------------
update public.products set stock_qty = 5 where id = pg_temp.pid(3);
set local role authenticated;
insert into t select 'a1', public.admin_create_order(pg_temp.manual('store-admin-0001', jsonb_build_array(
  pg_temp.line(1, 2, pg_temp.big()), pg_temp.line(1, 1, '{"unit_price": 1500}'), pg_temp.line(3, 4), pg_temp.line(3, 9),
  '{"name": "سطر حر", "qty": 1, "unit_price": 100}'::jsonb)));
select results_eq(
  $$select unit_price_snapshot, list_price_snapshot, promotion_name, stock_taken from public.order_items
    where order_id = pg_temp.oid(pg_temp.r('a1')) order by sort_order$$,
  $$values (2125::bigint, 2499::bigint, 'عرض الفئة', 0), (1500, null, null, 0), (800, null, null, 4), (800, null, null, 0), (100, null, null, 0)$$,
  'admin: no typed price = promoted price and snapshot; typed price wins without one; stock as on the form, never refused');
select is(pg_temp.stock(3), 1, 'the admin order took its pieces');

create temp table l as select id, sort_order from public.order_items where order_id = pg_temp.oid(pg_temp.r('a1'));
create function pg_temp.lid(n int) returns uuid language sql as $$ select id from l where sort_order = n $$;
create function pg_temp.edit(n int, p jsonb) returns jsonb language sql volatile as $$
  select public.admin_save_order_item(pg_temp.oid(pg_temp.r('a1')), jsonb_build_object('id', pg_temp.lid(n)) || p) $$;
create function pg_temp.li(n int) returns text language sql as $$
  select row(qty, unit_price_snapshot, list_price_snapshot, promotion_name, stock_taken)::text from public.order_items where id = pg_temp.lid(n) $$;

update public.promotions set is_active = false where id = '90000000-0000-4000-8000-000000001601';
select throws_ok($$select pg_temp.edit(1, '{"qty": 3}')$$, 'P0001', 'ML_INVALID_PRICE', 'editing a line always states its price: it is never repriced silently');
select lives_ok($$select pg_temp.edit(1, '{"qty": 3, "unit_price": 2125}')$$, 'qty edit after the promotion ended');
select is(pg_temp.li(1), row(3, 2125, 2499, 'عرض الفئة', 0)::text, 'keeps the price and the promotion it was sold with');
select lives_ok($$select pg_temp.edit(1, pg_temp.big() || '{"qty": 3, "unit_price": 2125}')$$, 'same options sent again');
select is(pg_temp.li(1), row(3, 2125, 2499, 'عرض الفئة', 0)::text, 'still the same');
select lives_ok($$select pg_temp.edit(1, '{"qty": 3, "unit_price": 1700, "option_ids": []}')$$, 'options and price changed');
select is(pg_temp.li(1), row(3, 1700, null::bigint, null::text, 0)::text, 'a hand-typed price drops the snapshot');

select lives_ok($$select pg_temp.edit(3, '{"qty": 2, "unit_price": 800}')$$, 'fewer ready pieces');
select is(row(pg_temp.stock(3), pg_temp.li(3))::text, row(3, row(2, 800, null::bigint, null::text, 2)::text)::text, 'the difference goes back');
select lives_ok($$select pg_temp.edit(3, '{"qty": 5, "unit_price": 800}')$$, 'more, still covered with what the line holds');
select is(row(pg_temp.stock(3), pg_temp.li(3))::text, row(0, row(5, 800, null::bigint, null::text, 5)::text)::text, 'the difference is taken');
select lives_ok($$select pg_temp.edit(3, '{"qty": 5, "unit_price": 750}')$$, 'price edit only');
select is(pg_temp.stock(3), 0, 'moves no stock');
select lives_ok($$select pg_temp.edit(3, '{"qty": 6, "unit_price": 750}')$$, 'more than there is');
select is(row(pg_temp.stock(3), pg_temp.li(3))::text, row(5, row(6, 750, null::bigint, null::text, 0)::text)::text, 'all goes back, the line is made to order');
select lives_ok($$select pg_temp.edit(3, '{"qty": 4, "unit_price": 750}')$$, 'covered again');
select is(pg_temp.stock(3), 1, 'taken again');
update public.order_items set stock_taken = 0 where id = pg_temp.lid(3);
select is(row(pg_temp.stock(3), (select stock_taken from public.order_items where id = pg_temp.lid(3)))::text, row(1, 4)::text, 'stock_taken cannot be forged by a direct write');
select lives_ok($$select public.admin_delete_order_item(pg_temp.oid(pg_temp.r('a1')), pg_temp.lid(3))$$, 'line removed');
select is(pg_temp.stock(3), 5, 'its pieces go back');
update public.promotions set is_active = true where id = '90000000-0000-4000-8000-000000001601';
select lives_ok($$select public.admin_save_order_item(pg_temp.oid(pg_temp.r('a1')),
  '{"id": "d1600000-0000-4000-8000-000000000001"}'::jsonb || pg_temp.line(2, 1))$$, 'a line added to an existing order');
select is((select row(unit_price_snapshot, list_price_snapshot, promotion_name)::text from public.order_items where id = 'd1600000-0000-4000-8000-000000000001'),
  row(850, 1000, 'عرض الفئة')::text, 'takes the promotion of the moment');
select lives_ok($$select public.admin_save_order_item(pg_temp.oid(pg_temp.r('a1')),
  '{"id": "d1600000-0000-4000-8000-000000000002"}'::jsonb || pg_temp.line(3, 2))$$, 'a ready line added');
select is(pg_temp.stock(3), 3, 'takes stock');
select lives_ok($$select public.admin_close_order(pg_temp.oid(pg_temp.r('a1')), 'cancelled', 'new')$$, 'admin_close_order');
select is(pg_temp.stock(3), 5, 'cancelling through it gives the pieces back');
select lives_ok($$select public.admin_save_order_item(pg_temp.oid(pg_temp.r('a1')),
  '{"id": "d1600000-0000-4000-8000-000000000002", "qty": 1, "unit_price": 800}'::jsonb)$$, 'editing a line of a cancelled order');
select is(pg_temp.stock(3), 5, 'takes nothing');
reset role;
update public.products set stock_qty = null where id = pg_temp.pid(3);
select lives_ok($$update public.orders set status = 'cancelled' where id = pg_temp.oid(pg_temp.r('s1'))$$, 'cancel after stock tracking was switched off');
select is(pg_temp.stock(3), null::int, 'it stays off');

-- ---------------------------------------------------------------------------------------------
-- 6. Announcements
-- ---------------------------------------------------------------------------------------------
insert into public.workshops (id, title, starts_at, seats, price_per_seat, is_public, is_active) values
  ('d0000000-0000-4000-8000-000000001601', 'TEST ورشة 1', now() + interval '1 minute', 5, 2000, true, true),
  ('d0000000-0000-4000-8000-000000001602', 'TEST ورشة خاصة', now() + interval '2 minutes', 5, 2000, false, true),
  ('d0000000-0000-4000-8000-000000001603', 'TEST ورشة مضت', now() - interval '1 minute', 5, 2000, true, true),
  ('d0000000-0000-4000-8000-000000001604', 'TEST ورشة متوقفة', now() + interval '2 minutes', 5, 2000, true, false);
select is(public._announcement_href('none', null), null, 'no link');
select is(public._announcement_href('offers', null), '/shop?offers=1', 'offers');
select is(public._announcement_href('ready', null), '/shop?ready=1', 'ready');
select is(public._announcement_href('photo', null), '/order?photo=1', 'photo request');
select is(public._announcement_href('category', 'c0000000-0000-4000-8000-000000001601'),
  '/category/' || (select code from public.categories where id = 'c0000000-0000-4000-8000-000000001601'), 'category by its code');
select is(public._announcement_href('product', pg_temp.pid(1)), '/product/' || (select code from public.products where id = pg_temp.pid(1)), 'product by its code');
select is(public._announcement_href('workshop', 'd0000000-0000-4000-8000-000000001601'), '/atelier/d0000000-0000-4000-8000-000000001601', 'workshop');
select is(public._announcement_href('category', 'c0000000-0000-4000-8000-000000001603'), null, 'an empty category gives no link');
select is(public._announcement_href('product', gen_random_uuid()), null, 'a product that is gone gives no link');
select is(public._announcement_href('workshop', 'd0000000-0000-4000-8000-000000001603'), null, 'nor a workshop that started');
select is(public._announcement_href('workshop', 'd0000000-0000-4000-8000-000000001602'), null, 'nor a private workshop');

update public.announcements set is_active = false;
insert into public.announcements (message, link_kind, link_id, starts_at, ends_at, is_active) values
  ('الآن', 'product', pg_temp.pid(1), now() - interval '1 hour', now() + interval '1 hour', true),
  ('قريبا', 'photo', null, now() + interval '59 minutes', null, true),
  ('لاحقا', 'none', null, now() + interval '61 minutes', null, true),
  ('انتهى', 'none', null, now() - interval '1 hour', now(), true),
  ('متوقف', 'none', null, now() - interval '1 hour', null, false);
create function pg_temp.anns() returns text[] language sql as $$
  select array_agg(a.value ->> 'message' order by a.ordinality) from jsonb_array_elements(public.get_public_catalog() -> 'announcements') with ordinality a $$;
select is(pg_temp.anns(), array['قريبا', 'الآن'], 'running or starting within the hour, newest first');
update public.settings set catalog_visible = false;
select is(pg_temp.anns(), array['قريبا', 'الآن'], 'announcements are sent while the catalog is hidden');
select is(public.get_public_catalog() #> '{announcements,1,href}', 'null'::jsonb, 'but a product link is not');
select is(public._announcement_href('offers', null), null, 'nor the shop links');
update public.settings set catalog_visible = true;
insert into public.announcements (message, starts_at) select 'إعلان ' || n, now() - interval '1 day' from generate_series(1, 6) n;
select is(cardinality(pg_temp.anns()), 5, 'five at most');

select is(
  (select array_agg(e ->> 'title') from jsonb_array_elements(public.get_public_workshops()) e where e ->> 'title' like 'TEST%'),
  array['TEST ورشة 1'], 'public workshops: upcoming, active and open to booking only');
select is(
  (select array_agg(k order by k) from jsonb_object_keys(public.get_public_workshops() -> 0) k),
  array['ends_at', 'id', 'place', 'price_per_seat', 'remaining_seats', 'starts_at', 'title'], 'with exactly the card fields');
insert into public.workshop_bookings (workshop_id, name, phone, seats) values ('d0000000-0000-4000-8000-000000001601', 'x', '0551160001', 2);
select is(public.get_public_workshops() #>> '{0,remaining_seats}', '3', 'seats left');
insert into public.workshops (title, starts_at, seats, is_public) select 'TEST كثير', now() + interval '1 hour', 5, true from generate_series(1, 7);
select is(jsonb_array_length(public.get_public_workshops()), 6, 'six at most');

-- ---------------------------------------------------------------------------------------------
-- 7. Reviews
-- ---------------------------------------------------------------------------------------------
insert into t select 'rv', pg_temp.buy(jsonb_build_array(pg_temp.line(1, 1), pg_temp.line(2, 1), pg_temp.line(1, 2)));
insert into t select 'rv2', pg_temp.buy(jsonb_build_array(pg_temp.line(1, 1)));
create function pg_temp.tok(p text) returns uuid language sql as $$ select review_token from public.orders where id = pg_temp.oid(pg_temp.r(p)) $$;
create function pg_temp.rev(p text, n int, p_patch jsonb default '{}') returns jsonb language sql volatile as $$
  select public.submit_review(jsonb_build_object('token', pg_temp.tok(p), 'product_id', pg_temp.pid(n), 'rating', 5, 'body', 'رائعة جدا', 'display_name', ' ليلى ') || p_patch) $$;
select ok(not (pg_temp.r('rv') ? 'review_token') and strpos(pg_temp.r('rv')::text, pg_temp.tok('rv')::text) = 0, 'create_order never returns the review token');
select is(public.get_review_form(pg_temp.tok('rv')), null, 'no form before delivery');
select throws_ok($$select pg_temp.rev('rv', 1)$$, 'P0001', 'ML_REVIEW_UNAVAILABLE', 'no review before delivery');
select throws_ok($$insert into public.reviews (order_id, product_id, rating, display_name) values (pg_temp.oid(pg_temp.r('rv')), pg_temp.pid(1), 5, 'x')$$,
  'P0001', 'ML_REVIEW_UNAVAILABLE', 'not even by a direct write');
update public.orders set status = 'delivered' where id in (pg_temp.oid(pg_temp.r('rv')), pg_temp.oid(pg_temp.r('rv2')));
select is(
  (select row(f ->> 'ref' = pg_temp.r('rv') ->> 'ref', f ->> 'first_name',
     (select array_agg(p ->> 'name') from jsonb_array_elements(f -> 'products') p), f #> '{products,0,reviewed}')::text
   from (select public.get_review_form(pg_temp.tok('rv')) f) q),
  row(true, 'ليلى', array['شمعة', 'رذاذ'], 'false'::jsonb)::text, 'the form lists each product once, in order');
select is(public.get_review_form(gen_random_uuid()), null, 'unknown token: null');
select is(pg_temp.rev('rv', 1), '{"status": "pending"}'::jsonb, 'a review is accepted');
select is(pg_temp.rev('rv', 1, '{"rating": 4}'), '{"status": "pending"}'::jsonb, 'sent again while pending');
select is((select row(count(*), max(rating), max(display_name))::text from public.reviews where order_id = pg_temp.oid(pg_temp.r('rv'))), row(1, 4, 'ليلى')::text, 'it replaces the first one');
select is(public.get_review_form(pg_temp.tok('rv')) #> '{products,0,reviewed}', 'true'::jsonb, 'marked as reviewed');
select throws_ok($$select pg_temp.rev('rv', 3)$$, 'P0001', 'ML_REVIEW_UNAVAILABLE', 'a product that was not in the order');
select throws_ok($$select pg_temp.rev('rv', 1, '{"token": "x"}')$$, 'P0001', 'ML_REVIEW_UNAVAILABLE', 'a malformed token');
select throws_ok($$select pg_temp.rev('rv', 2, '{"rating": 6}')$$, 'P0001', 'ML_INVALID_PAYLOAD', 'rating above 5');
select throws_ok($$select pg_temp.rev('rv', 2, '{"rating": 4.5}')$$, 'P0001', 'ML_INVALID_PAYLOAD', 'half stars');
select throws_ok($$select pg_temp.rev('rv', 2, '{"rating": "5"}')$$, 'P0001', 'ML_INVALID_PAYLOAD', 'rating as text');
select throws_ok($$select pg_temp.rev('rv', 2, '{"body": "ab"}')$$, 'P0001', 'ML_INVALID_PAYLOAD', 'text too short');
select throws_ok($$select pg_temp.rev('rv', 2, jsonb_build_object('body', repeat('x', 601)))$$, 'P0001', 'ML_INVALID_PAYLOAD', 'text too long');
select throws_ok($$select pg_temp.rev('rv', 2, '{"display_name": " "}')$$, 'P0001', 'ML_INVALID_PAYLOAD', 'no name');
select lives_ok($$select pg_temp.rev('rv2', 1, '{"body": "", "status": "published"}')$$, 'the text is optional; a status sent from outside is ignored');

create function pg_temp.pub(n int) returns jsonb language sql as $$
  select public.get_product_reviews((select code from public.products where id = pg_temp.pid(n))) $$;
select is(pg_temp.pub(1), '[]'::jsonb, 'pending reviews are not public');
select is(pg_temp.prod(1) -> 'rating', 'null'::jsonb, 'nor counted');
update public.reviews set status = 'published', created_at = now() - interval '1 day' where order_id = pg_temp.oid(pg_temp.r('rv'));
select is(jsonb_array_length(pg_temp.pub(1)), 1, 'the published one is');
select is(pg_temp.prod(1) -> 'rating', '{"average": 4.0, "count": 1}'::jsonb, 'and counted');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.pub(1) -> 0) k), array['body', 'created_at', 'display_name', 'id', 'rating'], 'no order or phone in a public review');
select throws_ok($$select pg_temp.rev('rv', 1, '{"rating": 1}')$$, 'P0001', 'ML_REVIEW_UNAVAILABLE', 'a published review cannot be rewritten from outside');
update public.reviews set status = 'published' where order_id = pg_temp.oid(pg_temp.r('rv2'));
select is(array[pg_temp.pub(1) #>> '{0,rating}', pg_temp.pub(1) #>> '{1,rating}'], array['5', '4'], 'newest first');
select is(pg_temp.prod(1) -> 'rating', '{"average": 4.5, "count": 2}'::jsonb, 'average with one decimal');
update public.reviews set status = 'hidden' where order_id = pg_temp.oid(pg_temp.r('rv2'));
select is(jsonb_array_length(pg_temp.pub(1)), 1, 'a hidden review leaves the page');
update public.products set is_active = false where id = pg_temp.pid(1);
select is(pg_temp.pub(1), '[]'::jsonb, 'nothing for a product that is not on sale');
update public.products set is_active = true where id = pg_temp.pid(1);
select ok(strpos(public.get_public_catalog()::text, pg_temp.tok('rv')::text) = 0 and public.get_public_catalog()::text !~ 'internal_notes|review_token|TEN16',
  'the catalog has no token, coupon or internal note');

-- ---------------------------------------------------------------------------------------------
-- 8. Finance: nothing counted twice
-- ---------------------------------------------------------------------------------------------
create temp table f0 as select public.finance_summary(public.shop_today(), public.shop_today()) s;
-- spray 2 x 850 (list 1000) + 3 x 800 (eligible) = 4100, coupon 13% of 2400 = 312, delivery 400: 4188
insert into t select 'fin', pg_temp.buy(jsonb_build_array(pg_temp.line(2, 2), pg_temp.line(3, 3)), '{"coupon_code": "TEN16", "expected_total": 4188}');
select is((select row(subtotal, discount, delivery_fee, total)::text from public.orders where id = pg_temp.oid(pg_temp.r('fin'))),
  row(4100, 312, 400, 4188)::text, 'subtotal net of the promotion, discount = the coupon alone, total counts each once');
select is((select balance from public.order_balances where order_id = pg_temp.oid(pg_temp.r('fin'))), 4188::bigint, 'the balance is the total');
insert into public.payments (order_id, kind, method, amount) values (pg_temp.oid(pg_temp.r('fin')), 'full', 'cash', 4188);
update public.orders set status = 'delivered' where id = pg_temp.oid(pg_temp.r('fin'));
select is(
  (select row((s ->> 'income')::bigint - (f0.s0 ->> 'income')::bigint, (s ->> 'delivered_sales')::bigint - (f0.s0 ->> 'delivered_sales')::bigint,
              (s ->> 'outstanding')::bigint - (f0.s0 ->> 'outstanding')::bigint)::text
   from public.finance_summary(public.shop_today(), public.shop_today()) s, (select s as s0 from f0) f0),
  row(4188, 4188, 0)::text, 'income and delivered sales grow by what was paid');
select is(
  (select sum((e ->> 'amount')::bigint)::bigint from jsonb_array_elements(public.finance_breakdown(public.shop_today(), public.shop_today()) -> 'income_by_source') e),
  (select (public.finance_summary(public.shop_today(), public.shop_today()) ->> 'income')::bigint), 'the breakdown still adds up to the income');

-- ---------------------------------------------------------------------------------------------
-- 9. Privileges on every new object
-- ---------------------------------------------------------------------------------------------
create temp table nt (n text);
insert into nt values ('bundle_items'), ('promotions'), ('promotion_products'), ('coupons'), ('announcements'), ('reviews');
grant select on nt to public;
create function pg_temp.seen() returns bigint language plpgsql as $$
declare v bigint := 0; c bigint; r text;
begin
  for r in select n from nt loop execute format('select count(*) from public.%I', r) into c; v := v + (c > 0)::int; end loop;
  return v;
end $$;

select is((select array_agg(n) from nt where not (select relrowsecurity from pg_class where oid = ('public.' || n)::regclass)), null, 'RLS on every new table');
select is((select array_agg(n) from nt where has_table_privilege('anon', 'public.' || n, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')), null, 'anon has nothing on them');
select is((select array_agg(n) from nt where has_table_privilege('authenticated', 'public.' || n, 'TRUNCATE,REFERENCES,TRIGGER')), null, 'authenticated has plain DML only');
select ok(not has_sequence_privilege('anon', 'public.products_code_seq', 'USAGE,SELECT,UPDATE')
  and not has_sequence_privilege('anon', 'public.categories_code_seq', 'USAGE,SELECT,UPDATE'), 'anon has nothing on the code sequences');
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace
   and p.proname = any (array['tg_bundle_items_guard', 'tg_products_bundle_guard', 'tg_order_items_stock', 'tg_order_items_stock_release', 'tg_orders_stock',
     'tg_reviews_guard', '_promo_price', '_product_promotion', '_form_lines', '_coupon_result', '_announcement_href', 'check_coupon', 'get_review_form', 'submit_review'])
   and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))),
  null, 'helpers and server-only functions are closed to the browser');
select ok(has_function_privilege('service_role', 'public.check_coupon(text, jsonb, text)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.get_review_form(uuid)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.submit_review(jsonb)', 'EXECUTE'), 'the server can call its three functions');

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok('select * from public.coupons', '42501', null, 'anon cannot read coupons');
select throws_ok('select * from public.reviews', '42501', null, 'anon cannot read reviews directly');
select throws_ok('select review_token from public.orders', '42501', null, 'anon cannot read review tokens');
select throws_ok($$select public.check_coupon('TEN16', '[]')$$, '42501', null, 'anon cannot try coupon codes');
select throws_ok($$select public.submit_review('{}')$$, '42501', null, 'anon cannot submit a review directly');
select throws_ok($$select public.get_review_form(gen_random_uuid())$$, '42501', null, 'anon cannot read a review form directly');
select ok(public.get_public_catalog() ? 'next_promotion_at', 'the catalog says when the next promotion starts');
select lives_ok($$select public.get_product_reviews(1), public.get_public_workshops(), public.get_public_catalog()$$, 'anon reads the public functions');
reset role;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000001602"}', true);
set local role authenticated;
select is(pg_temp.seen(), 0::bigint, 'a signed-in non-admin sees no row in any new table');
select throws_ok($$insert into public.coupons (code, kind, value) values ('HACK16', 'percent', 90)$$, '42501', null, 'and cannot create a coupon');
select throws_ok($$insert into public.promotions (name, kind, value, scope) values ('x', 'percent', 90, 'products')$$, '42501', null, 'nor a promotion');
select throws_ok($$insert into public.promotion_products values ('90000000-0000-4000-8000-000000001601', 'e0000000-0000-4000-8000-000000001603')$$, '42501', null, 'nor extend one');
select throws_ok($$insert into public.announcements (message) values ('hack')$$, '42501', null, 'nor an announcement');
select throws_ok($$insert into public.bundle_items values ('e0000000-0000-4000-8000-000000001606', 'e0000000-0000-4000-8000-000000001603', 1, 1)$$, '42501', null, 'nor change a bundle');
update public.reviews set status = 'published';
reset role;
select is((select count(*) from public.reviews where status = 'hidden'), 1::bigint, 'nor publish a review');

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000001601"}', true);
set local role authenticated;
select is(pg_temp.seen(), 6::bigint, 'the admin sees every new table');
select lives_ok($$insert into public.coupons (code, kind, value) values ('ADMIN16', 'amount', 300)$$, 'the admin creates a coupon');
select lives_ok($$update public.announcements set is_active = false$$, 'switches announcements off');
select lives_ok($$update public.reviews set status = 'published' where status = 'hidden'$$, 'publishes a review');
select lives_ok($$delete from public.promotions where id = '90000000-0000-4000-8000-000000001606'$$, 'deletes a promotion with its products');
select lives_ok($$insert into public.bundle_items values (pg_temp.pid(6), pg_temp.pid(3), 1, 3)$$, 'changes a bundle');
select throws_ok($$select public.create_order('{}')$$, '42501', null, 'but still cannot call create_order from the browser');
reset role;

select * from finish();
rollback;
