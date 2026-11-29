-- Audit fixes (docs/audit/0-triage.md, DB team).
--
--   M1  Unpriced quotes are not money owed: order_balances.is_open excludes quotes, so the
--       outstanding KPI (finance_summary) and its list (is_open filter) leave them out.
--   M2  The required deposit never exceeds the order total: capped in admin_create_order and
--       after a line is edited or removed (_admin_refresh_order_flags). Not in the orders
--       before-write trigger: create_order inserts the order before its lines.
--   M5  Moving a line to another category is logged (category_id in the _item_audit snapshot).
--   S6  Admins cannot delete orders (the cascade would erase the audit log). Cancel instead.
--   P3  The settings row exists without the seed (table defaults: no deposit, orders open).
--   P7  normalize_phone_dz also strips the bidi embedding / isolate marks U+202A-202E and
--       U+2066-2069 that WhatsApp and contacts add around pasted numbers.
--
-- create or replace keeps each object's existing privileges (see 20261129120600_privileges.sql).

-- ---------------------------------------------------------------------------------------------
-- M1. Quotes are not open balances
-- ---------------------------------------------------------------------------------------------
create or replace view public.order_balances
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
       (o.status not in ('cancelled', 'returned') and not o.is_quote) as is_open
from public.orders o
left join (
  select pay.order_id,
         sum(pay.amount) filter (where pay.kind <> 'refund') as paid_in,
         sum(pay.amount) filter (where pay.kind = 'refund') as refunded
  from public.payments pay
  where pay.order_id is not null
  group by pay.order_id
) p on p.order_id = o.id;

-- Same as the privileges migration: nothing for anon, read-only for admins.
revoke all on public.order_balances from anon;
revoke insert, update, delete on public.order_balances from authenticated;

-- ---------------------------------------------------------------------------------------------
-- M2. Deposit capped to the total
-- ---------------------------------------------------------------------------------------------

-- Unchanged from 20261129130000_admin_orders.sql except the cap after the deposit rule.
create or replace function public.admin_create_order(payload jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_settings public.settings;
  v_today date := public.shop_today();
  v_key text;
  v_existing public.orders;
  v_order public.orders;
  v_order_id uuid := gen_random_uuid();

  v_status public.order_status;
  v_name text;
  v_phone text;
  v_instagram text;

  v_wilaya integer;
  v_commune bigint;
  v_type public.delivery_type;
  v_address text;
  v_company uuid;
  v_rate record;
  v_fee bigint;

  v_item jsonb;
  v_line jsonb;
  v_lines jsonb := '[]'::jsonb;
  v_idx integer := 0;
  v_subtotal bigint := 0;
  v_max_prep integer := 0;
  v_is_quote boolean := false;
  v_is_wedding boolean := false;

  v_discount bigint;
  v_deposit bigint;
  v_due date;
  v_event_date date;
  v_guest_count integer;
  v_theme text;
  v_notes text;
  v_internal text;
begin
  perform public._assert_is_admin();

  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'ML_INVALID_PAYLOAD';
  end if;

  v_key := nullif(btrim(payload ->> 'idempotency_key'), '');
  if v_key is null or char_length(v_key) not between 8 and 90 then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'idempotency_key';
  end if;
  v_key := 'admin:' || v_key; -- never collides with a key from the public form
  perform pg_advisory_xact_lock(hashtextextended('create_order:' || v_key, 0));

  select * into v_existing from public.orders o where o.idempotency_key = v_key;
  if found then
    return jsonb_build_object('order_id', v_existing.id, 'ref', v_existing.ref, 'duplicate', true);
  end if;

  select * into v_settings from public.settings s where s.id;
  if not found then
    raise exception 'ML_INTERNAL' using detail = 'settings';
  end if;

  v_status := case coalesce(payload ->> 'status', 'new')
                when 'new' then 'new'
                when 'awaiting_deposit' then 'awaiting_deposit'
                when 'confirmed' then 'confirmed'
                when 'in_production' then 'in_production'
                when 'ready' then 'ready'
                when 'shipped' then 'shipped'
                when 'delivered' then 'delivered'
              end::public.order_status;
  if v_status is null then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'status';
  end if;

  v_name := regexp_replace(btrim(coalesce(payload #>> '{customer,name}', '')), '\s+', ' ', 'g');
  if char_length(v_name) not between 2 and 120 then
    raise exception 'ML_INVALID_CUSTOMER' using detail = 'name';
  end if;
  v_phone := public.normalize_phone_dz(payload #>> '{customer,phone}');
  if v_phone !~ '^0[0-9]{8,9}$' then
    raise exception 'ML_INVALID_PHONE';
  end if;
  v_instagram := nullif(ltrim(btrim(coalesce(payload #>> '{customer,instagram}', '')), '@'), '');
  if char_length(v_instagram) > 60 then
    raise exception 'ML_INVALID_CUSTOMER' using detail = 'instagram';
  end if;

  -- Items first: delivery, deposit and due date depend on them.
  if jsonb_typeof(payload -> 'items') is distinct from 'array'
     or jsonb_array_length(payload -> 'items') not between 1 and 30 then
    raise exception 'ML_INVALID_ITEMS';
  end if;
  for v_item in select e.value from jsonb_array_elements(payload -> 'items') as e loop
    v_idx := v_idx + 1;
    v_line := public._admin_line(v_item) || jsonb_build_object('sort_order', v_idx);
    v_lines := v_lines || jsonb_build_array(v_line);
    v_subtotal := v_subtotal + (v_line ->> 'unit_price')::bigint * (v_line ->> 'qty')::integer;
    v_is_quote := v_is_quote
      or ((v_line ->> 'is_custom_quote')::boolean and (v_line ->> 'unit_price')::bigint = 0);
    v_is_wedding := v_is_wedding or (v_line ->> 'is_wedding')::boolean;
    v_max_prep := greatest(
      v_max_prep,
      coalesce((v_line ->> 'prep_days')::integer, v_settings.default_prep_days)
    );
  end loop;

  -- Delivery: optional (a sale handed over in person has no wilaya).
  if nullif(payload #>> '{delivery,wilaya_code}', '') is not null then
    v_wilaya := public._try_int(payload #>> '{delivery,wilaya_code}');
    if v_wilaya is null or not exists (select 1 from public.wilayas w where w.code = v_wilaya) then
      raise exception 'ML_INVALID_DELIVERY' using detail = 'wilaya_code';
    end if;
  end if;
  if nullif(payload #>> '{delivery,commune_id}', '') is not null then
    v_commune := public._try_int(payload #>> '{delivery,commune_id}');
    if v_commune is null or not exists (
      select 1 from public.communes c where c.id = v_commune and c.wilaya_code = v_wilaya
    ) then
      raise exception 'ML_INVALID_DELIVERY' using detail = 'commune_id';
    end if;
  end if;
  v_type := case coalesce(payload #>> '{delivery,type}', 'office')
              when 'home' then 'home'
              when 'office' then 'office'
            end::public.delivery_type;
  if v_type is null then
    raise exception 'ML_INVALID_DELIVERY' using detail = 'type';
  end if;
  v_address := nullif(btrim(coalesce(payload #>> '{delivery,address}', '')), '');
  if char_length(v_address) > 300 then
    raise exception 'ML_INVALID_DELIVERY' using detail = 'address';
  end if;
  if nullif(payload #>> '{delivery,company_id}', '') is not null then
    v_company := public._try_uuid(payload #>> '{delivery,company_id}');
    if v_company is null
       or not exists (select 1 from public.delivery_companies d where d.id = v_company) then
      raise exception 'ML_INVALID_DELIVERY' using detail = 'company_id';
    end if;
  end if;

  v_fee := public._admin_amount(payload #> '{delivery,fee}', 'delivery_fee');
  if v_fee is null then
    v_fee := 0;
    if v_wilaya is not null then
      select q.company_id, q.fee into v_rate
      from public._delivery_rate(v_wilaya, v_type, v_company) q;
      if found then
        v_fee := v_rate.fee;
        v_company := v_rate.company_id;
      end if;
    end if;
  end if;

  v_discount := coalesce(public._admin_amount(payload -> 'discount', 'discount'), 0);
  if v_discount > v_subtotal + v_fee then
    raise exception 'ML_DISCOUNT_TOO_HIGH';
  end if;

  v_is_wedding := v_is_wedding or coalesce(payload #> '{wedding,is_wedding}' = 'true'::jsonb, false);
  if v_is_wedding then
    if nullif(payload #>> '{wedding,event_date}', '') is not null then
      v_event_date := public._try_date(payload #>> '{wedding,event_date}');
      if v_event_date is null then
        raise exception 'ML_INVALID_EVENT_DATE';
      end if;
    end if;
    if nullif(payload #>> '{wedding,guest_count}', '') is not null then
      v_guest_count := public._try_int(payload #>> '{wedding,guest_count}');
      if v_guest_count is null or v_guest_count not between 1 and 100000 then
        raise exception 'ML_INVALID_PAYLOAD' using detail = 'guest_count';
      end if;
    end if;
    v_theme := nullif(btrim(coalesce(payload #>> '{wedding,theme_notes}', '')), '');
  end if;

  if nullif(payload ->> 'due_date', '') is not null then
    v_due := public._try_date(payload ->> 'due_date');
    if v_due is null then
      raise exception 'ML_INVALID_PAYLOAD' using detail = 'due_date';
    end if;
  elsif v_event_date is not null then
    v_due := greatest(v_today, v_event_date - v_settings.wedding_ready_days_before);
  else
    v_due := v_today + v_max_prep;
  end if;

  -- Deposit: what the admin typed, otherwise the same rule as the public form.
  v_deposit := public._admin_amount(payload -> 'deposit_required', 'deposit_required');
  if v_deposit is null then
    v_deposit := 0;
    if not v_is_quote
       and v_settings.deposit_percent > 0
       and (v_subtotal >= v_settings.deposit_min_subtotal
            or (v_is_wedding and v_settings.deposit_always_wedding)) then
      v_deposit := (v_subtotal * v_settings.deposit_percent + 99) / 100;
    end if;
  end if;
  -- Never more than the total (a discount or a typed deposit can exceed it).
  v_deposit := least(v_deposit, v_subtotal + v_fee - v_discount);

  v_notes := nullif(btrim(coalesce(payload ->> 'notes', '')), '');
  v_internal := nullif(btrim(coalesce(payload ->> 'internal_notes', '')), '');
  if char_length(v_notes) > 1000 or char_length(v_internal) > 2000 or char_length(v_theme) > 1000 then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'notes';
  end if;

  perform set_config('mery.audit_skip_order', v_order_id::text, true);

  insert into public.orders (
    id, customer_name, customer_phone, customer_instagram,
    wilaya_code, commune_id, address, delivery_type, delivery_company_id,
    status, is_quote, is_wedding, event_date, guest_count, theme_notes, due_date,
    delivery_fee, discount, deposit_required, notes, internal_notes, source, idempotency_key
  ) values (
    v_order_id, v_name, v_phone, v_instagram,
    v_wilaya, v_commune, v_address, v_type, v_company,
    v_status, v_is_quote, v_is_wedding, v_event_date, v_guest_count, v_theme, v_due,
    v_fee, v_discount, v_deposit, v_notes, v_internal, 'admin', v_key
  );

  insert into public.order_items (
    order_id, product_id, category_id, name_snapshot, options_snapshot,
    qty, unit_price_snapshot, is_custom_quote, sort_order
  )
  select v_order_id,
         (l ->> 'product_id')::uuid,
         (l ->> 'category_id')::uuid,
         l ->> 'name',
         l -> 'options',
         (l ->> 'qty')::integer,
         (l ->> 'unit_price')::bigint,
         (l ->> 'is_custom_quote')::boolean,
         (l ->> 'sort_order')::integer
  from jsonb_array_elements(v_lines) as l;

  perform set_config('mery.audit_skip_order', '', true);

  select * into v_order from public.orders o where o.id = v_order_id;

  insert into public.order_events (order_id, type, new, actor)
  values (
    v_order_id,
    'created',
    jsonb_build_object(
      'ref', v_order.ref,
      'source', 'admin',
      'status', v_order.status,
      'is_quote', v_order.is_quote,
      'is_wedding', v_order.is_wedding,
      'subtotal', v_order.subtotal,
      'delivery_fee', v_order.delivery_fee,
      'discount', v_order.discount,
      'total', v_order.total,
      'deposit_required', v_order.deposit_required,
      'due_date', v_order.due_date,
      'items', v_lines
    ),
    auth.uid()
  );

  return jsonb_build_object('order_id', v_order.id, 'ref', v_order.ref, 'duplicate', false);
end;
$$;

-- Runs after admin_save_order_item / admin_delete_order_item changed a line, when the order
-- total is already recomputed by the order_items trigger. A quote stays a quote while a
-- custom-quote line has no price. A wedding line marks the order. A required deposit above
-- the new total comes down to it (logged as money_changed by the orders trigger).
create or replace function public._admin_refresh_order_flags(p_order_id uuid, p_add_wedding boolean)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.orders o
     set is_quote = f.is_quote,
         is_wedding = o.is_wedding or p_add_wedding,
         deposit_required = least(o.deposit_required, o.total)
    from (
      select exists (
        select 1 from public.order_items i
        where i.order_id = p_order_id and i.is_custom_quote and i.unit_price_snapshot = 0
      ) as is_quote
    ) f
   where o.id = p_order_id
     and (o.is_quote is distinct from f.is_quote or (p_add_wedding and not o.is_wedding)
          or o.deposit_required > o.total)
$$;

-- ---------------------------------------------------------------------------------------------
-- M5. Category in the line audit snapshot
-- ---------------------------------------------------------------------------------------------
create or replace function public._item_audit(p public.order_items)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'product_id', p.product_id,
    'category_id', p.category_id,
    'name', p.name_snapshot,
    'options', p.options_snapshot,
    'qty', p.qty,
    'unit_price', p.unit_price_snapshot,
    'line_total', p.line_total
  )
$$;

-- ---------------------------------------------------------------------------------------------
-- S6. Orders are never deleted from the app
-- ---------------------------------------------------------------------------------------------
revoke delete on public.orders from authenticated;

-- ---------------------------------------------------------------------------------------------
-- P3. Default settings row
-- ---------------------------------------------------------------------------------------------
-- Only the id: the table defaults are safe. The seed fills its TODO_CLIENT placeholders while
-- the row is still untouched.
insert into public.settings (id) values (true) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------------------------
-- P7. Direction marks in phone numbers
-- ---------------------------------------------------------------------------------------------
-- Same rules as normalizePhoneDZ() in src/lib/format.ts: Arabic-Indic digits to Western,
-- strip spaces, dots, dashes, brackets and direction marks (U+200E, U+200F, U+202A-202E,
-- U+2066-2069), +213 / 00213 / 213 -> 0.
create or replace function public.normalize_phone_dz(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  with c as (
    select regexp_replace(
      translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
      '[[:space:].()‎‏‪-‮⁦-⁩-]', '', 'g'
    ) as v
  )
  select case
    when v like '+213%' then '0' || substr(v, 5)
    when v like '00213%' then '0' || substr(v, 6)
    when v ~ '^213[567][0-9]{8}$' then '0' || substr(v, 4)
    else v
  end
  from c
$$;

-- ---------------------------------------------------------------------------------------------
-- Privileges: unchanged by create or replace; restated as in the migrations that created them.
-- ---------------------------------------------------------------------------------------------
revoke execute on function
  public.admin_create_order(jsonb),
  public._admin_refresh_order_flags(uuid, boolean),
  public._item_audit(public.order_items),
  public.normalize_phone_dz(text)
from public, anon, authenticated;
grant execute on function public.admin_create_order(jsonb) to authenticated, service_role;
grant execute on function public.normalize_phone_dz(text) to authenticated, service_role;
