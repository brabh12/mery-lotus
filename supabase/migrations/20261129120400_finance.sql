-- Finance (docs/BRIEF.md §4.5). Cash basis. All amounts are integer DZD.
--
-- Definitions (must match the brief exactly):
--   Income (المداخيل)        = sum of payments received in the period (order deposits, balances,
--                              full payments, workshop payments) minus refunds received in the
--                              period. Cancelled orders keep the income of any kept deposit.
--   Expenses (المصاريف)      = sum of expenses dated in the period.
--   Net profit (الربح الصافي) = Income - Expenses. Margin % = profit / income (null when income = 0).
--   Delivered sales           = sum of totals of orders whose delivered_at falls in the period
--                              and whose status is still 'delivered' (info KPI).
--   Outstanding               = sum of positive balances of open orders (status not cancelled /
--                              returned). Delivered orders that are fully paid have balance 0 and
--                              drop out by themselves. It is a current snapshot, not tied to the
--                              period.
--   No per-product cost in profit: raw materials are expenses (no double counting).
--
-- Periods are [p_from 00:00, p_to + 1 day 00:00) in Africa/Algiers, inclusive of both dates.
-- Finance functions are security invoker (RLS applies) and also refuse non-admin callers.

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------

-- Admin gate for invoker functions. Also lets the service role and the migration/test owner in.
create function public._require_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not (public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin')) then
    raise exception 'ML_FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;

-- Instant bounds of a date range in the shop zone. Use it for KPI drill-down lists so they
-- select exactly the records the finance functions counted:
--   received_at >= start_at and received_at < end_at
create function public.shop_period_bounds(p_from date, p_to date)
returns table (start_at timestamptz, end_at timestamptz)
language sql
immutable
set search_path = ''
as $$
  select p_from::timestamp at time zone 'Africa/Algiers',
         (p_to + 1)::timestamp at time zone 'Africa/Algiers'
$$;

create function public._check_period(p_from date, p_to date)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 3660 then
    raise exception 'ML_INVALID_RANGE';
  end if;
end;
$$;

-- Adds "pct" (one decimal) to each element of an array of objects with an integer "amount".
-- Largest-remainder rounding, so the percentages of a list always sum to exactly 100.0.
-- pct is null for every element when the total is not positive or any amount is negative
-- (a share of a negative number is meaningless).
create function public._add_pct(p_items jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  with i as (
    select e.value as v, e.ordinality as n, (e.value ->> 'amount')::numeric as a
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as e
  ),
  t as (
    select sum(a) as tot, bool_and(a >= 0) as nonneg from i
  ),
  b as (
    select i.v, i.n,
           case when t.tot > 0 and t.nonneg then floor(i.a * 1000 / t.tot) end as base,
           case when t.tot > 0 and t.nonneg then mod(i.a * 1000, t.tot) end as rem
    from i cross join t
  ),
  r as (
    select b.*,
           1000 - sum(b.base) over () as leftover,
           row_number() over (order by b.rem desc nulls last, b.n) as rn
    from b
  )
  select coalesce(
    jsonb_agg(
      r.v || jsonb_build_object(
        'pct',
        case when r.base is null then null
             else round((r.base + case when r.rn <= r.leftover then 1 else 0 end) / 10.0, 1) end
      )
      order by r.n
    ),
    '[]'::jsonb
  )
  from r
$$;

-- ---------------------------------------------------------------------------------------------
-- Balances
-- ---------------------------------------------------------------------------------------------

-- balance = total - (payments - refunds), never negative; overpaid flags the opposite case.
create view public.order_balances
with (security_invoker = true)
as
select o.id as order_id,
       o.ref,
       o.status,
       o.customer_id,
       o.total,
       coalesce(p.paid_in, 0)::bigint as paid_in,
       coalesce(p.refunded, 0)::bigint as refunded,
       (coalesce(p.paid_in, 0) - coalesce(p.refunded, 0))::bigint as paid_net,
       greatest(o.total - (coalesce(p.paid_in, 0) - coalesce(p.refunded, 0)), 0)::bigint as balance,
       greatest((coalesce(p.paid_in, 0) - coalesce(p.refunded, 0)) - o.total, 0)::bigint as overpaid,
       (o.status not in ('cancelled', 'returned')) as is_open
from public.orders o
left join (
  select pay.order_id,
         sum(pay.amount) filter (where pay.kind <> 'refund') as paid_in,
         sum(pay.amount) filter (where pay.kind = 'refund') as refunded
  from public.payments pay
  where pay.order_id is not null
  group by pay.order_id
) p on p.order_id = o.id;

-- ---------------------------------------------------------------------------------------------
-- finance_summary
-- ---------------------------------------------------------------------------------------------
create function public.finance_summary(p_from date, p_to date)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_income_gross bigint;
  v_refunds bigint;
  v_payments_count integer;
  v_income bigint;
  v_expenses bigint;
  v_expenses_count integer;
  v_profit bigint;
  v_delivered bigint;
  v_delivered_count integer;
  v_outstanding bigint;
  v_outstanding_count integer;
  v_created_count integer;
  v_by_status jsonb;
begin
  perform public._require_admin();
  perform public._check_period(p_from, p_to);
  select b.start_at, b.end_at into v_start, v_end from public.shop_period_bounds(p_from, p_to) b;

  select coalesce(sum(p.amount) filter (where p.kind <> 'refund'), 0),
         coalesce(sum(p.amount) filter (where p.kind = 'refund'), 0),
         count(*)
    into v_income_gross, v_refunds, v_payments_count
  from public.payments p
  where p.received_at >= v_start and p.received_at < v_end;

  v_income := v_income_gross - v_refunds;

  select coalesce(sum(e.amount), 0), count(*)
    into v_expenses, v_expenses_count
  from public.expenses e
  where e.expense_date between p_from and p_to;

  v_profit := v_income - v_expenses;

  select coalesce(sum(o.total), 0), count(*)
    into v_delivered, v_delivered_count
  from public.orders o
  where o.status = 'delivered'
    and o.delivered_at >= v_start and o.delivered_at < v_end;

  select coalesce(sum(b.balance), 0), count(*)
    into v_outstanding, v_outstanding_count
  from public.order_balances b
  where b.is_open and b.balance > 0;

  select count(*) into v_created_count
  from public.orders o
  where o.created_at >= v_start and o.created_at < v_end;

  select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb)
    into v_by_status
  from (
    select o.status, count(*) as n
    from public.orders o
    where o.created_at >= v_start and o.created_at < v_end
    group by o.status
  ) s;

  return jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'income', v_income,
    'income_gross', v_income_gross,
    'refunds', v_refunds,
    'payments_count', v_payments_count,
    'expenses', v_expenses,
    'expenses_count', v_expenses_count,
    'net_profit', v_profit,
    'margin_pct', case when v_income > 0 then round(v_profit * 100.0 / v_income, 1) end,
    'delivered_sales', v_delivered,
    'delivered_count', v_delivered_count,
    'outstanding', v_outstanding,
    'outstanding_count', v_outstanding_count,
    'orders_created', v_created_count,
    'orders_by_status', v_by_status
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- finance_breakdown
-- ---------------------------------------------------------------------------------------------

-- Income attribution to product categories (BRIEF §4.5 "income by source"):
--   Each order payment received in the period (refunds negative) is split across the order's
--   categories in proportion to the order's CURRENT line totals per category
--   (order_items.category_id, the category snapshot taken when the line was created).
--   The delivery fee and the discount are not separate sources: they are spread with the lines.
--   Integer split: each share is floor(amount * weight / total_weight); the dinars left over
--   go one by one to the categories with the largest remainders (ties: lowest category id),
--   so the shares of a payment always add up to the payment exactly.
--   Orders with no priced line (unpriced quote) and lines whose category was deleted go to
--   source 'uncategorized'. Workshop payments go to source 'workshops'.
create function public.finance_breakdown(p_from date, p_to date)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_by_source jsonb;
  v_by_method jsonb;
  v_expenses jsonb;
  v_income bigint;
  v_expense_total bigint;
begin
  perform public._require_admin();
  perform public._check_period(p_from, p_to);
  select b.start_at, b.end_at into v_start, v_end from public.shop_period_bounds(p_from, p_to) b;

  with pay as (
    select p.id,
           p.order_id,
           p.workshop_booking_id,
           p.method,
           case when p.kind = 'refund' then -p.amount else p.amount end as signed
    from public.payments p
    where p.received_at >= v_start and p.received_at < v_end
  ),
  weights as (
    select i.order_id, i.category_id, sum(i.line_total)::numeric as w
    from public.order_items i
    where i.order_id in (select pay.order_id from pay)
    group by i.order_id, i.category_id
    having sum(i.line_total) > 0
  ),
  order_weight as (
    select w.order_id, sum(w.w) as tw from weights w group by w.order_id
  ),
  split as (
    select pay.id as payment_id,
           pay.signed,
           w.category_id,
           floor(abs(pay.signed) * w.w / ow.tw) as base,
           mod(abs(pay.signed) * w.w, ow.tw) as rem
    from pay
    join weights w on w.order_id = pay.order_id
    join order_weight ow on ow.order_id = pay.order_id
  ),
  split_final as (
    select s.category_id,
           sign(s.signed) * (
             s.base + case
               when row_number() over (
                      partition by s.payment_id
                      order by s.rem desc, s.category_id nulls last
                    ) <= abs(s.signed) - sum(s.base) over (partition by s.payment_id)
               then 1 else 0 end
           ) as amount
    from split s
  ),
  sources as (
    select case when sf.category_id is null then 'uncategorized' else 'category' end as source,
           sf.category_id,
           sf.amount
    from split_final sf
    union all
    select 'workshops', null, pay.signed
    from pay
    where pay.workshop_booking_id is not null
    union all
    select 'uncategorized', null, pay.signed
    from pay
    where pay.order_id is not null
      and not exists (select 1 from order_weight ow where ow.order_id = pay.order_id)
  ),
  grouped as (
    select s.source, s.category_id, sum(s.amount)::bigint as amount
    from sources s
    group by s.source, s.category_id
    having sum(s.amount) <> 0
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'source', g.source,
        'category_id', g.category_id,
        'name', case g.source
                  when 'workshops' then 'الورشات'
                  when 'uncategorized' then 'غير مصنّف'
                  else c.name
                end,
        'amount', g.amount
      )
      order by g.amount desc, g.source, c.name
    ),
    '[]'::jsonb
  )
    into v_by_source
  from grouped g
  left join public.categories c on c.id = g.category_id;

  select coalesce(
    jsonb_agg(jsonb_build_object('method', m.method, 'amount', m.amount) order by m.amount desc, m.method),
    '[]'::jsonb
  )
    into v_by_method
  from (
    select p.method,
           sum(case when p.kind = 'refund' then -p.amount else p.amount end)::bigint as amount
    from public.payments p
    where p.received_at >= v_start and p.received_at < v_end
    group by p.method
    having sum(case when p.kind = 'refund' then -p.amount else p.amount end) <> 0
  ) m;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('category_id', x.category_id, 'name', x.name, 'amount', x.amount)
      order by x.amount desc, x.name
    ),
    '[]'::jsonb
  )
    into v_expenses
  from (
    select e.category_id, ec.name, sum(e.amount)::bigint as amount
    from public.expenses e
    join public.expense_categories ec on ec.id = e.category_id
    where e.expense_date between p_from and p_to
    group by e.category_id, ec.name
  ) x;

  select coalesce(sum(case when p.kind = 'refund' then -p.amount else p.amount end), 0)
    into v_income
  from public.payments p
  where p.received_at >= v_start and p.received_at < v_end;

  select coalesce(sum(e.amount), 0) into v_expense_total
  from public.expenses e
  where e.expense_date between p_from and p_to;

  return jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'income', v_income,
    'expenses', v_expense_total,
    'income_by_source', public._add_pct(v_by_source),
    'income_by_method', public._add_pct(v_by_method),
    'expenses_by_category', public._add_pct(v_expenses)
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- finance_trend
-- ---------------------------------------------------------------------------------------------

-- Monthly income / expenses / net profit for the last p_months calendar months (Africa/Algiers),
-- oldest first, ending with the month that contains p_until (default: today in the shop zone).
-- Same definitions as finance_summary, month by month.
create function public.finance_trend(p_months integer default 12, p_until date default null)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_last_month date;
  v_result jsonb;
begin
  perform public._require_admin();
  if p_months is null or p_months not between 1 and 36 then
    raise exception 'ML_INVALID_RANGE';
  end if;

  v_last_month := date_trunc('month', coalesce(p_until, public.shop_today())::timestamp)::date;

  with months as (
    select (v_last_month - make_interval(months => g))::date as month_start
    from generate_series(p_months - 1, 0, -1) as g
  ),
  bounds as (
    select m.month_start,
           m.month_start::timestamp at time zone 'Africa/Algiers' as start_at,
           (m.month_start + interval '1 month')::timestamp at time zone 'Africa/Algiers' as end_at,
           (m.month_start + interval '1 month')::date - 1 as last_day
    from months m
  ),
  monthly as (
    select b.month_start,
           coalesce((
             select sum(case when p.kind = 'refund' then -p.amount else p.amount end)
             from public.payments p
             where p.received_at >= b.start_at and p.received_at < b.end_at
           ), 0)::bigint as income,
           coalesce((
             select sum(e.amount)
             from public.expenses e
             where e.expense_date between b.month_start and b.last_day
           ), 0)::bigint as expenses
    from bounds b
  )
  select jsonb_agg(
           jsonb_build_object(
             'month', to_char(r.month_start, 'YYYY-MM'),
             'income', r.income,
             'expenses', r.expenses,
             'net_profit', r.income - r.expenses
           )
           order by r.month_start
         )
    into v_result
  from monthly r;

  return v_result;
end;
$$;
