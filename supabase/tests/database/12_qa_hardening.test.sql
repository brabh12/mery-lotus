-- Task 12 (QA gate): order refund cap, expense audit log, orphaned upload listing, and the
-- unique indexes behind idempotency. Concurrency (two sessions at once) needs a real server:
-- see scripts/db-concurrency.mjs.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(39);

-- ---------------------------------------------------------------------------------------------
-- Static checks
-- ---------------------------------------------------------------------------------------------
select ok(
  exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'orders'
          and indexdef like 'CREATE UNIQUE INDEX%(idempotency_key)%'),
  'orders.idempotency_key has a unique index (backstop behind the advisory lock)'
);
select ok(
  exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'workshop_bookings'
          and indexdef like 'CREATE UNIQUE INDEX%(idempotency_key)%'),
  'workshop_bookings.idempotency_key has a unique index'
);
select ok(
  has_table_privilege('authenticated', 'public.expense_events', 'SELECT')
  and not has_table_privilege('authenticated', 'public.expense_events', 'INSERT,UPDATE,DELETE,TRUNCATE')
  and not has_table_privilege('anon', 'public.expense_events', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'),
  'expense_events: admins read only, anon nothing'
);
select ok(
  has_function_privilege('service_role', 'public.storage_orphans(interval, integer)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.storage_orphans(interval, integer)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.storage_orphans(interval, integer)', 'EXECUTE'),
  'storage_orphans is for the service role only'
);

-- ---------------------------------------------------------------------------------------------
-- Fixture (as the migration owner)
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a1200000-0000-4000-8000-000000000001', 'qa-admin@example.test'),
  ('a1200000-0000-4000-8000-000000000002', 'qa-someone@example.test');
insert into public.admins (user_id) values ('a1200000-0000-4000-8000-000000000001');

insert into public.orders (id, customer_name, customer_phone, delivery_fee)
values ('d1200000-0000-4000-8000-000000000001', 'زبونة', '0550001201', 5000);

insert into public.expense_categories (id, name) values
  ('ec120000-0000-4000-8000-000000000001', 'QA فئة'),
  ('ec120000-0000-4000-8000-000000000002', 'QA فئة 2');

-- ---------------------------------------------------------------------------------------------
-- 1. Order refunds never exceed what the order received
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a1200000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

insert into public.payments (id, order_id, kind, method, amount) values
  ('91200000-0000-4000-8000-000000000001', 'd1200000-0000-4000-8000-000000000001', 'deposit', 'ccp', 1000);

select lives_ok(
  $$insert into public.payments (id, order_id, kind, method, amount)
    values ('91200000-0000-4000-8000-000000000002', 'd1200000-0000-4000-8000-000000000001', 'refund', 'ccp', 600)$$,
  'a refund below what was paid is accepted'
);
select throws_ok(
  $$insert into public.payments (order_id, kind, method, amount)
    values ('d1200000-0000-4000-8000-000000000001', 'refund', 'ccp', 500)$$,
  'P0001', 'ML_REFUND_TOO_HIGH', 'a refund above what is left (400) is refused'
);
select throws_ok(
  $$delete from public.payments where id = '91200000-0000-4000-8000-000000000001'$$,
  'P0001', 'ML_REFUND_TOO_HIGH', 'the refunded deposit cannot be deleted while its refund exists'
);
select throws_ok(
  $$update public.payments set amount = 500 where id = '91200000-0000-4000-8000-000000000001'$$,
  'P0001', 'ML_REFUND_TOO_HIGH', 'the refunded deposit cannot be lowered below the refund'
);
select throws_ok(
  $$update public.payments set kind = 'refund' where id = '91200000-0000-4000-8000-000000000001'$$,
  'P0001', 'ML_REFUND_TOO_HIGH', 'a payment cannot be turned into a refund that overdraws the order'
);
select lives_ok(
  $$insert into public.payments (order_id, kind, method, amount)
    values ('d1200000-0000-4000-8000-000000000001', 'refund', 'ccp', 400)$$,
  'refunding exactly what is left is accepted'
);
select is(
  (select paid_net from public.order_balances where order_id = 'd1200000-0000-4000-8000-000000000001'),
  0::bigint,
  'paid_net ends at 0, never below'
);
select lives_ok(
  $$delete from public.payments where id = '91200000-0000-4000-8000-000000000002'$$,
  'a refund can be deleted (it gives money back to the order)'
);
select lives_ok(
  $$insert into public.payments (order_id, kind, method, amount) values
      ('d1200000-0000-4000-8000-000000000001', 'balance', 'cash', 300),
      ('d1200000-0000-4000-8000-000000000001', 'refund', 'cash', 900)$$,
  'a payment and its refund in one statement are checked together'
);
select throws_ok(
  $$insert into public.payments (order_id, kind, method, amount) values
      ('d1200000-0000-4000-8000-000000000001', 'refund', 'cash', 1)$$,
  'P0001', 'ML_REFUND_TOO_HIGH', 'nothing left to refund: even 1 DZD is refused'
);
select is(
  (select count(*) from public.order_events
   where order_id = 'd1200000-0000-4000-8000-000000000001' and type in ('payment_added', 'payment_removed')),
  6::bigint,
  'only the accepted payment changes reached the audit log'
);

-- ---------------------------------------------------------------------------------------------
-- 2. Expense audit log
-- ---------------------------------------------------------------------------------------------
insert into public.expenses (id, expense_date, category_id, amount, supplier, note)
values ('e1200000-0000-4000-8000-000000000001', '2025-03-05', 'ec120000-0000-4000-8000-000000000001', 4500, 'مورد', 'شمع');

select is(
  (select type || ':' || (new ->> 'amount') || ':' || actor::text from public.expense_events
   where expense_id = 'e1200000-0000-4000-8000-000000000001'),
  'created:4500:a1200000-0000-4000-8000-000000000001',
  'creating an expense logs "created" with the amount and the admin'
);

update public.expenses set amount = 4700, category_id = 'ec120000-0000-4000-8000-000000000002'
where id = 'e1200000-0000-4000-8000-000000000001';
select is(
  (select (old ->> 'amount') || '>' || (new ->> 'amount') from public.expense_events
   where expense_id = 'e1200000-0000-4000-8000-000000000001' and type = 'updated'),
  '4500>4700',
  'editing an expense logs old and new values'
);

update public.expenses set note = note where id = 'e1200000-0000-4000-8000-000000000001';
select is(
  (select count(*) from public.expense_events where expense_id = 'e1200000-0000-4000-8000-000000000001'),
  2::bigint,
  'a save that changes nothing (only updated_at) is not logged'
);

delete from public.expenses where id = 'e1200000-0000-4000-8000-000000000001';
select is(
  (select array_agg(type order by id) from public.expense_events
   where expense_id = 'e1200000-0000-4000-8000-000000000001'),
  array['created', 'updated', 'deleted'],
  'deleting logs "deleted"; the history outlives the expense'
);
select is(
  (select (old ->> 'amount')::bigint from public.expense_events
   where expense_id = 'e1200000-0000-4000-8000-000000000001' and type = 'deleted'),
  4700::bigint,
  'the deleted amount is kept in the log'
);
select throws_ok(
  $$insert into public.expense_events (expense_id, type) values (gen_random_uuid(), 'created')$$,
  '42501', null, 'admin cannot forge expense events'
);
select throws_ok(
  $$delete from public.expense_events$$,
  '42501', null, 'admin cannot delete expense events'
);
select throws_ok(
  $$update public.expense_events set new = null$$,
  '42501', null, 'admin cannot edit expense events'
);

reset role;

select set_config('request.jwt.claims', '{"sub":"a1200000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.expense_events), 0::bigint, 'non-admin sees no expense events');
select is((select count(*) from public.expenses), 0::bigint, 'non-admin sees no expenses');
select throws_ok(
  $$select * from public.storage_orphans()$$,
  '42501', null, 'non-admin cannot list orphaned files'
);
reset role;

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok('select count(*) from public.expense_events', '42501', null, 'anon cannot read expense events');
select throws_ok('select count(*) from public.expenses', '42501', null, 'anon cannot read expenses');
select throws_ok($$select * from public.storage_orphans()$$, '42501', null, 'anon cannot list orphaned files');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('receipts', 'expenses/x.jpg')$$,
  '42501', null, 'anon cannot upload to a private bucket'
);
reset role;

select set_config('request.jwt.claims', '{"sub":"a1200000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('order-uploads', 'orders/x/y.jpg')$$,
  '42501', null, 'non-admin cannot upload to a private bucket'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('product-images', 'products/x/y.webp')$$,
  '42501', null, 'non-admin cannot upload to the public bucket'
);
reset role;

-- ---------------------------------------------------------------------------------------------
-- 3. Orphaned uploads
-- ---------------------------------------------------------------------------------------------
insert into public.order_attachments (order_id, kind, storage_path)
values ('d1200000-0000-4000-8000-000000000001', 'deposit_receipt', 'orders/d1200000-0000-4000-8000-000000000001/kept.jpg');
insert into public.expenses (category_id, amount, receipt_path)
values ('ec120000-0000-4000-8000-000000000001', 100, 'expenses/kept.jpg');
insert into public.products (id, category_id, name, base_price)
select 'e1200000-0000-4000-8000-0000000000a1', id, 'QA منتج', 100 from public.categories limit 1;
insert into public.product_images (product_id, storage_path)
values ('e1200000-0000-4000-8000-0000000000a1', 'products/e1200000-0000-4000-8000-0000000000a1/kept.webp');
update public.settings set logo_path = 'branding/logo-kept.webp';

insert into storage.objects (bucket_id, name, created_at) values
  ('order-uploads', 'orders/d1200000-0000-4000-8000-000000000001/kept.jpg', now() - interval '10 days'),
  ('order-uploads', 'orders/d1200000-0000-4000-8000-000000000001/orphan.jpg', now() - interval '10 days'),
  ('order-uploads', 'orders/d1200000-0000-4000-8000-000000000001/fresh.jpg', now() - interval '10 minutes'),
  ('order-uploads', 'elsewhere/by-hand.jpg', now() - interval '10 days'),
  ('receipts', 'expenses/kept.jpg', now() - interval '9 days'),
  ('receipts', 'expenses/orphan.pdf', now() - interval '9 days'),
  ('product-images', 'products/e1200000-0000-4000-8000-0000000000a1/kept.webp', now() - interval '8 days'),
  ('product-images', 'products/deleted-product/orphan.webp', now() - interval '8 days'),
  ('product-images', 'branding/logo-kept.webp', now() - interval '7 days'),
  ('product-images', 'branding/logo-old.webp', now() - interval '7 days');

set local role service_role;
select is(
  (select array_agg(bucket_id || '/' || name order by bucket_id, name) from public.storage_orphans()),
  array[
    'order-uploads/orders/d1200000-0000-4000-8000-000000000001/orphan.jpg',
    'product-images/branding/logo-old.webp',
    'product-images/products/deleted-product/orphan.webp',
    'receipts/expenses/orphan.pdf'
  ],
  'orphans: unreferenced files older than 2 days in the known folders only'
);
select is(
  (select count(*) from public.storage_orphans(interval '1 hour')),
  4::bigint,
  'a file uploaded minutes ago is never listed (upload may still be in progress)'
);
select is(
  (select count(*) from public.storage_orphans(interval '2 days', 2)),
  2::bigint,
  'p_limit caps one run'
);
select throws_ok(
  $$select * from public.storage_orphans(interval '5 minutes')$$,
  'P0001', 'ML_INVALID_PAYLOAD', 'a minimum age under one hour is refused'
);
select throws_ok(
  $$select * from public.storage_orphans(interval '2 days', 5000)$$,
  'P0001', 'ML_INVALID_PAYLOAD', 'a limit above 1000 is refused'
);
reset role;

-- Deleting the order's attachment row turns its file into an orphan.
delete from public.order_attachments where storage_path like 'orders/d1200000-%/kept.jpg';
set local role service_role;
select ok(
  exists (select 1 from public.storage_orphans() where name like 'orders/d1200000-%/kept.jpg'),
  'a file whose row was deleted becomes an orphan'
);
reset role;

-- ---------------------------------------------------------------------------------------------
-- 4. Idempotency, sequentially (the concurrent case is in scripts/db-concurrency.mjs)
-- ---------------------------------------------------------------------------------------------
select throws_ok(
  $$insert into public.orders (customer_name, customer_phone, idempotency_key)
    select customer_name, customer_phone, 'qa-dup-key-0001' from public.orders limit 1;
    insert into public.orders (customer_name, customer_phone, idempotency_key)
    select customer_name, customer_phone, 'qa-dup-key-0001' from public.orders limit 1$$,
  '23505', null, 'a second order row with the same idempotency key is impossible'
);

select * from finish();
rollback;
