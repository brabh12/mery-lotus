-- Finance RPCs on a fixed 20-order fixture, checked against hand-calculated values.
--
-- Africa/Algiers is UTC+1 all year (no DST). Several timestamps sit right at a local midnight
-- to prove the period boundaries use the shop zone, not UTC:
--   January 2025 (local)  = [2024-12-31 23:00Z, 2025-01-31 23:00Z)
--   February 2025 (local) = [2025-01-31 23:00Z, 2025-02-28 23:00Z)
--
-- Categories: C1 (…c1), C2 (…c2), C3 (…c3). Uuid order c1 < c2 < c3 breaks rounding ties.
--
-- #   created (UTC)       status            lines (cat qty x unit)        fee disc total | payments (UTC)                                   | delivered_at (UTC)
-- O01 2025-01-02          delivered         C1 2x2000                     400   0  4400 | dep 1200 ccp 01-03, bal 3200 cash 01-10          | 2025-01-10
-- O02 2025-01-03          delivered         C2 1x1500                     600   0  2100 | full 2100 baridimob 01-15                        | 2025-01-20
-- O03 2025-01-04          delivered         C1 1x2000 + C2 1x1500           0 500  3000 | full 3000 ccp 2025-01-31 22:59Z (Jan 31 23:59 local) | 2025-01-31 23:30Z (= Feb 1 local)
-- O04 2024-12-31 23:10Z   confirmed         C1 3x2000                     500   0  6500 | dep 2000 ccp 2024-12-31 23:30Z (= Jan 1 local)  |
-- O05 2025-01-04          cancelled         C2 2x1500                     400   0  3400 | dep 1000 baridimob 01-05 (kept)                  |
-- O06 2025-01-05          cancelled         C1 1x2000                     400   0  2400 | dep 800 ccp 01-06, refund 800 ccp 01-08         |
-- O07 2025-01-10          in_production     C1 1x2000 + C2 2x1500           0   0  5000 | dep 1500 cash 01-12                             |
-- O08 2025-01-12          ready             C1 1x700 + C2 1x700 + C3 1x700  0   0  2100 | dep 1000 ccp 01-14                              |
-- O09 2025-01-15          new (quote)       C3 50x0                         0   0     0 | dep 5000 cash 01-20 (overpaid)                  |
-- O10 2025-01-31 23:20Z   shipped           C2 1x1500                     400   0  1900 | full 1900 ccp 2025-02-01 00:30Z                 |
-- O11 2025-01-24          delivered         C1 2x2000                     600   0  4600 | dep 1000 ccp 01-25, bal 3600 cash 02-10         | 2025-02-10
-- O12 2025-02-02          returned          C1 1x2000                     400   0  2400 | dep 700 baridimob 02-03, refund 300 baridimob 02-20 |
-- O13 2025-02-12          delivered         C2 4x1500                       0 1000 5000 | full 5000 other 02-14                           | 2025-02-14
-- O14 2025-02-15          new               C1 1x2000                     500   0  2500 | -                                               |
-- O15 2025-02-16          awaiting_deposit  C1 1x2000                     500   0  2500 | -                                               |
-- O16 2025-02-18          delivered         C2 1x1500                     400   0  1900 | full 1900 cash 2025-02-28 22:50Z (Feb 28 23:50 local) | 2025-02-28 23:10Z (= Mar 1 local)
-- O17 2025-01-01 10:00Z   delivered         C1 1x2000                       0   0  2000 | dep 500 cash 01-02 (balance 1500 never paid)    | 2025-01-15
-- O18 2025-02-04          confirmed         C1 2x2000                     400   0  4400 | dep 2000 ccp 02-05, bal 2600 ccp 02-06 (overpaid 200) |
-- O19 2025-02-20          delivered         C2 1x1500                     400   0  1900 | full 1900 ccp 03-05                             | 2025-03-05
-- O20 2025-02-10          cancelled         C1 1x2000 + C2 1x1500           0   0  3500 | dep 1000 ccp 02-11, refund 1000 ccp 03-02       |
-- Workshop W1: booking B1 (2 seats, 6000) full 6000 cash 01-18; booking B2 (1 seat) dep 1000 baridimob 02-02.
-- Expenses: E1 01-03 المواد الأولية 8000; E2 01-31 التغليف 1200; E5 01-18 الورشات 1500;
--           E3 02-01 المواد الأولية 5000; E4 02-15 الإشهار 2500; E6 03-01 أخرى 700.
--
-- JANUARY 2025
--   Gross = 1200+3200+2100+3000+2000+1000+800+1500+1000+5000+1000+500+6000 = 28300
--   Refunds = 800 (O06)                     Income = 27500
--   Expenses = 8000+1200+1500 = 10700       Net = 16800      Margin = 16800/27500 = 61.09 -> 61.1
--   Delivered = O01 4400 + O02 2100 + O17 2000 = 8500 (3). O03 is delivered on Feb 1 local.
--   Created = O01..O09, O11, O17 = 11 (O04 at 23:10Z on Dec 31 is Jan 1 local; O10 is Feb 1 local)
--   Income by category (payments split by line totals, largest remainder):
--     O03 3000 over C1 2000 / C2 1500: floors 1714 / 1285, remainders 1000 / 2500 -> C2 gets the
--         leftover dinar: C1 1714, C2 1286.
--     O07 1500 over 2000 / 3000: C1 600, C2 900.
--     O08 1000 over 700/700/700: floors 333 each, equal remainders -> lowest id C1: 334/333/333.
--     O09 has no priced line -> uncategorized 5000.
--     C1 = 4400 (O01) + 1714 + 2000 (O04) + 0 (O06 800-800) + 600 + 334 + 1000 (O11) + 500 (O17) = 10548
--     C2 = 2100 (O02) + 1286 + 1000 (O05) + 900 + 333 = 5619
--     C3 = 333   uncategorized = 5000   workshops = 6000          sum = 27500
--     pct (tenths: floor then +1 to the 2 largest remainders .818 uncategorized, .563 C1):
--       C1 38.4, C2 20.4, C3 1.2, uncategorized 18.2, workshops 21.8 = 100.0
--   By method: cash 3200+1500+5000+500+6000 = 16200; ccp 1200+3000+2000+800-800+1000+1000 = 8200;
--     baridimob 2100+1000 = 3100 -> 58.9 / 29.8 / 11.3 (+1 to baridimob, remainder .727)
--   Expenses by category: 8000 / 1500 / 1200 -> 74.8 / 14.0 / 11.2
--
-- FEBRUARY 2025
--   Gross = 1900+3600+700+5000+1900+2000+2600+1000+1000 = 19700
--   Refunds = 300 (O12)                     Income = 19400
--   Expenses = 5000+2500 = 7500             Net = 11900      Margin = 11900/19400 = 61.34 -> 61.3
--   Delivered = O03 3000 + O11 4600 + O13 5000 = 12600 (3). O16 is delivered on Mar 1 local.
--   Income by category: O20 1000 over 2000/1500: floors 571/428, remainders 1500/2000 -> C1 571, C2 429.
--     C1 = 3600 (O11) + 400 (O12 700-300) + 4600 (O18) + 571 = 9171
--     C2 = 1900 (O10) + 5000 (O13) + 1900 (O16) + 429 = 9229      workshops = 1000   sum = 19400
--     pct: C2 47.6, C1 47.3, workshops 5.1
--   By method: ccp 1900+2000+2600+1000 = 7500; cash 3600+1900 = 5500; other 5000; baridimob 700-300+1000 = 1400
--
-- MARCH 2025: income = 1900 (O19) - 1000 (O20 refund) = 900; expenses 700; net 200;
--   delivered = O16 1900 + O19 1900 = 3800. By category: C1 -571, C2 1900-429 = 1471 -> pct null
--   (a negative share has no percentage).
-- Q1 2025: income 47800, expenses 18900, net 28900, margin 60.46 -> 60.5, delivered 24900 (8).
--
-- OUTSTANDING (open orders, positive balance, current snapshot):
--   O04 4500 + O07 3500 + O08 1100 + O14 2500 + O15 2500 + O17 1500 = 15600 (6 orders)
--   Excluded: cancelled O05 O06 O20, returned O12, paid or overpaid orders (O09 +5000, O18 +200).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(46);

-- Start from empty money tables (rolled back at the end).
truncate public.payments, public.order_events, public.order_items, public.order_attachments,
         public.orders, public.expenses, public.workshop_bookings, public.workshops,
         public.order_ref_counters, public.customers cascade;

insert into public.categories (id, name) values
  ('00000000-0000-4000-8000-0000000000c1', 'TEST C1 شموع'),
  ('00000000-0000-4000-8000-0000000000c2', 'TEST C2 عطور'),
  ('00000000-0000-4000-8000-0000000000c3', 'TEST C3 توزيعات');

insert into public.expense_categories (name) values
  ('المواد الأولية'), ('التغليف'), ('الإشهار'), ('الورشات'), ('أخرى')
on conflict (name) do nothing;

create function pg_temp.mk_order(
  p_n integer, p_created timestamptz, p_status public.order_status,
  p_fee bigint, p_discount bigint, p_delivered timestamptz default null, p_quote boolean default false
) returns uuid language sql as $$
  insert into public.orders (id, customer_name, customer_phone, status, delivery_fee, discount,
                             delivered_at, is_quote, created_at)
  values (('00000000-0000-4000-8000-0000000000' || lpad(p_n::text, 2, '0'))::uuid,
          'زبونة ' || p_n, '05500000' || lpad(p_n::text, 2, '0'), p_status, p_fee, p_discount,
          p_delivered, p_quote, p_created)
  returning id
$$;

create function pg_temp.o(p_n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-0000000000' || lpad(p_n::text, 2, '0'))::uuid
$$;

create function pg_temp.c(p text) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-0000000000' || p)::uuid
$$;

create function pg_temp.item(p_order uuid, p_cat text, p_qty integer, p_unit bigint) returns void language sql as $$
  insert into public.order_items (order_id, category_id, name_snapshot, qty, unit_price_snapshot)
  values (p_order, pg_temp.c(p_cat), 'item ' || p_cat, p_qty, p_unit)
$$;

create function pg_temp.pay(p_order uuid, p_kind public.payment_kind, p_method public.payment_method,
                            p_amount bigint, p_at timestamptz) returns void language sql as $$
  insert into public.payments (order_id, kind, method, amount, received_at)
  values (p_order, p_kind, p_method, p_amount, p_at)
$$;

-- Orders
select pg_temp.mk_order(1,  '2025-01-02 09:00Z', 'delivered', 400, 0, '2025-01-10 12:00Z');
select pg_temp.mk_order(2,  '2025-01-03 09:00Z', 'delivered', 600, 0, '2025-01-20 12:00Z');
select pg_temp.mk_order(3,  '2025-01-04 09:00Z', 'delivered', 0, 500, '2025-01-31 23:30Z');
select pg_temp.mk_order(4,  '2024-12-31 23:10Z', 'confirmed', 500, 0);
select pg_temp.mk_order(5,  '2025-01-04 10:00Z', 'cancelled', 400, 0);
select pg_temp.mk_order(6,  '2025-01-05 09:00Z', 'cancelled', 400, 0);
select pg_temp.mk_order(7,  '2025-01-10 09:00Z', 'in_production', 0, 0);
select pg_temp.mk_order(8,  '2025-01-12 09:00Z', 'ready', 0, 0);
select pg_temp.mk_order(9,  '2025-01-15 09:00Z', 'new', 0, 0, null, true);
select pg_temp.mk_order(10, '2025-01-31 23:20Z', 'shipped', 400, 0);
select pg_temp.mk_order(11, '2025-01-24 09:00Z', 'delivered', 600, 0, '2025-02-10 12:00Z');
select pg_temp.mk_order(12, '2025-02-02 09:00Z', 'returned', 400, 0);
select pg_temp.mk_order(13, '2025-02-12 09:00Z', 'delivered', 0, 1000, '2025-02-14 12:00Z');
select pg_temp.mk_order(14, '2025-02-15 09:00Z', 'new', 500, 0);
select pg_temp.mk_order(15, '2025-02-16 09:00Z', 'awaiting_deposit', 500, 0);
select pg_temp.mk_order(16, '2025-02-18 09:00Z', 'delivered', 400, 0, '2025-02-28 23:10Z');
select pg_temp.mk_order(17, '2025-01-01 10:00Z', 'delivered', 0, 0, '2025-01-15 12:00Z');
select pg_temp.mk_order(18, '2025-02-04 09:00Z', 'confirmed', 400, 0);
select pg_temp.mk_order(19, '2025-02-20 09:00Z', 'delivered', 400, 0, '2025-03-05 12:00Z');
select pg_temp.mk_order(20, '2025-02-10 09:00Z', 'cancelled', 0, 0);

-- Lines
select pg_temp.item(pg_temp.o(1), 'c1', 2, 2000);
select pg_temp.item(pg_temp.o(2), 'c2', 1, 1500);
select pg_temp.item(pg_temp.o(3), 'c1', 1, 2000);
select pg_temp.item(pg_temp.o(3), 'c2', 1, 1500);
select pg_temp.item(pg_temp.o(4), 'c1', 3, 2000);
select pg_temp.item(pg_temp.o(5), 'c2', 2, 1500);
select pg_temp.item(pg_temp.o(6), 'c1', 1, 2000);
select pg_temp.item(pg_temp.o(7), 'c1', 1, 2000);
select pg_temp.item(pg_temp.o(7), 'c2', 2, 1500);
select pg_temp.item(pg_temp.o(8), 'c1', 1, 700);
select pg_temp.item(pg_temp.o(8), 'c2', 1, 700);
select pg_temp.item(pg_temp.o(8), 'c3', 1, 700);
select pg_temp.item(pg_temp.o(9), 'c3', 50, 0);
select pg_temp.item(pg_temp.o(10), 'c2', 1, 1500);
select pg_temp.item(pg_temp.o(11), 'c1', 2, 2000);
select pg_temp.item(pg_temp.o(12), 'c1', 1, 2000);
select pg_temp.item(pg_temp.o(13), 'c2', 4, 1500);
select pg_temp.item(pg_temp.o(14), 'c1', 1, 2000);
select pg_temp.item(pg_temp.o(15), 'c1', 1, 2000);
select pg_temp.item(pg_temp.o(16), 'c2', 1, 1500);
select pg_temp.item(pg_temp.o(17), 'c1', 1, 2000);
select pg_temp.item(pg_temp.o(18), 'c1', 2, 2000);
select pg_temp.item(pg_temp.o(19), 'c2', 1, 1500);
select pg_temp.item(pg_temp.o(20), 'c1', 1, 2000);
select pg_temp.item(pg_temp.o(20), 'c2', 1, 1500);

-- Payments
select pg_temp.pay(pg_temp.o(1), 'deposit', 'ccp', 1200, '2025-01-03 10:00Z');
select pg_temp.pay(pg_temp.o(1), 'balance', 'cash', 3200, '2025-01-10 12:00Z');
select pg_temp.pay(pg_temp.o(2), 'full', 'baridimob', 2100, '2025-01-15 09:00Z');
select pg_temp.pay(pg_temp.o(3), 'full', 'ccp', 3000, '2025-01-31 22:59Z');
select pg_temp.pay(pg_temp.o(4), 'deposit', 'ccp', 2000, '2024-12-31 23:30Z');
select pg_temp.pay(pg_temp.o(5), 'deposit', 'baridimob', 1000, '2025-01-05 09:00Z');
select pg_temp.pay(pg_temp.o(6), 'deposit', 'ccp', 800, '2025-01-06 09:00Z');
select pg_temp.pay(pg_temp.o(6), 'refund', 'ccp', 800, '2025-01-08 09:00Z');
select pg_temp.pay(pg_temp.o(7), 'deposit', 'cash', 1500, '2025-01-12 09:00Z');
select pg_temp.pay(pg_temp.o(8), 'deposit', 'ccp', 1000, '2025-01-14 09:00Z');
select pg_temp.pay(pg_temp.o(9), 'deposit', 'cash', 5000, '2025-01-20 09:00Z');
select pg_temp.pay(pg_temp.o(10), 'full', 'ccp', 1900, '2025-02-01 00:30Z');
select pg_temp.pay(pg_temp.o(11), 'deposit', 'ccp', 1000, '2025-01-25 09:00Z');
select pg_temp.pay(pg_temp.o(11), 'balance', 'cash', 3600, '2025-02-10 12:00Z');
select pg_temp.pay(pg_temp.o(12), 'deposit', 'baridimob', 700, '2025-02-03 09:00Z');
select pg_temp.pay(pg_temp.o(12), 'refund', 'baridimob', 300, '2025-02-20 09:00Z');
select pg_temp.pay(pg_temp.o(13), 'full', 'other', 5000, '2025-02-14 12:00Z');
select pg_temp.pay(pg_temp.o(16), 'full', 'cash', 1900, '2025-02-28 22:50Z');
select pg_temp.pay(pg_temp.o(17), 'deposit', 'cash', 500, '2025-01-02 09:00Z');
select pg_temp.pay(pg_temp.o(18), 'deposit', 'ccp', 2000, '2025-02-05 09:00Z');
select pg_temp.pay(pg_temp.o(18), 'balance', 'ccp', 2600, '2025-02-06 09:00Z');
select pg_temp.pay(pg_temp.o(19), 'full', 'ccp', 1900, '2025-03-05 09:00Z');
select pg_temp.pay(pg_temp.o(20), 'deposit', 'ccp', 1000, '2025-02-11 09:00Z');
select pg_temp.pay(pg_temp.o(20), 'refund', 'ccp', 1000, '2025-03-02 09:00Z');

-- Workshop
insert into public.workshops (id, title, starts_at, seats, price_per_seat)
values ('00000000-0000-4000-8000-0000000000f1', 'ورشة شموع', '2025-01-18 14:00Z', 10, 3000);
insert into public.workshop_bookings (id, workshop_id, name, phone, seats, amount_due) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000f1', 'مشاركة 1', '0660000001', 2, 6000),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000f1', 'مشاركة 2', '0660000002', 1, 3000);
insert into public.payments (workshop_booking_id, kind, method, amount, received_at) values
  ('00000000-0000-4000-8000-0000000000b1', 'full', 'cash', 6000, '2025-01-18 15:00Z'),
  ('00000000-0000-4000-8000-0000000000b2', 'deposit', 'baridimob', 1000, '2025-02-02 09:00Z');

-- Expenses
insert into public.expenses (expense_date, category_id, amount)
select v.d::date, ec.id, v.amount
from (values
  ('2025-01-03', 'المواد الأولية', 8000),
  ('2025-01-31', 'التغليف', 1200),
  ('2025-01-18', 'الورشات', 1500),
  ('2025-02-01', 'المواد الأولية', 5000),
  ('2025-02-15', 'الإشهار', 2500),
  ('2025-03-01', 'أخرى', 700)
) as v (d, cat, amount)
join public.expense_categories ec on ec.name = v.cat;

-- ---------------------------------------------------------------------------------------------
-- Sanity on the fixture totals (computed by triggers)
-- ---------------------------------------------------------------------------------------------
select is(
  (select sum(total) from public.orders)::bigint,
  (4400 + 2100 + 3000 + 6500 + 3400 + 2400 + 5000 + 2100 + 0 + 1900
   + 4600 + 2400 + 5000 + 2500 + 2500 + 1900 + 2000 + 4400 + 1900 + 3500)::bigint,
  'fixture order totals are what the table above says'
);
select is(
  (select ref from public.orders where id = pg_temp.o(4)),
  'ML-2025-0004',
  'reference year follows Africa/Algiers (created Dec 31 23:10 UTC = Jan 1 local)'
);

-- ---------------------------------------------------------------------------------------------
-- finance_summary
-- ---------------------------------------------------------------------------------------------
create temp table s_jan as select public.finance_summary('2025-01-01', '2025-01-31') as s;
create temp table s_feb as select public.finance_summary('2025-02-01', '2025-02-28') as s;
create temp table s_mar as select public.finance_summary('2025-03-01', '2025-03-31') as s;
create temp table s_q1 as select public.finance_summary('2025-01-01', '2025-03-31') as s;

select is((select s -> 'income_gross' from s_jan), '28300'::jsonb, 'Jan gross receipts');
select is((select s -> 'refunds' from s_jan), '800'::jsonb, 'Jan refunds');
select is((select s -> 'income' from s_jan), '27500'::jsonb, 'Jan income (Algiers midnight boundaries)');
select is((select s -> 'expenses' from s_jan), '10700'::jsonb, 'Jan expenses');
select is((select s -> 'net_profit' from s_jan), '16800'::jsonb, 'Jan net profit');
select is((select s -> 'margin_pct' from s_jan), '61.1'::jsonb, 'Jan margin %');
select is((select s -> 'delivered_sales' from s_jan), '8500'::jsonb, 'Jan delivered sales');
select is((select s -> 'delivered_count' from s_jan), '3'::jsonb, 'Jan delivered count');
select is((select s -> 'orders_created' from s_jan), '11'::jsonb, 'Jan orders created');
select is(
  (select s -> 'orders_by_status' from s_jan),
  '{"new":1,"confirmed":1,"in_production":1,"ready":1,"delivered":5,"cancelled":2}'::jsonb,
  'Jan orders by status'
);
select is((select s -> 'outstanding' from s_jan), '15600'::jsonb, 'outstanding balances (open orders)');
select is((select s -> 'outstanding_count' from s_jan), '6'::jsonb, 'outstanding order count');

select is((select s -> 'income' from s_feb), '19400'::jsonb, 'Feb income');
select is((select s -> 'refunds' from s_feb), '300'::jsonb, 'Feb refunds');
select is((select s -> 'expenses' from s_feb), '7500'::jsonb, 'Feb expenses');
select is((select s -> 'net_profit' from s_feb), '11900'::jsonb, 'Feb net profit');
select is((select s -> 'margin_pct' from s_feb), '61.3'::jsonb, 'Feb margin %');
select is((select s -> 'delivered_sales' from s_feb), '12600'::jsonb, 'Feb delivered sales');
select is((select s -> 'orders_created' from s_feb), '9'::jsonb, 'Feb orders created');

select is(
  (select jsonb_build_array(s -> 'income', s -> 'expenses', s -> 'net_profit', s -> 'delivered_sales') from s_mar),
  '[900, 700, 200, 3800]'::jsonb,
  'March income / expenses / net / delivered'
);
select is(
  (select jsonb_build_array(s -> 'income', s -> 'expenses', s -> 'net_profit', s -> 'margin_pct',
                            s -> 'delivered_sales', s -> 'delivered_count') from s_q1),
  '[47800, 18900, 28900, 60.5, 24900, 8]'::jsonb,
  'Q1 totals'
);

-- ---------------------------------------------------------------------------------------------
-- finance_breakdown
-- ---------------------------------------------------------------------------------------------
create temp table b_jan as select public.finance_breakdown('2025-01-01', '2025-01-31') as b;
create temp table b_feb as select public.finance_breakdown('2025-02-01', '2025-02-28') as b;
create temp table b_mar as select public.finance_breakdown('2025-03-01', '2025-03-31') as b;

select is(
  (select jsonb_agg(jsonb_build_object('k', coalesce(e ->> 'category_id', e ->> 'source'), 'amount', e -> 'amount', 'pct', e -> 'pct')
                    order by coalesce(e ->> 'category_id', e ->> 'source'))
   from b_jan, jsonb_array_elements(b -> 'income_by_source') e),
  '[{"k":"00000000-0000-4000-8000-0000000000c1","amount":10548,"pct":38.4},
    {"k":"00000000-0000-4000-8000-0000000000c2","amount":5619,"pct":20.4},
    {"k":"00000000-0000-4000-8000-0000000000c3","amount":333,"pct":1.2},
    {"k":"uncategorized","amount":5000,"pct":18.2},
    {"k":"workshops","amount":6000,"pct":21.8}]'::jsonb,
  'Jan income by source: proportional split, rounding to the dinar, pct by largest remainder'
);
select is(
  (select sum((e ->> 'amount')::bigint) from b_jan, jsonb_array_elements(b -> 'income_by_source') e)::bigint,
  27500::bigint,
  'Jan income by source adds up to income'
);
select is(
  (select sum((e ->> 'pct')::numeric) from b_jan, jsonb_array_elements(b -> 'income_by_source') e),
  100.0,
  'Jan source percentages sum to 100'
);
select is(
  (select jsonb_agg(jsonb_build_object('m', e ->> 'method', 'amount', e -> 'amount', 'pct', e -> 'pct'))
   from b_jan, jsonb_array_elements(b -> 'income_by_method') e),
  '[{"m":"cash","amount":16200,"pct":58.9},{"m":"ccp","amount":8200,"pct":29.8},{"m":"baridimob","amount":3100,"pct":11.3}]'::jsonb,
  'Jan income by payment method (refund netted on ccp)'
);
select is(
  (select jsonb_agg(jsonb_build_object('n', e ->> 'name', 'amount', e -> 'amount', 'pct', e -> 'pct'))
   from b_jan, jsonb_array_elements(b -> 'expenses_by_category') e),
  '[{"n":"المواد الأولية","amount":8000,"pct":74.8},{"n":"الورشات","amount":1500,"pct":14.0},{"n":"التغليف","amount":1200,"pct":11.2}]'::jsonb,
  'Jan expenses by category'
);
select is((select b -> 'income' from b_jan), '27500'::jsonb, 'breakdown income matches summary');
select is(
  (select e ->> 'name' from b_jan, jsonb_array_elements(b -> 'income_by_source') e where e ->> 'source' = 'workshops'),
  'الورشات',
  'workshop income is labelled الورشات'
);

select is(
  (select jsonb_agg(jsonb_build_object('k', coalesce(e ->> 'category_id', e ->> 'source'), 'amount', e -> 'amount', 'pct', e -> 'pct'))
   from b_feb, jsonb_array_elements(b -> 'income_by_source') e),
  '[{"k":"00000000-0000-4000-8000-0000000000c2","amount":9229,"pct":47.6},
    {"k":"00000000-0000-4000-8000-0000000000c1","amount":9171,"pct":47.3},
    {"k":"workshops","amount":1000,"pct":5.1}]'::jsonb,
  'Feb income by source'
);
select is(
  (select jsonb_agg(jsonb_build_object('m', e ->> 'method', 'amount', e -> 'amount'))
   from b_feb, jsonb_array_elements(b -> 'income_by_method') e),
  '[{"m":"ccp","amount":7500},{"m":"cash","amount":5500},{"m":"other","amount":5000},{"m":"baridimob","amount":1400}]'::jsonb,
  'Feb income by payment method'
);
select is(
  (select sum((e ->> 'pct')::numeric) from b_feb, jsonb_array_elements(b -> 'income_by_method') e),
  100.0,
  'Feb method percentages sum to 100'
);

select is(
  (select jsonb_agg(jsonb_build_object('k', e ->> 'category_id', 'amount', e -> 'amount', 'pct', e -> 'pct')
                    order by e ->> 'category_id')
   from b_mar, jsonb_array_elements(b -> 'income_by_source') e),
  '[{"k":"00000000-0000-4000-8000-0000000000c1","amount":-571,"pct":null},
    {"k":"00000000-0000-4000-8000-0000000000c2","amount":1471,"pct":null}]'::jsonb,
  'March: a refund larger than the category income gives a negative share and no percentages'
);

-- ---------------------------------------------------------------------------------------------
-- finance_trend
-- ---------------------------------------------------------------------------------------------
select is(
  public.finance_trend(3, '2025-03-15'),
  '[{"month":"2025-01","income":27500,"expenses":10700,"net_profit":16800},
    {"month":"2025-02","income":19400,"expenses":7500,"net_profit":11900},
    {"month":"2025-03","income":900,"expenses":700,"net_profit":200}]'::jsonb,
  'trend: 3 months ending March 2025'
);
select is(
  jsonb_array_length(public.finance_trend(12, '2025-03-15')),
  12,
  'trend returns one row per month'
);
select is(
  (select jsonb_agg(e) from jsonb_array_elements(public.finance_trend(12, '2025-03-15')) e
   where e ->> 'month' < '2025-01'),
  (select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'income', 0, 'expenses', 0, 'net_profit', 0) order by m)
   from generate_series('2024-04-01'::date, '2024-12-01'::date, interval '1 month') m),
  'months without activity are zeros'
);
select is(public.finance_trend(1, null) -> 0 ->> 'month', to_char(public.shop_today(), 'YYYY-MM'), 'trend defaults to the current month');

-- ---------------------------------------------------------------------------------------------
-- order_balances
-- ---------------------------------------------------------------------------------------------
select is(
  (select row(balance, overpaid, is_open)::text from public.order_balances where order_id = pg_temp.o(9)),
  row(0::bigint, 5000::bigint, false)::text,
  'quote paid before pricing: balance 0, overpaid 5000, not open (no price yet)'
);
select is(
  (select row(balance, overpaid)::text from public.order_balances where order_id = pg_temp.o(18)),
  row(0::bigint, 200::bigint)::text,
  'overpayment flagged, balance never negative'
);
select is(
  (select row(balance, status)::text from public.order_balances where order_id = pg_temp.o(17)),
  row(1500::bigint, 'delivered')::text,
  'delivered but unpaid order keeps its balance'
);
select is(
  (select row(paid_in, refunded, paid_net, is_open)::text from public.order_balances where order_id = pg_temp.o(12)),
  row(700::bigint, 300::bigint, 400::bigint, false)::text,
  'returned order: partial refund netted, not open'
);

-- ---------------------------------------------------------------------------------------------
-- Period helpers and validation
-- ---------------------------------------------------------------------------------------------
select is(
  (select row(start_at, end_at)::text from public.shop_period_bounds('2025-01-01', '2025-01-31')),
  row('2024-12-31 23:00Z'::timestamptz, '2025-01-31 23:00Z'::timestamptz)::text,
  'January in Algiers = [Dec 31 23:00Z, Jan 31 23:00Z)'
);
select throws_ok($$select public.finance_summary('2025-02-01', '2025-01-01')$$, 'P0001', 'ML_INVALID_RANGE', 'reversed range rejected');
select throws_ok($$select public.finance_trend(0)$$, 'P0001', 'ML_INVALID_RANGE', 'trend months must be 1..36');

-- One-day period on a boundary: Feb 1 local includes O10's payment at 00:30Z and O03's delivery.
select is(
  (select jsonb_build_array(s -> 'income', s -> 'delivered_sales')
   from (select public.finance_summary('2025-02-01', '2025-02-01') as s) x),
  '[1900, 3000]'::jsonb,
  'single day Feb 1: O10 payment and O03 delivery'
);

select * from finish();
rollback;
