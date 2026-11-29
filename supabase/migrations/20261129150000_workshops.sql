-- Workshops (task 09, docs/BRIEF.md §4.6).
--
--   create_workshop_booking(payload)  booking intake for /atelier/[id]; service role only, with the
--                                     same rules as create_order
--   get_public_workshop(id)           the only thing /atelier/[id] can read
--   workshop_booking_balances         paid / balance per booking (security invoker, admins)
--   workshop_stats                    seats taken and money per workshop (security invoker, admins)
--
-- Admin edits stay plain table writes under RLS. Triggers keep the rules true for every writer:
--   * the seat price is copied from the workshop when a booking is created and never changes;
--     amount_due = null means "compute seats x that price";
--   * active bookings never exceed the workshop's seats;
--   * refunds on a booking never exceed what the booking paid;
--   * money-affecting booking and payment changes are written to order_events.
--
-- Errors follow the ML_<CODE> contract (src/lib/rpc-types.ts).

-- ---------------------------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------------------------

-- Seat price at booking time, so a later price change does not rewrite past bookings.
alter table public.workshop_bookings add column unit_price bigint check (unit_price >= 0);
update public.workshop_bookings b
   set unit_price = w.price_per_seat
  from public.workshops w
 where w.id = b.workshop_id;
alter table public.workshop_bookings alter column unit_price set not null;

-- No default any more: an omitted (null) amount is computed by the trigger below, which runs
-- before the not-null check. An explicit amount, including 0, is kept.
alter table public.workshop_bookings alter column amount_due drop default;

-- The audit log now covers workshop bookings too. A row belongs to an order or to a booking.
-- workshop_booking_id has no foreign key on purpose: money history outlives a deleted booking.
alter table public.order_events alter column order_id drop not null;
alter table public.order_events add column workshop_booking_id uuid;
alter table public.order_events add constraint order_events_one_target
  check (num_nonnulls(order_id, workshop_booking_id) = 1);
create index order_events_workshop_booking_id_idx
  on public.order_events (workshop_booking_id, created_at)
  where workshop_booking_id is not null;

-- ---------------------------------------------------------------------------------------------
-- Bookings: price, seat capacity, customer link
-- ---------------------------------------------------------------------------------------------
create function public.tg_workshop_bookings_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workshop public.workshops;
  v_held integer := 0; -- seats this booking already holds
  v_others integer;
begin
  if tg_op = 'UPDATE' then
    if new.workshop_id is distinct from old.workshop_id then
      raise exception 'ML_IMMUTABLE_FIELD' using detail = 'workshop_bookings.workshop_id';
    end if;
    if new.idempotency_key is distinct from old.idempotency_key then
      raise exception 'ML_IMMUTABLE_FIELD' using detail = 'workshop_bookings.idempotency_key';
    end if;
    new.unit_price := old.unit_price;
    if not old.is_cancelled then
      v_held := old.seats;
    end if;
  end if;

  new.name := btrim(new.name);
  new.phone := btrim(new.phone);

  -- The lock makes concurrent bookings of one workshop queue, so the seat count stays right.
  select * into v_workshop from public.workshops w
  where w.id = new.workshop_id
  for no key update;
  if not found then
    return new; -- the foreign key reports it
  end if;

  if tg_op = 'INSERT' then
    new.unit_price := v_workshop.price_per_seat;
  end if;
  if new.amount_due is null then
    new.amount_due := new.seats::bigint * new.unit_price;
  end if;

  -- Checked only when a booking takes more seats than it held (new, enlarged or restored).
  if not new.is_cancelled and new.seats > v_held then
    select coalesce(sum(b.seats), 0) into v_others
    from public.workshop_bookings b
    where b.workshop_id = new.workshop_id and not b.is_cancelled and b.id <> new.id;
    if v_others + new.seats > v_workshop.seats then
      raise exception 'ML_WORKSHOP_FULL';
    end if;
  end if;

  -- Link to a customer who already exists. Customers are derived from orders (BRIEF §4.7), so
  -- a booking alone does not create one.
  if tg_op = 'INSERT' or new.phone is distinct from old.phone then
    select c.id into new.customer_id
    from public.customers c
    where c.phone = public.normalize_phone_dz(new.phone);
  end if;

  return new;
end;
$$;

create trigger workshop_bookings_before_write
  before insert or update on public.workshop_bookings
  for each row execute function public.tg_workshop_bookings_before_write();

-- ---------------------------------------------------------------------------------------------
-- Workshops: seats cannot drop below what is booked; booked workshops cannot be deleted
-- ---------------------------------------------------------------------------------------------
create function public.tg_workshops_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- Cancelled bookings without payments go with the workshop. A booking with payments also
    -- blocks the delete through the foreign key on payments.
    if exists (
      select 1 from public.workshop_bookings b
      where b.workshop_id = old.id and not b.is_cancelled
    ) then
      raise exception 'ML_WORKSHOP_HAS_BOOKINGS';
    end if;
    return old;
  end if;

  if new.seats < old.seats and new.seats < (
    select coalesce(sum(b.seats), 0) from public.workshop_bookings b
    where b.workshop_id = new.id and not b.is_cancelled
  ) then
    raise exception 'ML_SEATS_BELOW_BOOKED';
  end if;
  return new;
end;
$$;

create trigger workshops_guard
  before update or delete on public.workshops
  for each row execute function public.tg_workshops_guard();

-- ---------------------------------------------------------------------------------------------
-- Audit log and refund limit
-- ---------------------------------------------------------------------------------------------
create function public._booking_audit(p public.workshop_bookings)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'workshop_id', p.workshop_id,
    'name', p.name,
    'seats', p.seats,
    'unit_price', p.unit_price,
    'amount_due', p.amount_due,
    'is_cancelled', p.is_cancelled
  )
$$;

-- type: booking_created | booking_changed | booking_removed
create function public.tg_workshop_bookings_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (workshop_booking_id, type, new, actor)
    values (new.id, 'booking_created', public._booking_audit(new), auth.uid());
  elsif tg_op = 'DELETE' then
    insert into public.order_events (workshop_booking_id, type, old, actor)
    values (old.id, 'booking_removed', public._booking_audit(old), auth.uid());
  elsif (old.seats, old.amount_due, old.is_cancelled)
        is distinct from (new.seats, new.amount_due, new.is_cancelled) then
    insert into public.order_events (workshop_booking_id, type, old, new, actor)
    values (new.id, 'booking_changed', public._booking_audit(old), public._booking_audit(new), auth.uid());
  end if;
  return null;
end;
$$;

create trigger workshop_bookings_audit
  after insert or update or delete on public.workshop_bookings
  for each row execute function public.tg_workshop_bookings_audit();

-- Raises when a booking has been refunded more than it paid. The row lock makes two refunds
-- sent at once see each other.
create function public._assert_booking_refunds(p_booking_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform 1 from public.workshop_bookings b where b.id = p_booking_id for no key update;
  if (
    select coalesce(sum(case when p.kind = 'refund' then -p.amount else p.amount end), 0)
    from public.payments p
    where p.workshop_booking_id = p_booking_id
  ) < 0 then
    raise exception 'ML_REFUND_TOO_HIGH';
  end if;
end;
$$;

-- Order payments are logged by tg_payments_after_write; this one handles booking payments.
create function public.tg_booking_payments_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Removed from a booking (deleted, or moved elsewhere).
  if tg_op in ('UPDATE', 'DELETE') and old.workshop_booking_id is not null
     and (tg_op = 'DELETE' or new.workshop_booking_id is distinct from old.workshop_booking_id) then
    perform public._assert_booking_refunds(old.workshop_booking_id);
    insert into public.order_events (workshop_booking_id, type, old, actor)
    values (old.workshop_booking_id, 'payment_removed', public._payment_audit(old), auth.uid());
  end if;

  if tg_op in ('INSERT', 'UPDATE') and new.workshop_booking_id is not null then
    if tg_op = 'UPDATE' or new.kind = 'refund' then
      perform public._assert_booking_refunds(new.workshop_booking_id);
    end if;
    if tg_op = 'INSERT' or new.workshop_booking_id is distinct from old.workshop_booking_id then
      insert into public.order_events (workshop_booking_id, type, new, actor)
      values (new.workshop_booking_id, 'payment_added', public._payment_audit(new), auth.uid());
    elsif public._payment_audit(old) is distinct from public._payment_audit(new) then
      insert into public.order_events (workshop_booking_id, type, old, new, actor)
      values (new.workshop_booking_id, 'payment_updated',
              public._payment_audit(old), public._payment_audit(new), auth.uid());
    end if;
  end if;

  return null;
end;
$$;

create trigger booking_payments_after_write
  after insert or update or delete on public.payments
  for each row execute function public.tg_booking_payments_after_write();

-- ---------------------------------------------------------------------------------------------
-- Balances and seat counts
-- ---------------------------------------------------------------------------------------------

-- balance = amount_due - (payments - refunds), never negative. A cancelled booking owes nothing;
-- money kept from it stays in paid_net (and in the shop's income).
create view public.workshop_booking_balances
with (security_invoker = true)
as
select b.id as booking_id,
       b.workshop_id,
       b.seats,
       b.attended,
       b.is_cancelled,
       b.amount_due,
       (coalesce(p.paid_in, 0) - coalesce(p.refunded, 0))::bigint as paid_net,
       case when b.is_cancelled then 0
            else greatest(b.amount_due - (coalesce(p.paid_in, 0) - coalesce(p.refunded, 0)), 0)
       end::bigint as balance,
       case when b.is_cancelled then 0
            else greatest((coalesce(p.paid_in, 0) - coalesce(p.refunded, 0)) - b.amount_due, 0)
       end::bigint as overpaid
from public.workshop_bookings b
left join (
  select pay.workshop_booking_id,
         sum(pay.amount) filter (where pay.kind <> 'refund') as paid_in,
         sum(pay.amount) filter (where pay.kind = 'refund') as refunded
  from public.payments pay
  where pay.workshop_booking_id is not null
  group by pay.workshop_booking_id
) p on p.workshop_booking_id = b.id;

create view public.workshop_stats
with (security_invoker = true)
as
select w.id as workshop_id,
       (count(b.booking_id) filter (where not b.is_cancelled))::integer as bookings_count,
       coalesce(sum(b.seats) filter (where not b.is_cancelled), 0)::integer as booked_seats,
       greatest(w.seats - coalesce(sum(b.seats) filter (where not b.is_cancelled), 0), 0)::integer
         as remaining_seats,
       coalesce(sum(b.paid_net), 0)::bigint as collected,
       coalesce(sum(b.balance), 0)::bigint as outstanding
from public.workshops w
left join public.workshop_booking_balances b on b.workshop_id = w.id
group by w.id;

-- ---------------------------------------------------------------------------------------------
-- Public booking page
-- ---------------------------------------------------------------------------------------------

-- Seats one phone number may hold on one workshop through the public form.
create function public._workshop_public_seat_limit()
returns integer
language sql
immutable
set search_path = ''
as $$ select 5 $$;

-- Public: one workshop that is active and open to online booking, or null. No participant data.
create function public.get_public_workshop(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', w.id,
    'title', w.title,
    'starts_at', w.starts_at,
    'ends_at', w.ends_at,
    'place', w.place,
    'notes', w.notes,
    'price_per_seat', w.price_per_seat,
    'remaining_seats', greatest(w.seats - t.taken, 0),
    'has_started', w.starts_at <= now(),
    'max_seats', public._workshop_public_seat_limit(),
    'shop_name', s.shop_name,
    'whatsapp_number', s.whatsapp_number
  )
  from public.workshops w
  cross join lateral (
    select coalesce(sum(b.seats), 0) as taken
    from public.workshop_bookings b
    where b.workshop_id = w.id and not b.is_cancelled
  ) t
  left join public.settings s on s.id
  where w.id = p_id and w.is_active and w.is_public
$$;

create function public._booking_result(p public.workshop_bookings, p_duplicate boolean)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'booking_id', p.id,
    'seats', p.seats,
    'amount_due', p.amount_due,
    'duplicate', p_duplicate
  )
$$;

-- payload (jsonb). Only these keys are read; prices, amounts and status are ignored.
-- {
--   "idempotency_key": "uuid generated once per form",
--   "workshop_id": "uuid",
--   "customer": { "name": "...", "phone": "0550123456" },
--   "seats": 2,
--   "notes": "optional"
-- }
-- Returns { booking_id, seats, amount_due, duplicate }. duplicate = true when the idempotency key
-- was already used (the existing booking is returned, nothing is created).
create function public.create_workshop_booking(payload jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_workshop_id uuid;
  v_existing public.workshop_bookings;
  v_booking public.workshop_bookings;
  v_name text;
  v_phone text;
  v_seats integer;
  v_held integer;
  v_notes text;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'ML_INVALID_PAYLOAD';
  end if;

  v_workshop_id := public._try_uuid(payload ->> 'workshop_id');
  if v_workshop_id is null then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'workshop_id';
  end if;

  -- 1. Idempotency: one booking per key, even for concurrent double submits.
  v_key := nullif(btrim(payload ->> 'idempotency_key'), '');
  if v_key is null or char_length(v_key) not between 8 and 100 then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'idempotency_key';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('create_workshop_booking:' || v_key, 0));

  select * into v_existing from public.workshop_bookings b where b.idempotency_key = v_key;
  if found then
    if v_existing.workshop_id <> v_workshop_id or v_existing.source <> 'form' then
      raise exception 'ML_INVALID_PAYLOAD' using detail = 'idempotency_key';
    end if;
    return public._booking_result(v_existing, true);
  end if;

  -- 2. Open to online booking? Locked so the per-phone and seat counts stay right.
  perform 1 from public.workshops w
  where w.id = v_workshop_id and w.is_active and w.is_public and w.starts_at > now()
  for no key update;
  if not found then
    raise exception 'ML_WORKSHOP_UNAVAILABLE';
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

  if exists (
    select 1 from public.customers c where c.phone = v_phone and c.is_blacklisted
  ) then
    raise exception 'ML_BLACKLISTED';
  end if;

  -- 4. Seats: a JSON integer within the public limit, per phone and workshop.
  -- (two steps: SQL does not guarantee short-circuit evaluation of OR before the cast)
  if jsonb_typeof(payload -> 'seats') is distinct from 'number'
     or (payload ->> 'seats') !~ '^[0-9]{1,3}$' then
    raise exception 'ML_INVALID_SEATS';
  end if;
  v_seats := (payload ->> 'seats')::integer;
  if v_seats not between 1 and public._workshop_public_seat_limit() then
    raise exception 'ML_INVALID_SEATS';
  end if;

  select coalesce(sum(b.seats), 0) into v_held
  from public.workshop_bookings b
  where b.workshop_id = v_workshop_id
    and not b.is_cancelled
    and public.normalize_phone_dz(b.phone) = v_phone;
  if v_held + v_seats > public._workshop_public_seat_limit() then
    raise exception 'ML_SEAT_LIMIT';
  end if;

  v_notes := nullif(btrim(coalesce(payload ->> 'notes', '')), '');
  if char_length(v_notes) > 500 then
    raise exception 'ML_INVALID_PAYLOAD' using detail = 'notes';
  end if;

  -- 5. Write. The triggers price the booking, refuse it if the seats are gone (ML_WORKSHOP_FULL)
  --    and log it.
  insert into public.workshop_bookings (
    workshop_id, name, phone, seats, notes, source, idempotency_key
  ) values (
    v_workshop_id, v_name, v_phone, v_seats, v_notes, 'form', v_key
  )
  returning * into v_booking;

  return public._booking_result(v_booking, false);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Privileges (rule of 20261129120600_privileges.sql: deny by default, then allow-list)
-- ---------------------------------------------------------------------------------------------
revoke all on public.workshop_booking_balances, public.workshop_stats from anon, authenticated;
grant select on public.workshop_booking_balances, public.workshop_stats to authenticated;

revoke execute on function public.tg_workshop_bookings_before_write() from public, anon, authenticated;
revoke execute on function public.tg_workshops_guard() from public, anon, authenticated;
revoke execute on function public._booking_audit(public.workshop_bookings) from public, anon, authenticated;
revoke execute on function public.tg_workshop_bookings_audit() from public, anon, authenticated;
revoke execute on function public._assert_booking_refunds(uuid) from public, anon, authenticated;
revoke execute on function public.tg_booking_payments_after_write() from public, anon, authenticated;
revoke execute on function public._workshop_public_seat_limit() from public, anon, authenticated;
revoke execute on function public._booking_result(public.workshop_bookings, boolean)
  from public, anon, authenticated;
revoke execute on function public.get_public_workshop(uuid) from public, anon, authenticated;
revoke execute on function public.create_workshop_booking(jsonb) from public, anon, authenticated;

grant execute on function public.get_public_workshop(uuid) to anon, authenticated, service_role;
grant execute on function public.create_workshop_booking(jsonb) to service_role;
