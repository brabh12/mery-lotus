-- Admin order management (task 05).
--
-- Simple edits (customer, delivery, dates, notes, status, payments) are plain table writes under
-- RLS. The functions here cover what needs one transaction or database-side pricing:
--   admin_list_orders        filtered, paged list with per-status counts
--   admin_create_order       manual order: one 'created' audit event, safe to submit twice
--   admin_save_order_item    add or edit one line; option snapshot and default price from the catalog
--   admin_delete_order_item  remove one line (an order keeps at least one)
--   admin_close_order        cancel / return, with the optional refund of what was paid
--
-- Errors follow the ML_<CODE> contract (src/lib/orders/errors.ts).
-- admin_list_orders is security invoker (RLS applies). The write functions are security definer
-- (they write to order_events) and refuse every caller that is not an admin.

-- ---------------------------------------------------------------------------------------------
-- Helpers (owner only)
-- ---------------------------------------------------------------------------------------------

create function public._assert_is_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'ML_FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;

-- A whole, non-negative amount from a JSON value. null when absent; raises on anything else.
create function public._admin_amount(p jsonb, p_field text)
returns bigint
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p is null or jsonb_typeof(p) = 'null' then
    return null;
  end if;
  -- Two steps: SQL does not guarantee short-circuit evaluation before the cast.
  if jsonb_typeof(p) <> 'number' or (p #>> '{}') !~ '^[0-9]{1,10}$' then
    raise exception 'ML_INVALID_PRICE' using detail = p_field;
  end if;
  return (p #>> '{}')::bigint;
end;
$$;

-- One order line from admin input. Product lines take their name, category, option snapshot and
-- (when unit_price is absent) price from the catalog. Free lines need a name and a price.
-- Inactive products and options are allowed: the admin may sell what the public form hides.
create function public._admin_line(p_item jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_qty integer;
  v_unit bigint;
  v_product record;
  v_option_ids uuid[] := '{}';
  v_opt record;
  v_name text;
  v_category uuid;
begin
  if p_item is null or jsonb_typeof(p_item) <> 'object' then
    raise exception 'ML_INVALID_ITEMS';
  end if;

  if jsonb_typeof(p_item -> 'qty') is distinct from 'number'
     or (p_item ->> 'qty') !~ '^[0-9]{1,4}$' then
    raise exception 'ML_INVALID_QTY';
  end if;
  v_qty := (p_item ->> 'qty')::integer;
  if v_qty not between 1 and 1000 then
    raise exception 'ML_INVALID_QTY';
  end if;

  v_unit := public._admin_amount(p_item -> 'unit_price', 'unit_price');

  if jsonb_typeof(p_item -> 'option_ids') = 'array' then
    if jsonb_array_length(p_item -> 'option_ids') > 20 then
      raise exception 'ML_INVALID_OPTIONS';
    end if;
    select coalesce(array_agg(public._try_uuid(e.value)), '{}')
      into v_option_ids
    from jsonb_array_elements_text(p_item -> 'option_ids') as e;
  end if;

  if nullif(p_item ->> 'product_id', '') is not null then
    select p.id, p.category_id, p.name, p.base_price, p.prep_days, p.is_custom_quote, p.is_wedding
      into v_product
    from public.products p
    where p.id = public._try_uuid(p_item ->> 'product_id');
    if not found then
      raise exception 'ML_PRODUCT_UNAVAILABLE';
    end if;

    select count(*) as n,
           count(distinct o.group_name) as groups,
           coalesce(sum(o.price_delta), 0) as delta,
           coalesce(
             jsonb_agg(
               jsonb_build_object(
                 'id', o.id,
                 'group', o.group_name,
                 'name', o.name,
                 'price_delta', case when v_product.is_custom_quote then 0 else o.price_delta end
               )
               order by o.sort_order, o.name
             ),
             '[]'::jsonb
           ) as snapshot
      into v_opt
    from public.product_options o
    where o.id = any (v_option_ids)
      and o.product_id = v_product.id;

    if array_position(v_option_ids, null) is not null
       or v_opt.n <> cardinality(v_option_ids)
       or v_opt.groups <> v_opt.n then
      raise exception 'ML_INVALID_OPTIONS';
    end if;

    return jsonb_build_object(
      'product_id', v_product.id,
      'category_id', v_product.category_id,
      'name', v_product.name,
      'options', v_opt.snapshot,
      'qty', v_qty,
      'unit_price', coalesce(
        v_unit,
        case when v_product.is_custom_quote then 0 else v_product.base_price + v_opt.delta end
      ),
      'is_custom_quote', v_product.is_custom_quote,
      'prep_days', v_product.prep_days,
      'is_wedding', v_product.is_wedding
    );
  end if;

  -- Free line (not in the catalog).
  v_name := btrim(coalesce(p_item ->> 'name', ''));
  if char_length(v_name) not between 1 and 200 or cardinality(v_option_ids) > 0 then
    raise exception 'ML_INVALID_ITEMS';
  end if;
  if v_unit is null then
    raise exception 'ML_INVALID_PRICE' using detail = 'unit_price';
  end if;
  if nullif(p_item ->> 'category_id', '') is not null then
    select c.id into v_category
    from public.categories c
    where c.id = public._try_uuid(p_item ->> 'category_id');
    if not found then
      raise exception 'ML_INVALID_ITEMS' using detail = 'category_id';
    end if;
  end if;

  return jsonb_build_object(
    'product_id', null,
    'category_id', v_category,
    'name', v_name,
    'options', '[]'::jsonb,
    'qty', v_qty,
    'unit_price', v_unit,
    'is_custom_quote', false,
    'prep_days', null,
    'is_wedding', false
  );
end;
$$;

-- A quote stays a quote while a custom-quote line has no price. A wedding line marks the order.
create function public._admin_refresh_order_flags(p_order_id uuid, p_add_wedding boolean)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.orders o
     set is_quote = f.is_quote,
         is_wedding = o.is_wedding or p_add_wedding
    from (
      select exists (
        select 1 from public.order_items i
        where i.order_id = p_order_id and i.is_custom_quote and i.unit_price_snapshot = 0
      ) as is_quote
    ) f
   where o.id = p_order_id
     and (o.is_quote is distinct from f.is_quote or (p_add_wedding and not o.is_wedding))
$$;

-- ---------------------------------------------------------------------------------------------
-- List
-- ---------------------------------------------------------------------------------------------

-- Counts per status use every filter except the status itself, so the tabs show where the
-- matching orders are. Overdue: due date passed and the order is not ready yet.
-- p_date_field: 'created' (order date, shop zone) or 'due' (ready date).
create function public.admin_list_orders(
  p_status public.order_status default null,
  p_search text default null,
  p_from date default null,
  p_to date default null,
  p_date_field text default 'created',
  p_category_id uuid default null,
  p_wedding boolean default false,
  p_overdue boolean default false,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_today date := public.shop_today();
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  -- Same folding on both sides: diacritics, hamza forms, ta marbuta, alef maqsura, digits.
  v_from_chars constant text := 'أإآٱةى٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';
  v_to_chars constant text := 'ااااهي01234567890123456789';
  v_marks constant text := '[ًٌٍَُِّْـ]';
  v_key text;
  v_phone text;
  v_by_due boolean;
  v_result jsonb;
begin
  perform public._require_admin();

  v_key := nullif(
    translate(
      regexp_replace(lower(btrim(left(coalesce(p_search, ''), 80))), v_marks, '', 'g'),
      v_from_chars, v_to_chars
    ),
    ''
  );
  v_phone := public.normalize_phone_dz(left(coalesce(p_search, ''), 80));
  if v_phone !~ '^[0-9]{3,}$' then
    v_phone := null;
  end if;

  v_by_due := coalesce(p_overdue, false)
    or coalesce(p_status in ('confirmed', 'in_production', 'ready'), false);

  with filtered as (
    select o.*
    from public.orders o
    where (
        v_key is null
        or strpos(lower(o.ref), v_key) > 0
        or strpos(
             translate(
               regexp_replace(lower(o.customer_name), v_marks, '', 'g'),
               v_from_chars, v_to_chars
             ),
             v_key
           ) > 0
        or (v_phone is not null and strpos(o.customer_phone, v_phone) > 0)
      )
      and (p_from is null or case
             when p_date_field = 'due' then o.due_date >= p_from
             else o.created_at >= (p_from::timestamp at time zone 'Africa/Algiers')
           end)
      and (p_to is null or case
             when p_date_field = 'due' then o.due_date <= p_to
             else o.created_at < ((p_to + 1)::timestamp at time zone 'Africa/Algiers')
           end)
      and (p_category_id is null or exists (
             select 1 from public.order_items i
             where i.order_id = o.id and i.category_id = p_category_id
           ))
      and (not coalesce(p_wedding, false) or o.is_wedding)
      and (not coalesce(p_overdue, false) or (
             o.due_date < v_today
             and o.status in ('new', 'awaiting_deposit', 'confirmed', 'in_production')
           ))
  ),
  matching as (
    select f.*,
           row_number() over (
             order by case when v_by_due then f.due_date end asc nulls last,
                      f.created_at desc,
                      f.ref desc
           ) as position
    from filtered f
    where p_status is null or f.status = p_status
  ),
  page as (
    select m.* from matching m
    where m.position > v_offset and m.position <= v_offset + v_limit
  )
  select jsonb_build_object(
    'today', v_today,
    'total', (select count(*) from matching),
    'counts', coalesce((
      select jsonb_object_agg(s.status, s.n)
      from (select f.status, count(*) as n from filtered f group by f.status) s
    ), '{}'::jsonb),
    'rows', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'ref', p.ref,
          'customer_name', p.customer_name,
          'customer_phone', p.customer_phone,
          'status', p.status,
          'source', p.source,
          'is_quote', p.is_quote,
          'is_wedding', p.is_wedding,
          'due_date', p.due_date,
          'created_at', p.created_at,
          'total', p.total,
          'balance', b.balance,
          'overpaid', b.overpaid,
          'wilaya_name', w.name_ar,
          'is_blacklisted', coalesce(c.is_blacklisted, false),
          'items', coalesce((
            select jsonb_agg(
                     jsonb_build_object('name', i.name_snapshot, 'qty', i.qty)
                     order by i.sort_order, i.created_at
                   )
            from public.order_items i
            where i.order_id = p.id
          ), '[]'::jsonb)
        )
        order by p.position
      )
      from page p
      join public.order_balances b on b.order_id = p.id
      left join public.wilayas w on w.code = p.wilaya_code
      left join public.customers c on c.id = p.customer_id
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Manual order
-- ---------------------------------------------------------------------------------------------

-- payload (jsonb):
-- {
--   "idempotency_key": "uuid, one per form",
--   "status": "new" (default) | ... | "delivered",
--   "customer": { "name": "...", "phone": "0550123456", "instagram": null },
--   "delivery": { "wilaya_code": 16|null, "commune_id": null, "type": "home"|"office",
--                 "address": null, "company_id": null, "fee": null },   fee null = from rates
--   "items": [ { "product_id": "uuid"|null, "name": "free line", "category_id": null,
--                "option_ids": [], "qty": 1, "unit_price": null } ],   price null = catalog
--   "discount": 0, "deposit_required": null,        deposit null = settings rule
--   "due_date": null,                               null = prep days / event date
--   "wedding": { "is_wedding": false, "event_date": null, "guest_count": null, "theme_notes": null },
--   "notes": null, "internal_notes": null
-- }
-- Returns { order_id, ref, duplicate }.
create function public.admin_create_order(payload jsonb)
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

-- ---------------------------------------------------------------------------------------------
-- Lines of an existing order
-- ---------------------------------------------------------------------------------------------

-- Locks the order and applies the "edits after delivered need a confirmation" rule.
create function public._admin_lock_order(p_order_id uuid, p_confirm_delivered boolean)
returns public.orders
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders o where o.id = p_order_id for update;
  if not found then
    raise exception 'ML_ORDER_NOT_FOUND';
  end if;
  if v_order.status = 'delivered' and not coalesce(p_confirm_delivered, false) then
    raise exception 'ML_CONFIRM_REQUIRED';
  end if;
  return v_order;
end;
$$;

-- p_item: { "id": "uuid chosen by the caller", "qty", "unit_price", "option_ids", and for a new
-- line "product_id" or "name" + "category_id" }. An id that does not exist yet adds the line, so
-- a repeated submit does not add it twice. On an existing line, option_ids null (or absent)
-- keeps the stored option snapshot, even if those options have since left the catalog.
create function public.admin_save_order_item(
  p_order_id uuid,
  p_item jsonb,
  p_confirm_delivered boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_existing public.order_items;
  v_line jsonb;
  v_input jsonb;
  v_keep_options boolean;
  v_wedding boolean := false;
begin
  perform public._assert_is_admin();
  perform public._admin_lock_order(p_order_id, p_confirm_delivered);

  v_id := public._try_uuid(p_item ->> 'id');
  if v_id is null then
    raise exception 'ML_INVALID_ITEMS' using detail = 'id';
  end if;

  select * into v_existing from public.order_items i where i.id = v_id;

  if found then
    if v_existing.order_id <> p_order_id then
      raise exception 'ML_INVALID_ITEMS' using detail = 'id';
    end if;
    if public._admin_amount(p_item -> 'unit_price', 'unit_price') is null then
      raise exception 'ML_INVALID_PRICE' using detail = 'unit_price';
    end if;

    v_keep_options := coalesce(jsonb_typeof(p_item -> 'option_ids'), 'null') = 'null';

    if v_existing.product_id is not null and not v_keep_options then
      v_input := p_item || jsonb_build_object('product_id', v_existing.product_id);
    else
      -- Free line, deleted product or unchanged options: only name, qty and price can move.
      if not v_keep_options and jsonb_array_length(p_item -> 'option_ids') > 0 then
        raise exception 'ML_INVALID_OPTIONS';
      end if;
      v_input := jsonb_build_object(
        'name', coalesce(nullif(btrim(p_item ->> 'name'), ''), v_existing.name_snapshot),
        'category_id', case when p_item ? 'category_id' then p_item ->> 'category_id'
                            else v_existing.category_id::text end,
        'qty', p_item -> 'qty',
        'unit_price', p_item -> 'unit_price'
      );
    end if;
    v_line := public._admin_line(v_input);

    update public.order_items i
       set qty = (v_line ->> 'qty')::integer,
           unit_price_snapshot = (v_line ->> 'unit_price')::bigint,
           name_snapshot = case when i.product_id is null then v_line ->> 'name' else i.name_snapshot end,
           category_id = case when i.product_id is null then (v_line ->> 'category_id')::uuid
                              else i.category_id end,
           options_snapshot = case when i.product_id is null or v_keep_options
                                   then i.options_snapshot else v_line -> 'options' end
     where i.id = v_id;
  else
    if (select count(*) from public.order_items i where i.order_id = p_order_id) >= 30 then
      raise exception 'ML_INVALID_ITEMS' using detail = 'too_many';
    end if;
    v_line := public._admin_line(p_item);
    v_wedding := (v_line ->> 'is_wedding')::boolean;

    insert into public.order_items (
      id, order_id, product_id, category_id, name_snapshot, options_snapshot,
      qty, unit_price_snapshot, is_custom_quote, sort_order
    ) values (
      v_id,
      p_order_id,
      (v_line ->> 'product_id')::uuid,
      (v_line ->> 'category_id')::uuid,
      v_line ->> 'name',
      v_line -> 'options',
      (v_line ->> 'qty')::integer,
      (v_line ->> 'unit_price')::bigint,
      (v_line ->> 'is_custom_quote')::boolean,
      coalesce((select max(i.sort_order) from public.order_items i where i.order_id = p_order_id), 0) + 1
    );
  end if;

  perform public._admin_refresh_order_flags(p_order_id, v_wedding);
  return jsonb_build_object('item_id', v_id);
end;
$$;

create function public.admin_delete_order_item(
  p_order_id uuid,
  p_item_id uuid,
  p_confirm_delivered boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public._assert_is_admin();
  perform public._admin_lock_order(p_order_id, p_confirm_delivered);

  if not exists (
    select 1 from public.order_items i where i.id = p_item_id and i.order_id = p_order_id
  ) then
    return jsonb_build_object('removed', false); -- already gone (repeated submit)
  end if;
  if (select count(*) from public.order_items i where i.order_id = p_order_id) <= 1 then
    raise exception 'ML_LAST_ITEM';
  end if;

  delete from public.order_items i where i.id = p_item_id and i.order_id = p_order_id;
  perform public._admin_refresh_order_flags(p_order_id, false);
  return jsonb_build_object('removed', true);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Cancel / return
-- ---------------------------------------------------------------------------------------------

-- p_refund null: whatever was paid is kept. Otherwise
--   { "id": "uuid", "amount": 1..paid, "method": "cash"|"ccp"|"baridimob"|"other",
--     "received_at": timestamptz or null, "note": text or null }
-- p_expected_status guards against a screen that is out of date (and a double tap).
create function public.admin_close_order(
  p_order_id uuid,
  p_status public.order_status,
  p_expected_status public.order_status,
  p_refund jsonb default null,
  p_confirm_delivered boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_paid bigint;
  v_refund bigint := 0;
  v_refund_id uuid;
  v_method public.payment_method;
  v_at timestamptz;
  v_note text;
begin
  perform public._assert_is_admin();

  if p_status is null or p_status not in ('cancelled', 'returned') then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'status';
  end if;

  v_order := public._admin_lock_order(p_order_id, p_confirm_delivered);
  if v_order.status is distinct from p_expected_status or v_order.status = p_status then
    raise exception 'ML_STATUS_CONFLICT';
  end if;

  select b.paid_net into v_paid from public.order_balances b where b.order_id = p_order_id;

  if p_refund is not null and jsonb_typeof(p_refund) <> 'null' then
    v_refund := coalesce(public._admin_amount(p_refund -> 'amount', 'amount'), 0);
    if v_refund < 1 or v_refund > v_paid then
      raise exception 'ML_REFUND_TOO_HIGH';
    end if;
    v_refund_id := public._try_uuid(p_refund ->> 'id');
    v_method := case p_refund ->> 'method'
                  when 'cash' then 'cash'
                  when 'ccp' then 'ccp'
                  when 'baridimob' then 'baridimob'
                  when 'other' then 'other'
                end::public.payment_method;
    if v_refund_id is null or v_method is null then
      raise exception 'ML_INVALID_PAYLOAD' using detail = 'refund';
    end if;
    v_at := coalesce((p_refund ->> 'received_at')::timestamptz, now());
    if v_at > now() + interval '1 day' then
      raise exception 'ML_INVALID_PAYLOAD' using detail = 'received_at';
    end if;
    v_note := nullif(btrim(coalesce(p_refund ->> 'note', '')), '');
    if char_length(v_note) > 500 then
      raise exception 'ML_INVALID_PAYLOAD' using detail = 'note';
    end if;
  end if;

  update public.orders o set status = p_status where o.id = p_order_id;

  if v_refund > 0 then
    insert into public.payments (id, order_id, kind, method, amount, received_at, note)
    values (v_refund_id, p_order_id, 'refund', v_method, v_refund, v_at, v_note);
  end if;

  if v_paid > 0 then
    insert into public.order_events (order_id, type, new, actor)
    values (
      p_order_id,
      'deposit_decision',
      jsonb_build_object('paid', v_paid, 'refunded', v_refund, 'kept', v_paid - v_refund),
      auth.uid()
    );
  end if;

  return jsonb_build_object('status', p_status, 'refunded', v_refund);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Privileges (deny by default, then allow-list: see the privileges migration)
-- ---------------------------------------------------------------------------------------------
revoke execute on function
  public._assert_is_admin(),
  public._admin_amount(jsonb, text),
  public._admin_line(jsonb),
  public._admin_refresh_order_flags(uuid, boolean),
  public._admin_lock_order(uuid, boolean),
  public.admin_list_orders(public.order_status, text, date, date, text, uuid, boolean, boolean, integer, integer),
  public.admin_create_order(jsonb),
  public.admin_save_order_item(uuid, jsonb, boolean),
  public.admin_delete_order_item(uuid, uuid, boolean),
  public.admin_close_order(uuid, public.order_status, public.order_status, jsonb, boolean)
from public, anon, authenticated;

grant execute on function
  public.admin_list_orders(public.order_status, text, date, date, text, uuid, boolean, boolean, integer, integer),
  public.admin_create_order(jsonb),
  public.admin_save_order_item(uuid, jsonb, boolean),
  public.admin_delete_order_item(uuid, uuid, boolean),
  public.admin_close_order(uuid, public.order_status, public.order_status, jsonb, boolean)
to authenticated, service_role;
