-- Mery's LotuS: core schema (docs/BRIEF.md §5).
--
-- Conventions
--   * Money is an integer number of Algerian dinars (DZD) stored as bigint, never a float.
--     Every money column is `not null default 0 check (>= 0)`, except payments.amount and
--     expenses.amount, which must be > 0 (a zero payment or expense means nothing). Refunds are
--     stored as positive amounts with payments.kind = 'refund'.
--   * Dates the business reasons about (due dates, expense dates, "this month") are computed in
--     the Africa/Algiers zone (UTC+1, no DST). Instants are timestamptz.
--   * Arabic content lives in plain `text` columns (name, description, ...). Identifiers are English.
--   * RLS, policies and privileges are set in the following migrations (security, privileges).

-- ---------------------------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------------------------
create type public.order_status as enum (
  'new',              -- جديدة
  'awaiting_deposit', -- بانتظار العربون
  'confirmed',        -- مؤكدة
  'in_production',    -- قيد التحضير
  'ready',            -- جاهزة
  'shipped',          -- عند شركة التوصيل
  'delivered',        -- مُسلّمة
  'cancelled',        -- ملغاة
  'returned'          -- مرتجعة
);

create type public.delivery_type as enum ('home', 'office'); -- office = stop-desk
create type public.payment_kind as enum ('deposit', 'balance', 'full', 'refund');
create type public.payment_method as enum ('cash', 'ccp', 'baridimob', 'other');
create type public.order_source as enum ('form', 'admin');

-- ---------------------------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------------------------

-- Today's date in the shop's zone. Use this instead of current_date (which follows the session zone).
create function public.shop_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Africa/Algiers')::date
$$;

create function public.tg_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Admins and settings
-- ---------------------------------------------------------------------------------------------

-- A row here makes a Supabase Auth user an admin (see public.is_admin()). No public sign-up.
create table public.admins (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at   timestamptz not null default now()
);

-- Single row (id is always true).
create table public.settings (
  id                        boolean primary key default true check (id),
  shop_name                 text not null default 'Mery''s LotuS',
  logo_path                 text,               -- path in the product-images bucket
  whatsapp_number           text,               -- local form 0XXXXXXXXX (TODO_CLIENT)
  orders_open               boolean not null default true,
  closed_message            text,               -- shown on /order when orders_open = false
  -- Deposit (عربون) rules, applied by create_order:
  --   required when subtotal >= deposit_min_subtotal, or always for wedding orders when
  --   deposit_always_wedding; amount = ceil(subtotal * deposit_percent / 100). Quotes: 0.
  deposit_percent           integer not null default 0 check (deposit_percent between 0 and 100),
  deposit_min_subtotal      bigint not null default 0 check (deposit_min_subtotal >= 0),
  deposit_always_wedding    boolean not null default true,
  payment_info              text,               -- CCP / BaridiMob instructions (TODO_CLIENT)
  -- Wedding orders: due_date = event_date - wedding_ready_days_before (never before today).
  wedding_ready_days_before integer not null default 2 check (wedding_ready_days_before between 0 and 60),
  default_prep_days         integer not null default 10 check (default_prep_days between 0 and 365),
  updated_at                timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  description text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.products (
  id              uuid primary key default gen_random_uuid(),
  category_id     uuid not null references public.categories (id) on delete restrict,
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  description     text,
  base_price      bigint not null default 0 check (base_price >= 0),
  prep_days       integer not null default 10 check (prep_days between 0 and 365),
  is_active       boolean not null default true,
  is_custom_quote boolean not null default false, -- no price: the order becomes a quote request
  is_wedding      boolean not null default false, -- wedding favors: the form asks for the event date
  sort_order      integer not null default 0,
  internal_notes  text,                           -- admin only, never in the public catalog
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index products_category_id_idx on public.products (category_id);

-- Options (scent, color, size...). group_name groups chips; at most one option per group per line.
create table public.product_options (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  group_name  text not null check (char_length(btrim(group_name)) between 1 and 60),
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  price_delta bigint not null default 0 check (price_delta >= 0),
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index product_options_product_id_idx on public.product_options (product_id);

create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id) on delete cascade,
  storage_path text not null unique, -- path inside the product-images bucket
  alt          text,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);
create index product_images_product_id_idx on public.product_images (product_id);

-- ---------------------------------------------------------------------------------------------
-- Geography and delivery (editable data, never hard-coded: verify the official lists before launch)
-- ---------------------------------------------------------------------------------------------
create table public.wilayas (
  code       integer primary key check (code between 1 and 99),
  name_ar    text not null check (char_length(btrim(name_ar)) between 1 and 80),
  name_latin text,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.communes (
  id          bigint generated by default as identity primary key,
  wilaya_code integer not null references public.wilayas (code) on update cascade on delete restrict,
  name_ar     text not null check (char_length(btrim(name_ar)) between 1 and 80),
  name_latin  text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (wilaya_code, name_ar)
);

create table public.delivery_companies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(btrim(name)) between 1 and 80),
  is_active  boolean not null default true,
  is_default boolean not null default false, -- preferred company when the customer does not choose
  sort_order integer not null default 0,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index delivery_companies_single_default_idx
  on public.delivery_companies (is_default) where is_default;

-- Fee per company, wilaya and delivery type. *_enabled = false means "not offered".
create table public.delivery_rates (
  company_id     uuid not null references public.delivery_companies (id) on delete cascade,
  wilaya_code    integer not null references public.wilayas (code) on update cascade on delete cascade,
  home_fee       bigint not null default 0 check (home_fee >= 0),
  office_fee     bigint not null default 0 check (office_fee >= 0),
  home_enabled   boolean not null default true,
  office_enabled boolean not null default true,
  updated_at     timestamptz not null default now(),
  primary key (company_id, wilaya_code)
);
create index delivery_rates_wilaya_code_idx on public.delivery_rates (wilaya_code);

-- ---------------------------------------------------------------------------------------------
-- Customers and orders
-- ---------------------------------------------------------------------------------------------

-- One row per phone (local form). Mobile 0[567]XXXXXXXX or landline 0XXXXXXXX.
create table public.customers (
  id               uuid primary key default gen_random_uuid(),
  phone            text not null unique check (phone ~ '^0[0-9]{8,9}$'),
  name             text,
  instagram        text,
  notes            text,
  is_blacklisted   boolean not null default false,
  blacklist_reason text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.orders (
  id                  uuid primary key default gen_random_uuid(),
  ref                 text not null unique,  -- ML-YYYY-NNNN, assigned by trigger when null
  customer_id         uuid references public.customers (id) on delete set null,
  -- Snapshot of the customer at order time (the customer row can change later).
  customer_name       text not null check (char_length(btrim(customer_name)) between 1 and 120),
  customer_phone      text not null check (char_length(btrim(customer_phone)) between 1 and 30),
  customer_instagram  text,
  wilaya_code         integer references public.wilayas (code) on update cascade on delete set null,
  commune_id          bigint references public.communes (id) on delete set null,
  address             text,
  delivery_type       public.delivery_type not null default 'office',
  delivery_company_id uuid references public.delivery_companies (id) on delete set null,
  tracking_number     text,
  status              public.order_status not null default 'new',
  status_changed_at   timestamptz not null default now(),
  delivered_at        timestamptz,           -- set when status becomes 'delivered', cleared otherwise
  is_quote            boolean not null default false,
  is_wedding          boolean not null default false,
  event_date          date,
  guest_count         integer check (guest_count is null or guest_count between 1 and 100000),
  theme_notes         text,
  due_date            date,
  -- Money (DZD). subtotal and total are always recomputed by trigger:
  --   subtotal = sum(order_items.line_total); total = max(subtotal + delivery_fee - discount, 0)
  subtotal            bigint not null default 0 check (subtotal >= 0),
  delivery_fee        bigint not null default 0 check (delivery_fee >= 0),
  discount            bigint not null default 0 check (discount >= 0),
  total               bigint not null default 0 check (total >= 0),
  deposit_required    bigint not null default 0 check (deposit_required >= 0),
  notes               text,                  -- written by the customer
  internal_notes      text,                  -- admin only
  source              public.order_source not null default 'admin',
  idempotency_key     text unique,           -- set by the public form (create_order)
  created_by          uuid default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index orders_status_idx on public.orders (status);
create index orders_due_date_idx on public.orders (due_date);
create index orders_customer_id_idx on public.orders (customer_id);
create index orders_customer_phone_idx on public.orders (customer_phone);
create index orders_created_at_idx on public.orders (created_at);
create index orders_delivered_at_idx on public.orders (delivered_at) where delivered_at is not null;

create table public.order_items (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders (id) on delete cascade,
  product_id          uuid references public.products (id) on delete set null,
  -- Category at order time, used to attribute income by category in finance_breakdown.
  -- Filled from the product by trigger when null.
  category_id         uuid references public.categories (id) on delete set null,
  name_snapshot       text not null check (char_length(btrim(name_snapshot)) between 1 and 200),
  options_snapshot    jsonb not null default '[]'::jsonb check (jsonb_typeof(options_snapshot) = 'array'),
  qty                 integer not null check (qty between 1 and 1000),
  unit_price_snapshot bigint not null default 0
                      check (unit_price_snapshot >= 0 and unit_price_snapshot <= 100000000000),
  line_total          bigint generated always as (qty::bigint * unit_price_snapshot) stored,
  is_custom_quote     boolean not null default false, -- product had no price when ordered
  sort_order          integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

-- Files attached to an order (customer deposit receipt, wedding reference photo, admin photos).
create table public.order_attachments (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id) on delete cascade,
  kind         text not null check (kind in ('deposit_receipt', 'reference', 'photo')),
  bucket       text not null default 'order-uploads' check (bucket = 'order-uploads'),
  storage_path text not null unique,
  note         text,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now()
);
create index order_attachments_order_id_idx on public.order_attachments (order_id);

-- Audit log. Written only by triggers and create_order (security definer), read by admins.
-- type: created | status_changed | money_changed | updated | item_added | item_updated |
--       item_removed | payment_added | payment_updated | payment_removed
create table public.order_events (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references public.orders (id) on delete cascade,
  type       text not null,
  old        jsonb,
  new        jsonb,
  actor      uuid,  -- auth.uid() of the admin; null for the public form and service jobs
  created_at timestamptz not null default now()
);
create index order_events_order_id_idx on public.order_events (order_id, created_at);

-- ---------------------------------------------------------------------------------------------
-- Workshops
-- ---------------------------------------------------------------------------------------------
create table public.workshops (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (char_length(btrim(title)) between 1 and 120),
  starts_at      timestamptz not null,
  ends_at        timestamptz check (ends_at is null or ends_at > starts_at),
  place          text,
  seats          integer not null check (seats between 1 and 1000),
  price_per_seat bigint not null default 0 check (price_per_seat >= 0),
  notes          text,
  is_active      boolean not null default true,
  is_public      boolean not null default false, -- bookable on /atelier/[id]
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index workshops_starts_at_idx on public.workshops (starts_at);

create table public.workshop_bookings (
  id              uuid primary key default gen_random_uuid(),
  workshop_id     uuid not null references public.workshops (id) on delete cascade,
  customer_id     uuid references public.customers (id) on delete set null,
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  phone           text not null check (char_length(btrim(phone)) between 1 and 30),
  seats           integer not null default 1 check (seats between 1 and 100),
  amount_due      bigint not null default 0 check (amount_due >= 0), -- seats x price at booking time
  attended        boolean not null default false,
  is_cancelled    boolean not null default false,
  notes           text,
  source          public.order_source not null default 'admin',
  idempotency_key text unique,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index workshop_bookings_workshop_id_idx on public.workshop_bookings (workshop_id);

-- ---------------------------------------------------------------------------------------------
-- Payments (orders and workshop bookings share this table)
-- ---------------------------------------------------------------------------------------------
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  -- on delete restrict: an order or booking that has payments cannot be deleted,
  -- so cash history never changes silently.
  order_id            uuid references public.orders (id) on delete restrict,
  workshop_booking_id uuid references public.workshop_bookings (id) on delete restrict,
  kind                public.payment_kind not null,
  method              public.payment_method not null,
  amount              bigint not null check (amount > 0), -- positive, refunds included
  received_at         timestamptz not null default now(),
  note                text,
  created_by          uuid default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint payments_one_target check (num_nonnulls(order_id, workshop_booking_id) = 1)
);
create index payments_order_id_idx on public.payments (order_id);
create index payments_workshop_booking_id_idx on public.payments (workshop_booking_id);
create index payments_received_at_idx on public.payments (received_at);

-- ---------------------------------------------------------------------------------------------
-- Expenses
-- ---------------------------------------------------------------------------------------------
create table public.expense_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(btrim(name)) between 1 and 80),
  sort_order integer not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  expense_date date not null default public.shop_today(),
  category_id  uuid not null references public.expense_categories (id) on delete restrict,
  amount       bigint not null check (amount > 0),
  supplier     text,
  note         text,
  receipt_path text,  -- path inside the receipts bucket
  workshop_id  uuid references public.workshops (id) on delete set null,
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index expenses_expense_date_idx on public.expenses (expense_date);
create index expenses_category_id_idx on public.expenses (category_id);

-- ---------------------------------------------------------------------------------------------
-- WhatsApp message templates. Variables: {name} {ref} {total} {balance} {date}
-- ---------------------------------------------------------------------------------------------
create table public.message_templates (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique check (key ~ '^[a-z][a-z0-9_]{1,59}$'),
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  body       text not null check (char_length(body) between 1 and 2000),
  sort_order integer not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- Internal tables (no client access at all; see the privileges migration)
-- ---------------------------------------------------------------------------------------------

-- Fixed-window counters for public.check_rate_limit().
create table public.rate_limits (
  key          text primary key,
  window_start timestamptz not null,
  expires_at   timestamptz not null,
  hits         integer not null
);
create index rate_limits_expires_at_idx on public.rate_limits (expires_at);

-- Per-year counters for order references (ML-YYYY-NNNN). Gapless: the increment rolls back
-- with the transaction that used it.
create table public.order_ref_counters (
  year       integer primary key,
  last_value integer not null
);

-- ---------------------------------------------------------------------------------------------
-- updated_at triggers on every table that has the column
-- ---------------------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  for t in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables tb
      on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public'
      and c.column_name = 'updated_at'
      and tb.table_type = 'BASE TABLE'
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.tg_set_updated_at()',
      t
    );
  end loop;
end;
$$;
