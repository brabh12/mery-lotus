-- QA and security gate (task 12).
--
--   1. Order refunds are capped by the database: the refunds of an order never exceed what the
--      order received. Until now only admin_close_order and the addPayment action checked it, so
--      two refunds sent at once, a direct table write, or deleting a deposit that had already been
--      refunded could leave an order with negative money (and the shop's income too low).
--      Workshop bookings already had this rule (_assert_booking_refunds).
--   2. expense_events: audit log of expense create / edit / delete (BRIEF: every money-affecting
--      edit is logged). A separate table, so order history readers stay unchanged and the history
--      outlives a deleted expense (no foreign key).
--   3. storage_orphans(): files in the three buckets that no row points to any more (upload signed
--      but never recorded, order or product deleted, receipt replaced while the remove failed).
--      Read by the /api/cron/cleanup-uploads job, which deletes them through the Storage API.
--
-- Rule of 20261129120600_privileges.sql: deny by default, then allow-list.

-- ---------------------------------------------------------------------------------------------
-- 1. Order refund cap
-- ---------------------------------------------------------------------------------------------

-- Raises when an order has been refunded more than it received. The row lock on the order makes
-- two refunds sent at once queue, and the second one sees the first.
create function public._assert_order_refunds(p_order_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform 1 from public.orders o where o.id = p_order_id for no key update;
  if not found then
    return; -- the order itself is being deleted
  end if;
  if (
    select coalesce(sum(case when p.kind = 'refund' then -p.amount else p.amount end), 0)
    from public.payments p
    where p.order_id = p_order_id
  ) < 0 then
    raise exception 'ML_REFUND_TOO_HIGH' using detail = format('order %s', p_order_id);
  end if;
end;
$$;

create function public.tg_order_payments_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Money left an order (payment deleted, edited, or moved elsewhere).
  if tg_op in ('UPDATE', 'DELETE') and old.order_id is not null then
    perform public._assert_order_refunds(old.order_id);
  end if;
  -- A new refund, or an edited payment, on an order.
  if tg_op in ('INSERT', 'UPDATE') and new.order_id is not null
     and (tg_op = 'UPDATE' or new.kind = 'refund') then
    perform public._assert_order_refunds(new.order_id);
  end if;
  return null;
end;
$$;

create trigger order_payments_guard
  after insert or update or delete on public.payments
  for each row execute function public.tg_order_payments_guard();

-- ---------------------------------------------------------------------------------------------
-- 2. Expense audit log
-- ---------------------------------------------------------------------------------------------

-- type: created | updated | deleted. Written only by the trigger below, read by admins.
create table public.expense_events (
  id         bigint generated always as identity primary key,
  expense_id uuid not null, -- no foreign key on purpose: history outlives a deleted expense
  type       text not null check (type in ('created', 'updated', 'deleted')),
  old        jsonb,
  new        jsonb,
  actor      uuid,          -- auth.uid() of the admin; null for the service role
  created_at timestamptz not null default now()
);
create index expense_events_expense_id_idx on public.expense_events (expense_id, created_at);

alter table public.expense_events enable row level security;
create policy admin_select on public.expense_events
  for select to authenticated using ((select public.is_admin()));

create function public._expense_audit(p public.expenses)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'expense_date', p.expense_date,
    'category_id', p.category_id,
    'amount', p.amount,
    'supplier', p.supplier,
    'note', p.note,
    'receipt_path', p.receipt_path,
    'workshop_id', p.workshop_id
  )
$$;

create function public.tg_expenses_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.expense_events (expense_id, type, new, actor)
    values (new.id, 'created', public._expense_audit(new), auth.uid());
  elsif tg_op = 'DELETE' then
    insert into public.expense_events (expense_id, type, old, actor)
    values (old.id, 'deleted', public._expense_audit(old), auth.uid());
  elsif public._expense_audit(old) is distinct from public._expense_audit(new) then
    insert into public.expense_events (expense_id, type, old, new, actor)
    values (new.id, 'updated', public._expense_audit(old), public._expense_audit(new), auth.uid());
  end if;
  return null;
end;
$$;

create trigger expenses_audit
  after insert or update or delete on public.expenses
  for each row execute function public.tg_expenses_audit();

-- Expenses recorded before this migration get one 'created' event with their current values,
-- so every expense has a starting point in its history.
insert into public.expense_events (expense_id, type, new, actor, created_at)
select e.id, 'created', public._expense_audit(e), e.created_by, e.created_at
from public.expenses e;

-- ---------------------------------------------------------------------------------------------
-- 3. Orphaned uploads
-- ---------------------------------------------------------------------------------------------

-- Files older than p_min_age that no row references:
--   order-uploads  orders/<order id>/...   order_attachments.storage_path
--   receipts       expenses/...            expenses.receipt_path
--   product-images products/<id>/...       product_images.storage_path
--                  branding/...            settings.logo_path
-- Only these folders are considered, so a file put elsewhere by hand is never listed.
-- Security invoker and granted to service_role only (it reads storage.objects as the caller).
create function public.storage_orphans(
  p_min_age interval default interval '2 days',
  p_limit integer default 500
)
returns table (bucket_id text, name text, created_at timestamptz)
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_min_age is null or p_min_age < interval '1 hour' then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'p_min_age';
  end if;
  if p_limit is null or p_limit not between 1 and 1000 then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'p_limit';
  end if;

  return query
  select o.bucket_id::text, o.name::text, o.created_at
  from storage.objects o
  where o.created_at < now() - p_min_age
    and (
      (o.bucket_id = 'order-uploads' and o.name like 'orders/%'
        and not exists (select 1 from public.order_attachments a where a.storage_path = o.name))
      or (o.bucket_id = 'receipts' and o.name like 'expenses/%'
        and not exists (select 1 from public.expenses e where e.receipt_path = o.name))
      or (o.bucket_id = 'product-images' and o.name like 'products/%'
        and not exists (select 1 from public.product_images i where i.storage_path = o.name))
      or (o.bucket_id = 'product-images' and o.name like 'branding/%'
        and not exists (select 1 from public.settings s where s.logo_path = o.name))
    )
  order by o.created_at
  limit p_limit;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------------------------

-- Audit log: read-only for admins (RLS above), nothing for anon.
revoke all on public.expense_events from anon, authenticated;
grant select on public.expense_events to authenticated;
revoke all on sequence public.expense_events_id_seq from anon, authenticated;

revoke execute on function public._assert_order_refunds(uuid) from public, anon, authenticated;
revoke execute on function public.tg_order_payments_guard() from public, anon, authenticated;
revoke execute on function public._expense_audit(public.expenses) from public, anon, authenticated;
revoke execute on function public.tg_expenses_audit() from public, anon, authenticated;
revoke execute on function public.storage_orphans(interval, integer) from public, anon, authenticated;
grant execute on function public.storage_orphans(interval, integer) to service_role;
