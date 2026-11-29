-- Row level security.
--
-- Model
--   * Admin = a row in public.admins for auth.uid(). Admins get full CRUD through RLS policies
--     scoped `to authenticated`. Signed-in users who are not admins match no policy: they see
--     nothing and can change nothing.
--   * anon has no table privileges at all (revoked in the privileges migration). The public form
--     reads through get_public_catalog / get_communes / get_delivery_quote and writes only through
--     the server action, which calls create_order with the service role.
--   * service_role bypasses RLS (Supabase default). Use it only in server code.
--   * Security definer functions are owned by the migration role (table owner), so they are not
--     subject to RLS. Each one sets search_path = '' and fully qualifies every name.

-- True when the current JWT user is an admin. Security definer so it can read public.admins
-- (whose own policy calls this function) without recursion.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a where a.user_id = (select auth.uid())
  )
$$;

-- RLS on every table in the schema, including any table added above this migration.
do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Full CRUD for admins. `(select public.is_admin())` is evaluated once per statement.
do $$
declare
  t text;
begin
  foreach t in array array[
    'categories', 'products', 'product_options', 'product_images',
    'wilayas', 'communes', 'delivery_companies', 'delivery_rates',
    'customers', 'orders', 'order_items', 'order_attachments',
    'workshops', 'workshop_bookings', 'payments',
    'expense_categories', 'expenses', 'message_templates'
  ] loop
    execute format(
      'create policy admin_all on public.%I for all to authenticated
         using ((select public.is_admin()))
         with check ((select public.is_admin()))',
      t
    );
  end loop;
end;
$$;

-- Settings: single row, read and update only.
create policy admin_select on public.settings
  for select to authenticated using ((select public.is_admin()));
create policy admin_update on public.settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Admins list: readable by admins. Adding or removing admins goes through the service role
-- (task 06: invite by email), never through the client.
create policy admin_select on public.admins
  for select to authenticated using ((select public.is_admin()));

-- Audit log: read-only for admins. Rows are written by security definer triggers only.
create policy admin_select on public.order_events
  for select to authenticated using ((select public.is_admin()));

-- public.rate_limits and public.order_ref_counters: RLS on, no policy (service role and
-- security definer functions only).
