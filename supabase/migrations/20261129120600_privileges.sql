-- Privileges. Supabase grants ALL on new public tables and functions to anon, authenticated and
-- service_role, and Postgres grants EXECUTE on every new function to PUBLIC. This migration
-- replaces that with an explicit allow-list. RLS still applies on top of table grants.
--
-- Rule for every later migration: after creating a function, run
--   revoke execute on function public.<fn>(<args>) from public, anon, authenticated;
-- then grant it only to the roles that need it. New tables: enable RLS, add the admin policy,
-- and revoke all from anon (the default privileges below already stop new grants to anon).

-- ---------------------------------------------------------------------------------------------
-- Tables and views
-- ---------------------------------------------------------------------------------------------

-- anon: nothing, on any table, view or sequence.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- authenticated: plain DML only (no TRUNCATE, which ignores RLS; no REFERENCES / TRIGGER).
-- RLS policies restrict every row to admins.
revoke all on all tables in schema public from authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Internal tables: no client access, even for admins.
revoke all on public.rate_limits, public.order_ref_counters from authenticated;

-- Read-only for admins.
revoke insert, update, delete on public.order_events, public.admins, public.order_balances
  from authenticated;

-- Settings is a single row: read and update only.
revoke insert, delete on public.settings from authenticated;

-- Future objects created by the migration role.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon;

-- ---------------------------------------------------------------------------------------------
-- Functions: deny by default, then allow-list.
-- ---------------------------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

-- Public (anon) read RPCs used by /order.
grant execute on function public.get_public_catalog() to anon, authenticated, service_role;
grant execute on function public.get_communes(integer) to anon, authenticated, service_role;
grant execute on function public.get_delivery_quote(integer, public.delivery_type, uuid)
  to anon, authenticated, service_role;

-- Used inside RLS policies (storage policies are evaluated for every role).
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Server-only (service role), called from server actions after validation.
grant execute on function public.create_order(jsonb) to service_role;
grant execute on function public.check_rate_limit(text, integer, interval) to service_role;

-- Admin RPCs (security invoker + explicit admin check) and the helpers they call as the caller.
grant execute on function public.finance_summary(date, date) to authenticated, service_role;
grant execute on function public.finance_breakdown(date, date) to authenticated, service_role;
grant execute on function public.finance_trend(integer, date) to authenticated, service_role;
grant execute on function public._require_admin() to authenticated, service_role;
grant execute on function public._check_period(date, date) to authenticated, service_role;
grant execute on function public._add_pct(jsonb) to authenticated, service_role;
grant execute on function public.shop_period_bounds(date, date) to authenticated, service_role;

-- Pure helpers, harmless and handy for admin queries.
grant execute on function public.shop_today() to authenticated, service_role;
grant execute on function public.normalize_phone_dz(text) to authenticated, service_role;

-- Everything else (next_order_ref, _delivery_rate, _try_*, _order_result, audit helpers,
-- trigger functions) stays callable only by the owner and by security definer code.
