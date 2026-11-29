-- Public read RPCs and the order intake RPC.
--
-- Error contract: business errors are raised as `raise exception 'ML_<CODE>'` (SQLSTATE P0001).
-- The server action maps the message to polite Arabic copy. Codes are listed in
-- src/lib/rpc-types.ts (DbErrorCode). `detail` carries debugging context for server logs only.

-- ---------------------------------------------------------------------------------------------
-- Parsing helpers (never raise on bad input; return null instead)
-- ---------------------------------------------------------------------------------------------
create function public._try_uuid(p text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p::uuid
  end
$$;

create function public._try_int(p text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when btrim(p) ~ '^[0-9]{1,9}$' then btrim(p)::integer end
$$;

create function public._try_date(p text)
returns date
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p is null or p !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return null;
  end if;
  return p::date;
exception when others then
  return null; -- e.g. 2026-02-31
end;
$$;

-- Same rules as normalizePhoneDZ() in src/lib/format.ts: Arabic-Indic digits to Western,
-- strip spaces, dots, dashes, brackets and direction marks, +213 / 00213 / 213 -> 0.
create function public.normalize_phone_dz(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  with c as (
    select regexp_replace(
      translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
      '[[:space:].()‎‏-]', '', 'g'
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
-- Delivery
-- ---------------------------------------------------------------------------------------------

-- Rate for a wilaya and delivery type. With p_company_id null, picks the default company if it
-- serves that wilaya/type, otherwise the first active company (sort_order, name) that does.
-- Returns no row when delivery is not offered.
create function public._delivery_rate(
  p_wilaya_code integer,
  p_delivery_type public.delivery_type,
  p_company_id uuid default null
)
returns table (company_id uuid, company_name text, fee bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select dc.id,
         dc.name,
         case p_delivery_type when 'home' then r.home_fee else r.office_fee end
  from public.delivery_rates r
  join public.delivery_companies dc on dc.id = r.company_id and dc.is_active
  join public.wilayas w on w.code = r.wilaya_code and w.is_active
  where r.wilaya_code = p_wilaya_code
    and case p_delivery_type when 'home' then r.home_enabled else r.office_enabled end
    and (p_company_id is null or dc.id = p_company_id)
  order by dc.is_default desc, dc.sort_order, dc.name
  limit 1
$$;

-- Public: delivery fee preview for the form (display only; create_order recomputes it).
create function public.get_delivery_quote(
  p_wilaya_code integer,
  p_delivery_type public.delivery_type,
  p_company_id uuid default null
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select jsonb_build_object(
        'available', true,
        'company_id', q.company_id,
        'company_name', q.company_name,
        'fee', q.fee
      )
      from public._delivery_rate(p_wilaya_code, p_delivery_type, p_company_id) q
    ),
    jsonb_build_object('available', false, 'company_id', null, 'company_name', null, 'fee', null)
  )
$$;

-- ---------------------------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------------------------

-- Public: everything the order form needs, nothing else (no internal notes, no inactive rows,
-- no admin data). Custom-quote products have base_price null and option deltas 0.
create function public.get_public_catalog()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'today', public.shop_today(),
    'settings', (
      select jsonb_build_object(
        'shop_name', s.shop_name,
        'logo_path', s.logo_path,
        'whatsapp_number', s.whatsapp_number,
        'orders_open', s.orders_open,
        'closed_message', s.closed_message,
        'deposit_percent', s.deposit_percent,
        'deposit_min_subtotal', s.deposit_min_subtotal,
        'deposit_always_wedding', s.deposit_always_wedding,
        'payment_info', s.payment_info,
        'wedding_ready_days_before', s.wedding_ready_days_before
      )
      from public.settings s
      where s.id
    ),
    'categories', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', c.id, 'name', c.name, 'description', c.description)
        order by c.sort_order, c.name
      )
      from public.categories c
      where c.is_active
        and exists (select 1 from public.products p where p.category_id = c.id and p.is_active)
    ), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'category_id', p.category_id,
          'name', p.name,
          'description', p.description,
          'base_price', case when p.is_custom_quote then null else p.base_price end,
          'prep_days', p.prep_days,
          'is_custom_quote', p.is_custom_quote,
          'is_wedding', p.is_wedding,
          'options', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'id', o.id,
                'group_name', o.group_name,
                'name', o.name,
                'price_delta', case when p.is_custom_quote then 0 else o.price_delta end
              )
              order by o.sort_order, o.name
            )
            from public.product_options o
            where o.product_id = p.id and o.is_active
          ), '[]'::jsonb),
          'images', coalesce((
            select jsonb_agg(
              jsonb_build_object('path', i.storage_path, 'alt', i.alt)
              order by i.sort_order, i.created_at
            )
            from public.product_images i
            where i.product_id = p.id
          ), '[]'::jsonb)
        )
        order by c.sort_order, p.sort_order, p.name
      )
      from public.products p
      join public.categories c on c.id = p.category_id
      where p.is_active and c.is_active
    ), '[]'::jsonb),
    -- Wilayas with the default delivery offer (fees for display only).
    'wilayas', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'code', w.code,
          'name', w.name_ar,
          'home_fee', (select q.fee from public._delivery_rate(w.code, 'home') q),
          'office_fee', (select q.fee from public._delivery_rate(w.code, 'office') q)
        )
        order by w.code
      )
      from public.wilayas w
      where w.is_active
    ), '[]'::jsonb)
  )
$$;

-- Public: communes of one wilaya, for the searchable combobox.
create function public.get_communes(p_wilaya_code integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name_ar) order by c.name_ar),
    '[]'::jsonb
  )
  from public.communes c
  join public.wilayas w on w.code = c.wilaya_code and w.is_active
  where c.wilaya_code = p_wilaya_code and c.is_active
$$;

-- ---------------------------------------------------------------------------------------------
-- Rate limiting (service role only)
-- ---------------------------------------------------------------------------------------------

-- Fixed window: returns true while the key has been hit at most p_max times in the current
-- window, false once it is over. Each call counts as a hit. Namespace keys per limit, e.g.
-- 'order:ip:<sha256(ip)>' and 'order:phone:<phone>' (hash IPs: they are personal data).
create function public.check_rate_limit(p_key text, p_max integer, p_window interval)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_hits integer;
begin
  if p_key is null or char_length(p_key) not between 1 and 200
     or p_max is null or p_max not between 1 and 100000
     or p_window is null or p_window < interval '1 second' or p_window > interval '30 days' then
    raise exception 'ML_INVALID_RATE_LIMIT';
  end if;

  insert into public.rate_limits as r (key, window_start, expires_at, hits)
  values (p_key, now(), now() + p_window, 1)
  on conflict (key) do update set
    window_start = case when r.expires_at <= now() then now() else r.window_start end,
    expires_at   = case when r.expires_at <= now() then now() + p_window else r.expires_at end,
    hits         = case when r.expires_at <= now() then 1 else r.hits + 1 end
  returning r.hits into v_hits;

  -- Opportunistic cleanup of expired windows (about 1 call in 50).
  if random() < 0.02 then
    delete from public.rate_limits where expires_at < now();
  end if;

  return v_hits <= p_max;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Order intake (service role only: the /order server action calls it after Zod, honeypot,
-- Turnstile and rate limits)
-- ---------------------------------------------------------------------------------------------

create function public._order_result(p public.orders, p_duplicate boolean)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'order_id', p.id,
    'ref', p.ref,
    'status', p.status,
    'is_quote', p.is_quote,
    'subtotal', p.subtotal,
    'delivery_fee', p.delivery_fee,
    'total', p.total,
    'deposit_required', p.deposit_required,
    'due_date', p.due_date,
    'duplicate', p_duplicate
  )
$$;

-- payload (jsonb). Only these keys are read; anything else (prices, totals, fees, status...)
-- is ignored, so a tampered browser cannot change what is charged.
-- {
--   "idempotency_key": "uuid generated once per form draft",
--   "customer": { "name": "...", "phone": "0550123456", "instagram": "optional" },
--   "delivery": { "wilaya_code": 16, "commune_id": 123, "type": "home" | "office",
--                 "address": "required for home", "company_id": "optional uuid" },
--   "notes": "optional",
--   "wedding": { "event_date": "YYYY-MM-DD", "guest_count": 120, "theme_notes": "optional" },
--   "items": [ { "product_id": "uuid", "qty": 2, "option_ids": ["uuid", ...] } ]
-- }
-- Returns { order_id, ref, status, is_quote, subtotal, delivery_fee, total, deposit_required,
--           due_date, duplicate }. duplicate = true when the idempotency key was already used
-- (the existing order is returned, nothing is created).
create function public.create_order(payload jsonb)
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

  v_name text;
  v_phone text;
  v_instagram text;
  v_blacklisted boolean;
  v_customer_id uuid;

  v_wilaya integer;
  v_commune bigint;
  v_type public.delivery_type;
  v_address text;
  v_company uuid;
  v_fee bigint;
  v_notes text;

  v_items jsonb;
  v_item jsonb;
  v_idx integer := 0;
  v_product record;
  v_option_ids uuid[];
  v_opt record;
  v_qty integer;
  v_unit bigint;
  v_lines jsonb := '[]'::jsonb;
  v_max_prep integer := 0;
  v_subtotal bigint := 0;
  v_is_quote boolean := false;
  v_is_wedding boolean := false;

  v_event_date date;
  v_guest_count integer;
  v_theme text;

  v_deposit bigint := 0;
  v_total bigint;
  v_due date;
  v_status public.order_status;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'ML_INVALID_PAYLOAD';
  end if;

  -- 1. Idempotency: one order per key, even for concurrent double submits. The advisory lock
  --    serialises calls with the same key; the second one then sees the committed order.
  v_key := nullif(btrim(payload ->> 'idempotency_key'), '');
  if v_key is null or char_length(v_key) not between 8 and 100 then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'idempotency_key';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('create_order:' || v_key, 0));

  select * into v_existing from public.orders o where o.idempotency_key = v_key;
  if found then
    return public._order_result(v_existing, true);
  end if;

  -- 2. Shop open?
  select * into v_settings from public.settings s where s.id;
  if not found or not v_settings.orders_open then
    raise exception 'ML_SHOP_CLOSED';
  end if;

  -- 3. Customer
  if jsonb_typeof(payload -> 'customer') is distinct from 'object' then
    raise exception 'ML_INVALID_CUSTOMER';
  end if;
  v_name := regexp_replace(btrim(coalesce(payload #>> '{customer,name}', '')), '\s+', ' ', 'g');
  if char_length(v_name) not between 2 and 100 then
    raise exception 'ML_INVALID_CUSTOMER' using detail = 'name';
  end if;

  v_phone := public.normalize_phone_dz(payload #>> '{customer,phone}');
  if v_phone !~ '^0[567][0-9]{8}$' then
    raise exception 'ML_INVALID_PHONE';
  end if;

  v_instagram := nullif(ltrim(btrim(coalesce(payload #>> '{customer,instagram}', '')), '@'), '');
  if char_length(v_instagram) > 60 then
    raise exception 'ML_INVALID_CUSTOMER' using detail = 'instagram';
  end if;

  select c.is_blacklisted into v_blacklisted from public.customers c where c.phone = v_phone;
  if coalesce(v_blacklisted, false) then
    raise exception 'ML_BLACKLISTED';
  end if;

  -- 4. Delivery
  if jsonb_typeof(payload -> 'delivery') is distinct from 'object' then
    raise exception 'ML_INVALID_DELIVERY';
  end if;

  v_wilaya := public._try_int(payload #>> '{delivery,wilaya_code}');
  if v_wilaya is null
     or not exists (select 1 from public.wilayas w where w.code = v_wilaya and w.is_active) then
    raise exception 'ML_INVALID_DELIVERY' using detail = 'wilaya_code';
  end if;

  v_type := case payload #>> '{delivery,type}'
              when 'home' then 'home'::public.delivery_type
              when 'office' then 'office'::public.delivery_type
            end;
  if v_type is null then
    raise exception 'ML_INVALID_DELIVERY' using detail = 'type';
  end if;

  v_address := nullif(regexp_replace(btrim(coalesce(payload #>> '{delivery,address}', '')), '\s+', ' ', 'g'), '');
  if v_type = 'home' and (v_address is null or char_length(v_address) < 5) then
    raise exception 'ML_INVALID_DELIVERY' using detail = 'address';
  end if;
  if char_length(v_address) > 300 then
    raise exception 'ML_INVALID_DELIVERY' using detail = 'address';
  end if;

  -- Commune: required when the wilaya has communes loaded, and must belong to it.
  if nullif(payload #>> '{delivery,commune_id}', '') is not null then
    v_commune := public._try_int(payload #>> '{delivery,commune_id}');
    if v_commune is null or not exists (
      select 1 from public.communes c
      where c.id = v_commune and c.wilaya_code = v_wilaya and c.is_active
    ) then
      raise exception 'ML_INVALID_DELIVERY' using detail = 'commune_id';
    end if;
  elsif exists (select 1 from public.communes c where c.wilaya_code = v_wilaya and c.is_active) then
    raise exception 'ML_INVALID_DELIVERY' using detail = 'commune_id';
  end if;

  if nullif(payload #>> '{delivery,company_id}', '') is not null then
    v_company := public._try_uuid(payload #>> '{delivery,company_id}');
    if v_company is null then
      raise exception 'ML_INVALID_DELIVERY' using detail = 'company_id';
    end if;
  end if;

  select q.company_id, q.fee into v_company, v_fee
  from public._delivery_rate(v_wilaya, v_type, v_company) q;
  if not found then
    raise exception 'ML_DELIVERY_UNAVAILABLE';
  end if;

  v_notes := nullif(btrim(coalesce(payload ->> 'notes', '')), '');
  if char_length(v_notes) > 1000 then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'notes';
  end if;

  -- 5. Items: every price comes from the database.
  v_items := payload -> 'items';
  if jsonb_typeof(v_items) is distinct from 'array'
     or jsonb_array_length(v_items) not between 1 and 30 then
    raise exception 'ML_INVALID_ITEMS';
  end if;

  for v_item in select e.value from jsonb_array_elements(v_items) as e loop
    v_idx := v_idx + 1;

    if jsonb_typeof(v_item) is distinct from 'object' then
      raise exception 'ML_INVALID_ITEMS' using detail = format('item %s', v_idx);
    end if;

    -- qty must be a JSON integer 1..1000 (not a string, not 2.5)
    -- (two steps: SQL does not guarantee short-circuit evaluation of OR before the cast)
    if jsonb_typeof(v_item -> 'qty') is distinct from 'number'
       or (v_item ->> 'qty') !~ '^[0-9]{1,4}$' then
      raise exception 'ML_INVALID_QTY' using detail = format('item %s', v_idx);
    end if;
    v_qty := (v_item ->> 'qty')::integer;
    if v_qty not between 1 and 1000 then
      raise exception 'ML_INVALID_QTY' using detail = format('item %s', v_idx);
    end if;

    select p.id, p.category_id, p.name, p.base_price, p.prep_days, p.is_custom_quote, p.is_wedding
      into v_product
    from public.products p
    join public.categories c on c.id = p.category_id
    where p.id = public._try_uuid(v_item ->> 'product_id')
      and p.is_active
      and c.is_active;
    if not found then
      raise exception 'ML_PRODUCT_UNAVAILABLE' using detail = format('item %s', v_idx);
    end if;

    -- Options: active, belonging to this product, no duplicates, at most one per group.
    if v_item -> 'option_ids' is null or jsonb_typeof(v_item -> 'option_ids') = 'null' then
      v_option_ids := '{}';
    elsif jsonb_typeof(v_item -> 'option_ids') = 'array'
          and jsonb_array_length(v_item -> 'option_ids') <= 20 then
      select coalesce(array_agg(public._try_uuid(e.value)), '{}')
        into v_option_ids
      from jsonb_array_elements_text(v_item -> 'option_ids') as e;
    else
      raise exception 'ML_INVALID_OPTIONS' using detail = format('item %s', v_idx);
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
      and o.product_id = v_product.id
      and o.is_active;

    if array_position(v_option_ids, null) is not null
       or v_opt.n <> cardinality(v_option_ids)                                  -- unknown / foreign / inactive / duplicate
       or v_opt.groups <> v_opt.n then                                          -- two options of one group
      raise exception 'ML_INVALID_OPTIONS' using detail = format('item %s', v_idx);
    end if;

    v_unit := case when v_product.is_custom_quote then 0 else v_product.base_price + v_opt.delta end;

    v_is_quote := v_is_quote or v_product.is_custom_quote;
    v_is_wedding := v_is_wedding or v_product.is_wedding;
    v_max_prep := greatest(v_max_prep, v_product.prep_days);
    v_subtotal := v_subtotal + v_unit * v_qty;

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id,
      'category_id', v_product.category_id,
      'name', v_product.name,
      'options', v_opt.snapshot,
      'qty', v_qty,
      'unit_price', v_unit,
      'is_custom_quote', v_product.is_custom_quote,
      'sort_order', v_idx
    ));
  end loop;

  -- 6. Wedding details and due date
  if v_is_wedding then
    v_event_date := public._try_date(payload #>> '{wedding,event_date}');
    if v_event_date is null or v_event_date <= v_today or v_event_date > v_today + 730 then
      raise exception 'ML_INVALID_EVENT_DATE';
    end if;

    if nullif(payload #>> '{wedding,guest_count}', '') is not null then
      v_guest_count := public._try_int(payload #>> '{wedding,guest_count}');
      if v_guest_count is null or v_guest_count not between 1 and 100000 then
        raise exception 'ML_INVALID_PAYLOAD' using detail = 'guest_count';
      end if;
    end if;

    v_theme := nullif(btrim(coalesce(payload #>> '{wedding,theme_notes}', '')), '');
    if char_length(v_theme) > 1000 then
      raise exception 'ML_INVALID_PAYLOAD' using detail = 'theme_notes';
    end if;

    -- Ready a few days before the event (setting), never earlier than today.
    v_due := greatest(v_today, v_event_date - v_settings.wedding_ready_days_before);
  else
    v_due := v_today + v_max_prep;
  end if;

  -- 7. Deposit (عربون), on the products subtotal (delivery excluded), rounded up to the dinar.
  if not v_is_quote
     and v_settings.deposit_percent > 0
     and (v_subtotal >= v_settings.deposit_min_subtotal
          or (v_is_wedding and v_settings.deposit_always_wedding)) then
    v_deposit := (v_subtotal * v_settings.deposit_percent + 99) / 100;
  end if;

  v_total := greatest(v_subtotal + v_fee, 0);
  v_status := case when not v_is_quote and v_deposit > 0 then 'awaiting_deposit' else 'new' end;

  -- 8. Customer upsert by phone (an existing admin-curated name is kept).
  insert into public.customers as c (phone, name, instagram)
  values (v_phone, v_name, v_instagram)
  on conflict (phone) do update
    set instagram = coalesce(c.instagram, excluded.instagram),
        name = coalesce(c.name, excluded.name)
  returning c.id into v_customer_id;

  -- 9. Write the order. Per-row audit is skipped; one complete 'created' event is written below.
  perform set_config('mery.audit_skip_order', v_order_id::text, true);

  insert into public.orders (
    id, customer_id, customer_name, customer_phone, customer_instagram,
    wilaya_code, commune_id, address, delivery_type, delivery_company_id,
    status, is_quote, is_wedding, event_date, guest_count, theme_notes, due_date,
    delivery_fee, discount, deposit_required, notes, source, idempotency_key, created_by
  ) values (
    v_order_id, v_customer_id, v_name, v_phone, v_instagram,
    v_wilaya, v_commune, case when v_type = 'home' then v_address end, v_type, v_company,
    v_status, v_is_quote, v_is_wedding, v_event_date, v_guest_count, v_theme, v_due,
    v_fee, 0, v_deposit, v_notes, 'form', v_key, null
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

  -- Defensive: the triggers and this function must agree to the dinar.
  if v_order.subtotal <> v_subtotal or v_order.total <> v_total then
    raise exception 'ML_INTERNAL' using detail = format(
      'subtotal %s/%s total %s/%s', v_order.subtotal, v_subtotal, v_order.total, v_total
    );
  end if;

  insert into public.order_events (order_id, type, new, actor)
  values (
    v_order_id,
    'created',
    jsonb_build_object(
      'ref', v_order.ref,
      'source', 'form',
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
    null
  );

  return public._order_result(v_order, false);
end;
$$;
