-- RLS and privileges: anon reaches no table, a signed-in non-admin sees and changes nothing,
-- an admin has full CRUD except on the audit log and internal tables.
-- Run with `supabase test db` (or `npm run db:test` without Docker).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(45);

-- ---------------------------------------------------------------------------------------------
-- Static checks on the catalog
-- ---------------------------------------------------------------------------------------------
select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  '{}'::text[],
  'RLS is enabled on every public table'
);

select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
     and (has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
          or has_any_column_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))),
  '{}'::text[],
  'anon has no privilege on any public table or view'
);

select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and case when c.relkind = 'S' then has_sequence_privilege('anon', c.oid, 'USAGE,SELECT,UPDATE') else false end),
  '{}'::text[],
  'anon has no privilege on any public sequence'
);

select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and has_table_privilege('authenticated', c.oid, 'TRUNCATE,REFERENCES,TRIGGER')),
  '{}'::text[],
  'authenticated has no TRUNCATE / REFERENCES / TRIGGER (TRUNCATE ignores RLS)'
);

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')),
  array['get_communes', 'get_delivery_quote', 'get_product_reviews', 'get_public_catalog',
        'get_public_workshop', 'get_public_workshops', 'is_admin'],
  'anon can execute only the public read RPCs'
);

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'EXECUTE')),
  array['_add_pct', '_check_period', '_require_admin', 'admin_close_order', 'admin_create_order',
        'admin_delete_order_item', 'admin_list_orders', 'admin_save_order_item',
        'finance_breakdown', 'finance_summary',
        'finance_trend', 'get_communes', 'get_delivery_quote', 'get_product_reviews', 'get_public_catalog',
        'get_public_workshop', 'get_public_workshops', 'is_admin', 'normalize_phone_dz', 'shop_period_bounds', 'shop_today'],
  'authenticated can execute only the allow-listed functions (no create_order, no rate limit)'
);

select ok(
  has_function_privilege('service_role', 'public.create_order(jsonb)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.check_rate_limit(text, integer, interval)', 'EXECUTE'),
  'service_role can execute create_order and check_rate_limit'
);

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and not exists (
       select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg in ('search_path=""', 'search_path=''''')
     )),
  '{}'::text[],
  'every security definer function pins search_path to empty'
);

select is(
  (select array_agg(id::text order by id) from storage.buckets
   where id in ('product-images', 'order-uploads', 'receipts')),
  array['order-uploads', 'product-images', 'receipts'],
  'the three storage buckets exist'
);

select is(
  (select array_agg(id::text order by id) from storage.buckets
   where id in ('product-images', 'order-uploads', 'receipts') and public),
  array['product-images'],
  'only product-images is public'
);

-- ---------------------------------------------------------------------------------------------
-- Fixture (as the migration owner)
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'admin@example.test'),
  ('a0000000-0000-4000-8000-000000000002', 'someone@example.test');
insert into public.admins (user_id, display_name) values ('a0000000-0000-4000-8000-000000000001', 'Admin');

insert into public.categories (id, name) values ('c0000000-0000-4000-8000-000000000001', 'RLS test');
insert into public.orders (id, customer_name, customer_phone, delivery_fee)
values ('d0000000-0000-4000-8000-000000000001', 'زبونة', '0550000001', 400);
insert into public.payments (order_id, kind, method, amount)
values ('d0000000-0000-4000-8000-000000000001', 'deposit', 'cash', 100);

insert into storage.objects (bucket_id, name) values
  ('order-uploads', 'test/receipt.jpg'),
  ('receipts', 'test/expense.jpg');

-- ---------------------------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select throws_ok('select count(*) from public.orders', '42501', null, 'anon cannot read orders');
select throws_ok('select count(*) from public.customers', '42501', null, 'anon cannot read customers');
select throws_ok('select count(*) from public.payments', '42501', null, 'anon cannot read payments');
select throws_ok('select count(*) from public.products', '42501', null, 'anon cannot read products directly');
select throws_ok('select count(*) from public.settings', '42501', null, 'anon cannot read settings');
select throws_ok('select count(*) from public.order_balances', '42501', null, 'anon cannot read order_balances');
select throws_ok($$insert into public.customers (phone) values ('0550000009')$$, '42501', null, 'anon cannot insert customers');
select throws_ok($$select public.create_order('{}'::jsonb)$$, '42501', null, 'anon cannot call create_order');
select throws_ok($$select public.check_rate_limit('k', 1, interval '1 hour')$$, '42501', null, 'anon cannot call check_rate_limit');
select throws_ok($$select public.finance_summary('2025-01-01', '2025-01-31')$$, '42501', null, 'anon cannot call finance_summary');
select lives_ok('select public.get_public_catalog()', 'anon can read the public catalog');
select is(
  (select count(*) from storage.objects where bucket_id in ('order-uploads', 'receipts')),
  0::bigint,
  'anon sees no file in private buckets'
);

reset role;

-- ---------------------------------------------------------------------------------------------
-- signed-in user who is not an admin
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

select is(public.is_admin(), false, 'is_admin() is false for a non-admin');
select is((select count(*) from public.orders), 0::bigint, 'non-admin sees no orders');
select is((select count(*) from public.customers), 0::bigint, 'non-admin sees no customers');
select is((select count(*) from public.payments), 0::bigint, 'non-admin sees no payments');
select is((select count(*) from public.settings), 0::bigint, 'non-admin cannot read settings');
select is((select count(*) from public.admins), 0::bigint, 'non-admin cannot list admins');
select throws_ok($$insert into public.categories (name) values ('x')$$, '42501', null, 'non-admin cannot insert');
update public.orders set discount = 300 where id = 'd0000000-0000-4000-8000-000000000001';
select throws_ok('select count(*) from public.rate_limits', '42501', null, 'non-admin cannot touch rate_limits');
select throws_ok($$select public.finance_summary('2025-01-01', '2025-01-31')$$, '42501', 'ML_FORBIDDEN', 'non-admin cannot call finance_summary');
select is(
  (select count(*) from storage.objects where bucket_id in ('order-uploads', 'receipts')),
  0::bigint,
  'non-admin sees no file in private buckets'
);

reset role;

select is(
  (select discount from public.orders where id = 'd0000000-0000-4000-8000-000000000001'),
  0::bigint,
  'the non-admin update changed nothing'
);

-- ---------------------------------------------------------------------------------------------
-- admin
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select is(public.is_admin(), true, 'is_admin() is true for an admin');
select is((select count(*) from public.orders where id = 'd0000000-0000-4000-8000-000000000001'), 1::bigint, 'admin reads orders');
select lives_ok($$insert into public.categories (name) values ('admin made')$$, 'admin can insert');
select lives_ok($$update public.orders set discount = 100 where id = 'd0000000-0000-4000-8000-000000000001'$$, 'admin can update orders');
select is(
  (select balance from public.order_balances where order_id = 'd0000000-0000-4000-8000-000000000001'),
  200::bigint,
  'admin reads order_balances (400 fee - 100 discount - 100 paid)'
);
select ok((select count(*) from public.order_events where order_id = 'd0000000-0000-4000-8000-000000000001') > 0, 'admin reads the audit log');
select throws_ok($$insert into public.order_events (order_id, type) values ('d0000000-0000-4000-8000-000000000001', 'fake')$$, '42501', null, 'admin cannot forge audit events');
select throws_ok($$delete from public.order_events$$, '42501', null, 'admin cannot delete audit events');
select throws_ok($$truncate public.orders cascade$$, '42501', null, 'admin cannot truncate');
select throws_ok($$update public.orders set ref = 'ML-1999-0001'$$, 'P0001', 'ML_IMMUTABLE_FIELD', 'order ref is immutable');
select lives_ok($$select public.finance_summary('2025-01-01', '2025-01-31')$$, 'admin can call finance_summary');
select is(
  (select count(*) from storage.objects where bucket_id in ('order-uploads', 'receipts')),
  2::bigint,
  'admin sees files in private buckets'
);

reset role;

select * from finish();
rollback;
