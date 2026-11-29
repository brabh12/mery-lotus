-- Order bookkeeping: references, derived totals, audit log (order_events).
--
-- Invariants enforced here (no client can bypass them, admins included):
--   * orders.ref is assigned once (ML-YYYY-NNNN, year in Africa/Algiers) and never changes.
--   * orders.subtotal = sum(order_items.line_total); order_items.line_total = qty * unit_price.
--   * orders.total = max(subtotal + delivery_fee - discount, 0).
--   * orders.delivered_at is set when status becomes 'delivered' and cleared when it leaves it.
--   * Every status change and every money-affecting change (order money fields, items,
--     payments) writes a row to order_events with old/new jsonb and actor = auth.uid().
--
-- All trigger functions are security definer (they write to order_events / counters, which
-- clients cannot touch) with search_path = ''. Trigger functions cannot be called directly.

-- ---------------------------------------------------------------------------------------------
-- References
-- ---------------------------------------------------------------------------------------------

-- Race-safe and gapless: the upsert takes a row lock on the year's counter, so concurrent
-- orders queue on it, and a rolled-back order also rolls back its increment.
create function public.next_order_ref(p_at timestamptz default now())
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_year integer := extract(year from (p_at at time zone 'Africa/Algiers'))::integer;
  v_n integer;
begin
  insert into public.order_ref_counters as c (year, last_value)
  values (v_year, 1)
  on conflict (year) do update set last_value = c.last_value + 1
  returning c.last_value into v_n;

  return 'ML-' || v_year::text || '-'
    || case when v_n < 10000 then lpad(v_n::text, 4, '0') else v_n::text end;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Audit helpers
-- ---------------------------------------------------------------------------------------------

-- create_order writes one complete 'created' event itself and sets this transaction-local flag
-- so the intermediate item inserts and total recomputations are not logged one by one.
create function public._audit_skipped(p_order_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(current_setting('mery.audit_skip_order', true), '') = p_order_id::text
$$;

create function public._item_audit(p public.order_items)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'product_id', p.product_id,
    'name', p.name_snapshot,
    'options', p.options_snapshot,
    'qty', p.qty,
    'unit_price', p.unit_price_snapshot,
    'line_total', p.line_total
  )
$$;

create function public._payment_audit(p public.payments)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'kind', p.kind,
    'method', p.method,
    'amount', p.amount,
    'received_at', p.received_at,
    'note', p.note
  )
$$;

-- ---------------------------------------------------------------------------------------------
-- orders
-- ---------------------------------------------------------------------------------------------
create function public.tg_orders_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.ref is null then
      new.ref := public.next_order_ref(coalesce(new.created_at, now()));
    end if;

    new.customer_name := btrim(new.customer_name);
    new.customer_phone := btrim(new.customer_phone);

    -- Customers are derived from orders by phone (BRIEF §4.7).
    if new.customer_id is null and new.customer_phone ~ '^0[0-9]{8,9}$' then
      insert into public.customers as c (phone, name, instagram)
      values (
        new.customer_phone,
        new.customer_name,
        nullif(btrim(coalesce(new.customer_instagram, '')), '')
      )
      on conflict (phone) do update set updated_at = now()
      returning c.id into new.customer_id;
    end if;

    new.subtotal := 0; -- no items yet; the order_items trigger keeps it in sync
  else
    if new.ref is distinct from old.ref then
      raise exception 'ML_IMMUTABLE_FIELD' using detail = 'orders.ref';
    end if;
    if new.idempotency_key is distinct from old.idempotency_key then
      raise exception 'ML_IMMUTABLE_FIELD' using detail = 'orders.idempotency_key';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'ML_IMMUTABLE_FIELD' using detail = 'orders.created_at';
    end if;

    new.subtotal := coalesce(
      (select sum(i.line_total) from public.order_items i where i.order_id = new.id),
      0
    );

    if new.status is distinct from old.status then
      new.status_changed_at := now();
    end if;
  end if;

  new.total := greatest(new.subtotal + new.delivery_fee - new.discount, 0);

  if new.status = 'delivered' then
    new.delivered_at := coalesce(new.delivered_at, now());
  else
    new.delivered_at := null;
  end if;

  return new;
end;
$$;

create trigger orders_before_write
  before insert or update on public.orders
  for each row execute function public.tg_orders_before_write();

create function public.tg_orders_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_money constant text[] := array['subtotal', 'delivery_fee', 'discount', 'total', 'deposit_required'];
  v_ignore text[];
  v_old jsonb;
  v_new jsonb;
  v_o jsonb;
  v_n jsonb;
begin
  if public._audit_skipped(new.id) then
    return null;
  end if;

  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, type, new, actor)
    values (
      new.id,
      'created',
      jsonb_build_object(
        'ref', new.ref,
        'source', new.source,
        'status', new.status,
        'subtotal', new.subtotal,
        'delivery_fee', new.delivery_fee,
        'discount', new.discount,
        'total', new.total,
        'deposit_required', new.deposit_required,
        'due_date', new.due_date
      ),
      auth.uid()
    );
    return null;
  end if;

  v_old := to_jsonb(old);
  v_new := to_jsonb(new);

  if new.status is distinct from old.status then
    insert into public.order_events (order_id, type, old, new, actor)
    values (
      new.id,
      'status_changed',
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status),
      auth.uid()
    );
  end if;

  select jsonb_object_agg(k, v_old -> k), jsonb_object_agg(k, v_new -> k)
    into v_o, v_n
  from unnest(v_money) as k
  where (v_old -> k) is distinct from (v_new -> k);

  if v_o is not null then
    insert into public.order_events (order_id, type, old, new, actor)
    values (new.id, 'money_changed', v_o, v_n, auth.uid());
  end if;

  -- Any other edited field (customer, address, due date, tracking, notes...).
  v_ignore := v_money || array['status', 'status_changed_at', 'updated_at'];
  if new.status is distinct from old.status then
    v_ignore := v_ignore || array['delivered_at'];
  end if;

  select jsonb_object_agg(k, v_old -> k), jsonb_object_agg(k, v_new -> k)
    into v_o, v_n
  from jsonb_object_keys(v_new) as k
  where k <> all (v_ignore)
    and (v_old -> k) is distinct from (v_new -> k);

  if v_o is not null then
    insert into public.order_events (order_id, type, old, new, actor)
    values (new.id, 'updated', v_o, v_n, auth.uid());
  end if;

  return null;
end;
$$;

create trigger orders_after_write
  after insert or update on public.orders
  for each row execute function public.tg_orders_after_write();

-- ---------------------------------------------------------------------------------------------
-- order_items
-- ---------------------------------------------------------------------------------------------
create function public.tg_order_items_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.order_id is distinct from old.order_id then
    raise exception 'ML_IMMUTABLE_FIELD' using detail = 'order_items.order_id';
  end if;

  if new.category_id is null and new.product_id is not null
     and (tg_op = 'INSERT' or new.product_id is distinct from old.product_id) then
    select p.category_id into new.category_id
    from public.products p
    where p.id = new.product_id;
  end if;

  new.name_snapshot := btrim(new.name_snapshot);
  return new;
end;
$$;

create trigger order_items_before_write
  before insert or update on public.order_items
  for each row execute function public.tg_order_items_before_write();

create function public.tg_order_items_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid := coalesce(new.order_id, old.order_id);
begin
  if not exists (select 1 from public.orders o where o.id = v_order_id) then
    return null; -- the order itself is being deleted (cascade)
  end if;

  -- Log the item change first, so the history reads "item changed" then "total changed".
  -- create_order logs the whole order once instead.
  if not public._audit_skipped(v_order_id) then
    if tg_op = 'INSERT' then
      insert into public.order_events (order_id, type, new, actor)
      values (v_order_id, 'item_added', public._item_audit(new), auth.uid());
    elsif tg_op = 'DELETE' then
      insert into public.order_events (order_id, type, old, actor)
      values (v_order_id, 'item_removed', public._item_audit(old), auth.uid());
    elsif public._item_audit(old) is distinct from public._item_audit(new) then
      insert into public.order_events (order_id, type, old, new, actor)
      values (v_order_id, 'item_updated', public._item_audit(old), public._item_audit(new), auth.uid());
    end if;
  end if;

  -- Keep orders.subtotal/total in sync (the orders trigger recomputes both and logs the
  -- money change).
  update public.orders o
     set subtotal = coalesce(
       (select sum(i.line_total) from public.order_items i where i.order_id = o.id),
       0
     )
   where o.id = v_order_id;

  return null;
end;
$$;

create trigger order_items_after_write
  after insert or update or delete on public.order_items
  for each row execute function public.tg_order_items_after_write();

-- ---------------------------------------------------------------------------------------------
-- payments (only order payments are logged in order_events)
-- ---------------------------------------------------------------------------------------------
create function public.tg_payments_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Payment removed from an order (deleted, or moved to another order / a booking).
  if tg_op in ('UPDATE', 'DELETE') and old.order_id is not null
     and (tg_op = 'DELETE' or new.order_id is distinct from old.order_id)
     and not public._audit_skipped(old.order_id)
     and exists (select 1 from public.orders o where o.id = old.order_id) then
    insert into public.order_events (order_id, type, old, actor)
    values (old.order_id, 'payment_removed', public._payment_audit(old), auth.uid());
  end if;

  if tg_op in ('INSERT', 'UPDATE') and new.order_id is not null
     and not public._audit_skipped(new.order_id) then
    if tg_op = 'INSERT' or new.order_id is distinct from old.order_id then
      insert into public.order_events (order_id, type, new, actor)
      values (new.order_id, 'payment_added', public._payment_audit(new), auth.uid());
    elsif public._payment_audit(old) is distinct from public._payment_audit(new) then
      insert into public.order_events (order_id, type, old, new, actor)
      values (new.order_id, 'payment_updated', public._payment_audit(old), public._payment_audit(new), auth.uid());
    end if;
  end if;

  return null;
end;
$$;

create trigger payments_after_write
  after insert or update or delete on public.payments
  for each row execute function public.tg_payments_after_write();
