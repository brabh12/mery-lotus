-- Workshops: public booking (create_workshop_booking, get_public_workshop), seat and refund rules
-- for admin writes, audit log, balances and the finance source "الورشات".
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(76);

-- ---------------------------------------------------------------------------------------------
-- Fixture (as the migration owner)
-- ---------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000091', 'workshop-admin@example.test'),
  ('a0000000-0000-4000-8000-000000000092', 'workshop-other@example.test');
insert into public.admins (user_id, display_name)
values ('a0000000-0000-4000-8000-000000000091', 'Admin');

insert into public.workshops (id, title, starts_at, seats, price_per_seat, is_active, is_public) values
  ('90000000-0000-4000-8000-000000000001', 'TEST مفتوحة', now() + interval '10 days', 6, 2500, true, true),
  ('90000000-0000-4000-8000-000000000002', 'TEST خاصة', now() + interval '10 days', 6, 2000, true, false),
  ('90000000-0000-4000-8000-000000000003', 'TEST موقوفة', now() + interval '10 days', 6, 2000, false, true),
  ('90000000-0000-4000-8000-000000000004', 'TEST منتهية', now() - interval '1 day', 6, 2000, true, true),
  ('90000000-0000-4000-8000-000000000005', 'TEST إدارة', now() + interval '20 days', 3, 1000, true, false),
  ('90000000-0000-4000-8000-000000000006', 'TEST للحذف', now() + interval '30 days', 3, 1000, true, false);

insert into public.customers (phone, name, is_blacklisted) values
  ('0550900001', 'محظورة', true),
  ('0550900002', 'معروفة', false);

-- A valid payload; p_patch is merged on top (shallow).
create function pg_temp.booking(
  p_phone text, p_seats jsonb, p_key text default null, p_patch jsonb default '{}'::jsonb,
  p_workshop text default '90000000-0000-4000-8000-000000000001'
)
returns jsonb language sql as $$
  select jsonb_build_object(
    'idempotency_key', coalesce(p_key, gen_random_uuid()::text),
    'workshop_id', p_workshop,
    'customer', jsonb_build_object('name', '  أمينة   قاسمي ', 'phone', p_phone),
    'seats', p_seats
  ) || p_patch
$$;

-- ---------------------------------------------------------------------------------------------
-- 1. Who may do what
-- ---------------------------------------------------------------------------------------------
select ok(
  has_function_privilege('service_role', 'public.create_workshop_booking(jsonb)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.create_workshop_booking(jsonb)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.create_workshop_booking(jsonb)', 'EXECUTE'),
  'only the service role can execute create_workshop_booking'
);

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$select public.create_workshop_booking('{}'::jsonb)$$, '42501', null, 'anon cannot call create_workshop_booking');
select throws_ok('select count(*) from public.workshops', '42501', null, 'anon cannot read workshops');
select throws_ok('select count(*) from public.workshop_bookings', '42501', null, 'anon cannot read bookings');
select throws_ok('select count(*) from public.workshop_stats', '42501', null, 'anon cannot read workshop_stats');
select throws_ok('select count(*) from public.workshop_booking_balances', '42501', null, 'anon cannot read booking balances');

-- get_public_workshop
select is(
  (select array_agg(k order by k) from jsonb_object_keys(
     public.get_public_workshop('90000000-0000-4000-8000-000000000001')) k),
  array['ends_at', 'has_started', 'id', 'max_seats', 'notes', 'place', 'price_per_seat',
        'remaining_seats', 'shop_name', 'starts_at', 'title', 'whatsapp_number'],
  'the public workshop exposes only these keys (no participants, no total seats)'
);
select is(
  (select row(w ->> 'title', w ->> 'price_per_seat', w ->> 'remaining_seats', w ->> 'has_started')::text
   from public.get_public_workshop('90000000-0000-4000-8000-000000000001') w),
  row('TEST مفتوحة', '2500', '6', 'false')::text,
  'public workshop: title, price, remaining seats'
);
select is(public.get_public_workshop('90000000-0000-4000-8000-000000000002'), null, 'a workshop without online booking is hidden');
select is(public.get_public_workshop('90000000-0000-4000-8000-000000000003'), null, 'an inactive workshop is hidden');
select is(public.get_public_workshop(gen_random_uuid()), null, 'an unknown workshop is null');
select is(
  public.get_public_workshop('90000000-0000-4000-8000-000000000004') ->> 'has_started',
  'true',
  'a past workshop says it has started'
);
reset role;

-- ---------------------------------------------------------------------------------------------
-- 2. create_workshop_booking
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

create temp table b1 as
select public.create_workshop_booking(pg_temp.booking(
  '+213 550 90 00 02', '2', 'booking-key-0001',
  '{"amount_due": 1, "unit_price": 1, "price_per_seat": 1, "source": "admin", "attended": true, "notes": "  ملاحظة  "}'
)) as res;
grant select on b1 to public;

select is((select res -> 'amount_due' from b1), '5000'::jsonb, 'amount = seats x database price, client prices ignored');
select is((select res -> 'seats' from b1), '2'::jsonb, 'seats returned');
select is((select res -> 'duplicate' from b1), 'false'::jsonb, 'first call is not a duplicate');
select is(
  (select row(b.unit_price, b.source::text, b.attended, b.is_cancelled, b.phone, b.name, b.notes)::text
   from public.workshop_bookings b where b.id = (select (res ->> 'booking_id')::uuid from b1)),
  row(2500::bigint, 'form', false, false, '0550900002', 'أمينة قاسمي', 'ملاحظة')::text,
  'price snapshot, source form, phone normalised, text trimmed'
);
select is(
  (select c.phone from public.workshop_bookings b join public.customers c on c.id = b.customer_id
   where b.id = (select (res ->> 'booking_id')::uuid from b1)),
  '0550900002',
  'linked to the existing customer'
);

select is(
  (select public.create_workshop_booking(pg_temp.booking('0550900002', '2', 'booking-key-0001')) ->> 'duplicate'),
  'true',
  'the same key returns the existing booking'
);
select is(
  (select count(*) from public.workshop_bookings where workshop_id = '90000000-0000-4000-8000-000000000001'),
  1::bigint,
  'nothing was created twice'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900002', '1', 'booking-key-0001', '{}', '90000000-0000-4000-8000-000000000005'))$$,
  'P0001', 'ML_INVALID_PAYLOAD', 'a key cannot be reused for another workshop'
);

select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '1', null, '{}', '90000000-0000-4000-8000-000000000002'))$$,
  'P0001', 'ML_WORKSHOP_UNAVAILABLE', 'no online booking on a private workshop'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '1', null, '{}', '90000000-0000-4000-8000-000000000003'))$$,
  'P0001', 'ML_WORKSHOP_UNAVAILABLE', 'no booking on an inactive workshop'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '1', null, '{}', '90000000-0000-4000-8000-000000000004'))$$,
  'P0001', 'ML_WORKSHOP_UNAVAILABLE', 'no booking once the workshop has started'
);
select throws_ok($$select public.create_workshop_booking('[]'::jsonb)$$, 'P0001', 'ML_INVALID_PAYLOAD', 'payload must be an object');
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '1', 'short'))$$,
  'P0001', 'ML_INVALID_PAYLOAD', 'idempotency key required'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '1', null, '{"customer": {"name": "x", "phone": "0550900003"}}'))$$,
  'P0001', 'ML_INVALID_CUSTOMER', 'name too short'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('021900003', '1'))$$,
  'P0001', 'ML_INVALID_PHONE', 'a mobile number is required'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550 900 001', '1'))$$,
  'P0001', 'ML_BLACKLISTED', 'a blacklisted phone is refused'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '"1"'))$$,
  'P0001', 'ML_INVALID_SEATS', 'seats must be a number'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '0'))$$,
  'P0001', 'ML_INVALID_SEATS', 'at least one seat'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '1.5'))$$,
  'P0001', 'ML_INVALID_SEATS', 'whole seats only'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '6'))$$,
  'P0001', 'ML_INVALID_SEATS', 'at most five seats per booking'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900002', '4'))$$,
  'P0001', 'ML_SEAT_LIMIT', 'at most five seats per phone on one workshop'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900003', '5'))$$,
  'P0001', 'ML_WORKSHOP_FULL', 'cannot take more than the remaining seats'
);

create temp table b2 as
select public.create_workshop_booking(pg_temp.booking('0550900003', '4', 'booking-key-0002')) as res;
grant select on b2 to public;

select is((select res -> 'amount_due' from b2), '10000'::jsonb, 'the last four seats are booked');
select is(
  public.get_public_workshop('90000000-0000-4000-8000-000000000001') ->> 'remaining_seats',
  '0',
  'no seat remains'
);
select throws_ok(
  $$select public.create_workshop_booking(pg_temp.booking('0550900004', '1'))$$,
  'P0001', 'ML_WORKSHOP_FULL', 'a full workshop refuses bookings'
);
select is(
  (select public.create_workshop_booking(pg_temp.booking('0550900003', '4', 'booking-key-0002')) ->> 'duplicate'),
  'true',
  'a retry still succeeds after the workshop filled up'
);
select is(
  (select count(*) from public.customers where phone = '0550900003'),
  0::bigint,
  'a booking alone creates no customer'
);
reset role;

select is(
  (select array_agg(row(type, actor is null, new ->> 'amount_due')::text order by id)
   from public.order_events
   where workshop_booking_id = (select (res ->> 'booking_id')::uuid from b1)),
  array[row('booking_created', true, '5000')::text],
  'one booking_created event, without an actor'
);

update public.workshops set price_per_seat = 4000 where id = '90000000-0000-4000-8000-000000000001';
select is(
  (select amount_due from public.workshop_bookings where id = (select (res ->> 'booking_id')::uuid from b1)),
  5000::bigint,
  'a later price change does not touch existing bookings'
);

-- ---------------------------------------------------------------------------------------------
-- 3. Admin writes (plain table writes under RLS)
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000091","role":"authenticated"}', true);
set local role authenticated;

select throws_ok($$select public.create_workshop_booking('{}'::jsonb)$$, '42501', null, 'admins add bookings through the table, not the public RPC');

select lives_ok(
  $$insert into public.workshop_bookings (id, workshop_id, name, phone, seats)
    values ('91000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000005', 'سمية', '0660900001', 2)$$,
  'admin adds a booking without an amount'
);
select is(
  (select row(unit_price, amount_due)::text from public.workshop_bookings where id = '91000000-0000-4000-8000-000000000001'),
  row(1000::bigint, 2000::bigint)::text,
  'the database prices it'
);
select throws_ok(
  $$insert into public.workshop_bookings (workshop_id, name, phone, seats)
    values ('90000000-0000-4000-8000-000000000005', 'هدى', '0660900002', 2)$$,
  'P0001', 'ML_WORKSHOP_FULL', 'admin cannot overbook'
);
select lives_ok(
  $$insert into public.workshop_bookings (id, workshop_id, name, phone, seats, amount_due, unit_price)
    values ('91000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000005', 'هدى', '0660900002', 1, 0, 777)$$,
  'admin may offer a seat'
);
select is(
  (select row(unit_price, amount_due)::text from public.workshop_bookings where id = '91000000-0000-4000-8000-000000000002'),
  row(1000::bigint, 0::bigint)::text,
  'an explicit 0 is kept; the seat price still comes from the workshop'
);
select throws_ok(
  $$update public.workshop_bookings set seats = 3 where id = '91000000-0000-4000-8000-000000000001'$$,
  'P0001', 'ML_WORKSHOP_FULL', 'a booking cannot grow past the seats'
);
select lives_ok(
  $$update public.workshop_bookings set attended = true where id = '91000000-0000-4000-8000-000000000001'$$,
  'attendance can be ticked on a full workshop'
);
select throws_ok(
  $$update public.workshops set seats = 2 where id = '90000000-0000-4000-8000-000000000005'$$,
  'P0001', 'ML_SEATS_BELOW_BOOKED', 'seats cannot drop below what is booked'
);

update public.workshop_bookings set is_cancelled = true where id = '91000000-0000-4000-8000-000000000002';
select is(
  (select row(bookings_count, booked_seats, remaining_seats)::text from public.workshop_stats
   where workshop_id = '90000000-0000-4000-8000-000000000005'),
  row(1, 2, 1)::text,
  'a cancelled booking frees its seat'
);

update public.workshop_bookings set seats = 3, amount_due = null
where id = '91000000-0000-4000-8000-000000000001';
select is(
  (select amount_due from public.workshop_bookings where id = '91000000-0000-4000-8000-000000000001'),
  3000::bigint,
  'amount null recomputes seats x booking price'
);
select throws_ok(
  $$update public.workshop_bookings set is_cancelled = false where id = '91000000-0000-4000-8000-000000000002'$$,
  'P0001', 'ML_WORKSHOP_FULL', 'a cancelled booking cannot come back to a full workshop'
);
update public.workshop_bookings set unit_price = 1 where id = '91000000-0000-4000-8000-000000000001';
select is(
  (select unit_price from public.workshop_bookings where id = '91000000-0000-4000-8000-000000000001'),
  1000::bigint,
  'the seat price of a booking cannot be edited'
);
select throws_ok(
  $$update public.workshop_bookings set workshop_id = '90000000-0000-4000-8000-000000000006' where id = '91000000-0000-4000-8000-000000000001'$$,
  'P0001', 'ML_IMMUTABLE_FIELD', 'a booking cannot move to another workshop'
);
select is(
  (select array_agg(type order by id) from public.order_events
   where workshop_booking_id = '91000000-0000-4000-8000-000000000001'),
  array['booking_created', 'booking_changed'],
  'only money-affecting booking edits are logged (not attendance)'
);

-- ---------------------------------------------------------------------------------------------
-- 4. Payments, refunds, balances
-- ---------------------------------------------------------------------------------------------
select lives_ok(
  $$insert into public.payments (id, workshop_booking_id, kind, method, amount, received_at)
    values ('92000000-0000-4000-8000-000000000001', '91000000-0000-4000-8000-000000000001', 'deposit', 'cash', 1200, '2031-03-10 10:00Z')$$,
  'admin records a deposit'
);
select is(
  (select row(paid_net, balance, overpaid)::text from public.workshop_booking_balances
   where booking_id = '91000000-0000-4000-8000-000000000001'),
  row(1200::bigint, 1800::bigint, 0::bigint)::text,
  'balance = amount - paid'
);
select throws_ok(
  $$insert into public.payments (workshop_booking_id, kind, method, amount)
    values ('91000000-0000-4000-8000-000000000001', 'refund', 'cash', 1201)$$,
  'P0001', 'ML_REFUND_TOO_HIGH', 'cannot refund more than was paid'
);
select lives_ok(
  $$insert into public.payments (id, workshop_booking_id, kind, method, amount, received_at)
    values ('92000000-0000-4000-8000-000000000002', '91000000-0000-4000-8000-000000000001', 'refund', 'cash', 200, '2031-03-11 10:00Z')$$,
  'a partial refund is accepted'
);
select throws_ok(
  $$delete from public.payments where id = '92000000-0000-4000-8000-000000000001'$$,
  'P0001', 'ML_REFUND_TOO_HIGH', 'a refunded payment cannot be removed first'
);
select is(
  (select row(collected, outstanding)::text from public.workshop_stats
   where workshop_id = '90000000-0000-4000-8000-000000000005'),
  row(1000::bigint, 2000::bigint)::text,
  'workshop money: collected net and outstanding'
);
select is(
  (select array_agg(row(type, actor is not null)::text order by id) from public.order_events
   where workshop_booking_id = '91000000-0000-4000-8000-000000000001' and type like 'payment%'),
  array[row('payment_added', true)::text, row('payment_added', true)::text],
  'booking payments are logged with the admin as actor'
);

update public.workshop_bookings set is_cancelled = true where id = '91000000-0000-4000-8000-000000000001';
select is(
  (select row(paid_net, balance, overpaid)::text from public.workshop_booking_balances
   where booking_id = '91000000-0000-4000-8000-000000000001'),
  row(1000::bigint, 0::bigint, 0::bigint)::text,
  'a cancelled booking owes nothing; kept money stays'
);

-- Finance: workshop payments appear under the source "الورشات" (net of refunds).
select is(
  (select public.finance_breakdown('2031-03-01', '2031-03-31') -> 'income_by_source'),
  '[{"source": "workshops", "category_id": null, "name": "الورشات", "amount": 1000, "pct": 100.0}]'::jsonb,
  'finance_breakdown lists workshop income as الورشات'
);
select is(
  (select public.finance_summary('2031-03-01', '2031-03-31') ->> 'income'),
  '1000',
  'finance_summary counts workshop payments in income'
);

select lives_ok(
  $$delete from public.payments where id = '92000000-0000-4000-8000-000000000002'$$,
  'a refund recorded by mistake can be removed'
);
select is(
  (select count(*) from public.order_events
   where workshop_booking_id = '91000000-0000-4000-8000-000000000001' and type = 'payment_removed'),
  1::bigint,
  'removing a payment is logged'
);
select throws_ok(
  $$insert into public.order_events (workshop_booking_id, type) values ('91000000-0000-4000-8000-000000000001', 'fake')$$,
  '42501', null, 'admin cannot forge booking history'
);

-- ---------------------------------------------------------------------------------------------
-- 5. Deleting a workshop
-- ---------------------------------------------------------------------------------------------
select throws_ok(
  $$delete from public.workshops where id = '90000000-0000-4000-8000-000000000001'$$,
  'P0001', 'ML_WORKSHOP_HAS_BOOKINGS', 'a workshop with active bookings cannot be deleted'
);
-- throws_like: the error code of a RESTRICT violation differs between Postgres versions.
select throws_like(
  $$delete from public.workshops where id = '90000000-0000-4000-8000-000000000005'$$,
  '%payments_workshop_booking_id_fkey%',
  'a workshop whose cancelled booking holds money cannot be deleted'
);
insert into public.workshop_bookings (id, workshop_id, name, phone, seats, is_cancelled)
values ('91000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000006', 'خطأ', '0660900003', 1, true);
select lives_ok(
  $$delete from public.workshops where id = '90000000-0000-4000-8000-000000000006'$$,
  'cancelled bookings without payments go with their workshop'
);
select is(
  (select array_agg(type order by id) from public.order_events
   where workshop_booking_id = '91000000-0000-4000-8000-000000000003'),
  array['booking_created', 'booking_removed'],
  'their history is kept'
);
reset role;

-- ---------------------------------------------------------------------------------------------
-- 6. Signed in but not an admin
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000092","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.workshop_stats), 0::bigint, 'non-admin sees no workshop stats');
select is((select count(*) from public.workshop_booking_balances), 0::bigint, 'non-admin sees no booking balances');
select throws_ok(
  $$insert into public.workshop_bookings (workshop_id, name, phone) values ('90000000-0000-4000-8000-000000000005', 'x', '0550900009')$$,
  '42501', null, 'non-admin cannot add a booking'
);
reset role;

select * from finish();
rollback;
