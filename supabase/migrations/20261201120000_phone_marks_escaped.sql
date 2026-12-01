-- normalize_phone_dz without invisible characters in its source.
--
--   The earlier definitions (public_rpcs, audit_fixes) wrote the direction marks U+200E,
--   U+200F, U+202A-202E and U+2066-2069 literally inside the regex. Pasting those files into
--   the Supabase SQL Editor can drop or alter invisible characters; the character class then
--   holds an out-of-order range and every call fails ("invalid regular expression"). That
--   breaks admin_list_orders (the admin orders page) and create_order (the public form), which
--   both call this function. Same rules, written with regex escapes (\uXXXX) only.
--
-- Same rules as normalizePhoneDZ() in src/lib/format.ts: Arabic-Indic digits to Western,
-- strip spaces, dots, dashes, brackets and direction marks, +213 / 00213 / 213 -> 0.
-- create or replace keeps the existing privileges (authenticated, service_role).
create or replace function public.normalize_phone_dz(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  with c as (
    select regexp_replace(
      translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
      '[[:space:].()\u200e\u200f\u202a-\u202e\u2066-\u2069-]', '', 'g'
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
