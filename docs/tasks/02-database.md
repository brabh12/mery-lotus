# 02 — Database (Opus). Correctness and security are the priority.
Create Supabase migrations in `supabase/migrations/` (timestamped SQL) implementing docs/BRIEF.md §5. Requirements:
- All money columns `bigint not null default 0 check (>= 0)` (refund amounts stored positive with kind='refund').
- Enums for order_status, delivery_type, payment_kind, payment_method.
- RLS ON for every table. `public.is_admin()` SECURITY DEFINER STABLE (checks admins.user_id = auth.uid()), `set search_path = ''`.
  Admin: full CRUD policies. anon/authenticated non-admin: NO table access (revoke). Public read only through RPCs.
- RPC `get_public_catalog()` → active categories/products/options/images + settings needed by the form (no costs, no internal notes).
- RPC `get_delivery_quote(wilaya_code, delivery_type, company?)`.
- RPC `create_order(payload jsonb)` SECURITY DEFINER, `search_path=''`, callable by service role only (the server action calls it):
  validates product ids/options/qty (1..1000), recomputes ALL prices from DB, delivery fee from rates, deposit from settings rules,
  due_date = today(Africa/Algiers) + max(prep_days) (or event_date logic for wedding), upserts customer by phone,
  rejects blacklisted phones and closed shop, enforces idempotency_key unique, generates ref `ML-YYYY-NNNN` (sequence per year, race-safe),
  writes order_events('created'). Returns {ref, total, deposit_required, due_date}. Quote products → is_quote=true, prices 0, status new.
- RPC `check_rate_limit(key text, max int, window interval)` used by server actions.
- Trigger: recompute orders.subtotal/total when order_items/discount/delivery_fee change; order_events on status/money edits (old/new jsonb, actor auth.uid()).
- View/RPC for balances: `order_balances` (paid_net, balance).
- Finance RPC `finance_summary(from date, to date)` per BRIEF §4.5 definitions exactly (cash basis, Africa/Algiers day boundaries),
  plus `finance_breakdown(from,to)` (income by category/workshops, by method; expenses by category) and `finance_trend(months int)`.
  Income attribution to category: split an order's payments proportionally to its line totals (document this in SQL comment).
- Storage buckets + policies (product-images public read; order-uploads & receipts private, admin read; anon upload only via signed upload URLs created server-side).
- Seed (`supabase/seed.sql`): categories from BRIEF, expense categories, default settings, message templates (Arabic), 3 sample products marked TODO_CLIENT,
  wilayas+communes import structure with a small sample and a clear TODO to load the verified official list. Delivery rates: placeholders TODO_CLIENT.
- Write `supabase/tests/` SQL checks (or a `scripts/verify-db.md`) proving: anon cannot select any table; create_order ignores client prices;
  finance numbers on a fixed 20-order fixture match hand-calculated values.
- Generate TS types into `src/lib/database.types.ts` (write them by hand from the schema if the CLI isn't linked).
Update docs/PROGRESS.md with any assumptions.
