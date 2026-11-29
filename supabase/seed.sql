-- Seed data for Mery's LotuS. Safe to re-run (inserts skip rows that already exist).
--
-- Everything marked TODO_CLIENT is a placeholder: the client must confirm or replace it before
-- launch (prices, deposit rules, payment info, WhatsApp number, delivery companies and rates).
--
-- Wilayas and communes: only a small SAMPLE is loaded here. TODO: load the verified official
-- list (the number of wilayas changed with the 2025 reorganisation; check the current official
-- list and the delivery companies' own lists). Import format, two CSV files, UTF-8, with header:
--   wilayas.csv   code,name_ar,name_latin                (code = official number, integer)
--   communes.csv  wilaya_code,name_ar,name_latin
-- Load with psql (as the postgres role) against the project database. Go through temporary
-- tables: a plain \copy into public.wilayas stops at the first sample code that already exists
-- and imports nothing.
--   create temp table w (code integer, name_ar text, name_latin text);
--   \copy w from 'wilayas.csv' with (format csv, header true)
--   insert into public.wilayas (code, name_ar, name_latin) select code, name_ar, name_latin from w
--   on conflict (code) do update set name_ar = excluded.name_ar, name_latin = excluded.name_latin;
--   create temp table c (wilaya_code integer, name_ar text, name_latin text);
--   \copy c from 'communes.csv' with (format csv, header true)
--   insert into public.communes (wilaya_code, name_ar, name_latin) select wilaya_code, name_ar, name_latin from c
--   on conflict (wilaya_code, name_ar) do nothing;
-- A sample commune spelled differently from the official list stays: switch it off by hand.
-- A wilaya appears on /order only once it has a delivery rate (admin settings, delivery).
-- Both tables stay editable from the admin settings (task 06).

-- ---------------------------------------------------------------------------------------------
-- Settings (single row)
-- ---------------------------------------------------------------------------------------------
-- The migrations create the row with the table defaults. Fill the placeholders only while the
-- row is untouched (no deposit, no closed message, no payment info), so a re-run never
-- overwrites what the owner saved.
insert into public.settings as s (
  id, shop_name, whatsapp_number, orders_open, closed_message,
  deposit_percent, deposit_min_subtotal, deposit_always_wedding,
  payment_info, wedding_ready_days_before, default_prep_days
) values (
  true,
  'Mery''s LotuS',
  null,                                   -- TODO_CLIENT: WhatsApp number, local form 0XXXXXXXXX
  true,
  'نعتذر منكِ، استقبال الطلبيات متوقف مؤقتاً. يسعدنا تواصلكِ معنا عبر إنستغرام.',
  30,                                     -- TODO_CLIENT: deposit percentage
  0,                                      -- TODO_CLIENT: minimum subtotal (DZD) for a mandatory deposit (0 = every order)
  true,
  'TODO_CLIENT: معلومات الدفع عبر CCP وبريدي موب',
  2,                                      -- TODO_CLIENT: days before a wedding the order must be ready
  10                                      -- prep time 10 to 15 days (BRIEF); per product below
)
on conflict (id) do update
  set closed_message = excluded.closed_message,
      deposit_percent = excluded.deposit_percent,
      payment_info = excluded.payment_info
  where s.closed_message is null and s.deposit_percent = 0 and s.payment_info is null;

-- ---------------------------------------------------------------------------------------------
-- Product categories (BRIEF)
-- ---------------------------------------------------------------------------------------------
insert into public.categories (name, sort_order)
select v.name, v.sort_order
from (values
  ('الشموع', 10),
  ('العطور ورذاذ المفروشات', 20),
  ('ديكور الإسمنت', 30),
  ('باقات وعلب الهدايا', 40),
  ('المجموعات الموسمية', 50),
  ('توزيعات العروس', 60)
) as v (name, sort_order)
where not exists (select 1 from public.categories c where c.name = v.name);

-- ---------------------------------------------------------------------------------------------
-- Expense categories (BRIEF §4.4)
-- ---------------------------------------------------------------------------------------------
insert into public.expense_categories (name, sort_order)
values
  ('المواد الأولية', 10),
  ('القوالب والأدوات', 20),
  ('التغليف', 30),
  ('التوصيل والمرتجعات', 40),
  ('الإشهار', 50),
  ('الورشات', 60),
  ('أخرى', 70)
on conflict (name) do nothing;

-- ---------------------------------------------------------------------------------------------
-- Sample products: TODO_CLIENT (names, descriptions, prices, prep days and options are
-- placeholders to make the form testable; replace them with the real catalog)
-- ---------------------------------------------------------------------------------------------
insert into public.products (category_id, name, description, base_price, prep_days, is_custom_quote, is_wedding, sort_order)
select c.id, v.name, v.description, v.base_price, v.prep_days, v.is_custom_quote, v.is_wedding, v.sort_order
from (values
  ('الشموع', 'شمعة معطّرة في كأس', 'TODO_CLIENT: وصف المنتج', 1000::bigint, 10, false, false, 10),
  ('العطور ورذاذ المفروشات', 'Brume de Linge — رذاذ المفروشات', 'TODO_CLIENT: وصف المنتج', 1500::bigint, 10, false, false, 10),
  ('توزيعات العروس', 'توزيعات العروس حسب الطلب', 'TODO_CLIENT: نرسل لكِ عرض السعر بعد الاطلاع على التفاصيل', 0::bigint, 15, true, true, 10)
) as v (category, name, description, base_price, prep_days, is_custom_quote, is_wedding, sort_order)
join public.categories c on c.name = v.category
where not exists (select 1 from public.products p where p.name = v.name);

insert into public.product_options (product_id, group_name, name, price_delta, sort_order)
select p.id, v.group_name, v.name, v.price_delta, v.sort_order
from (values
  ('شمعة معطّرة في كأس', 'العطر', 'الفانيليا', 0::bigint, 10),
  ('شمعة معطّرة في كأس', 'العطر', 'الياسمين', 0::bigint, 20),
  ('شمعة معطّرة في كأس', 'العطر', 'اللافندر', 0::bigint, 30),
  ('شمعة معطّرة في كأس', 'الحجم', 'عادي', 0::bigint, 10),
  ('شمعة معطّرة في كأس', 'الحجم', 'كبير', 500::bigint, 20),      -- TODO_CLIENT price delta
  ('Brume de Linge — رذاذ المفروشات', 'العطر', 'القطن الأبيض', 0::bigint, 10),
  ('Brume de Linge — رذاذ المفروشات', 'العطر', 'زهر البرتقال', 0::bigint, 20)
) as v (product, group_name, name, price_delta, sort_order)
join public.products p on p.name = v.product
where not exists (
  select 1 from public.product_options o
  where o.product_id = p.id and o.group_name = v.group_name and o.name = v.name
);

-- ---------------------------------------------------------------------------------------------
-- Wilayas and communes: SAMPLE ONLY (see the header for the full import)
-- ---------------------------------------------------------------------------------------------
insert into public.wilayas (code, name_ar, name_latin)
values
  (9, 'البليدة', 'Blida'),
  (16, 'الجزائر', 'Alger'),
  (25, 'قسنطينة', 'Constantine'),
  (31, 'وهران', 'Oran'),
  (35, 'بومرداس', 'Boumerdès')
on conflict (code) do nothing;

insert into public.communes (wilaya_code, name_ar, name_latin)
values
  (9, 'البليدة', 'Blida'),
  (9, 'بوفاريك', 'Boufarik'),
  (16, 'الجزائر الوسطى', 'Alger Centre'),
  (16, 'باب الوادي', 'Bab El Oued'),
  (16, 'القبة', 'Kouba'),
  (16, 'بئر مراد رايس', 'Bir Mourad Raïs'),
  (16, 'الشراقة', 'Chéraga'),
  (25, 'قسنطينة', 'Constantine'),
  (25, 'الخروب', 'El Khroub'),
  (31, 'وهران', 'Oran'),
  (31, 'بئر الجير', 'Bir El Djir'),
  (31, 'السانية', 'Es Senia'),
  (35, 'بومرداس', 'Boumerdès')
on conflict (wilaya_code, name_ar) do nothing;

-- ---------------------------------------------------------------------------------------------
-- Delivery: TODO_CLIENT (company names and every fee are placeholders set to 0)
-- ---------------------------------------------------------------------------------------------
insert into public.delivery_companies (name, is_default, sort_order, notes)
values ('TODO_CLIENT شركة التوصيل', true, 10, 'TODO_CLIENT: اسم الشركة وأسعارها')
on conflict (name) do nothing;

insert into public.delivery_rates (company_id, wilaya_code, home_fee, office_fee)
select dc.id, w.code, 0, 0                   -- TODO_CLIENT: real home / stop-desk fees
from public.delivery_companies dc
cross join public.wilayas w
where dc.name = 'TODO_CLIENT شركة التوصيل'
on conflict (company_id, wilaya_code) do nothing;

-- ---------------------------------------------------------------------------------------------
-- WhatsApp message templates. Variables: {name} {ref} {total} {balance} {date}
-- (copy to be reviewed by the client, see docs/NOTES.md)
-- ---------------------------------------------------------------------------------------------
insert into public.message_templates (key, name, body, sort_order)
values
  ('order_received', 'تأكيد استلام الطلبية',
   'مرحباً {name}، شكراً لطلبكِ من Mery''s LotuS. استلمنا طلبيتكِ رقم {ref} بمبلغ {total}، وسنتواصل معكِ قريباً لتأكيدها.', 10),
  ('deposit_request', 'طلب العربون',
   'مرحباً {name}، لتأكيد طلبيتكِ رقم {ref} (المجموع {total}) نرجو منكِ إرسال العربون مع صورة وصل الدفع في هذه المحادثة. شكراً لكِ.', 20),
  ('order_confirmed', 'تأكيد الطلبية',
   'مرحباً {name}، تم تأكيد طلبيتكِ رقم {ref}، وسنبدأ تحضيرها بعناية. الموعد المتوقع لجاهزيتها: {date}.', 30),
  ('order_ready', 'الطلبية جاهزة',
   'مرحباً {name}، طلبيتكِ رقم {ref} جاهزة. المبلغ المتبقي: {balance}. سنرسلها إليكِ قريباً.', 40),
  ('order_shipped', 'إرسال الطلبية',
   'مرحباً {name}، سلّمنا طلبيتكِ رقم {ref} لشركة التوصيل. المبلغ المتبقي عند الاستلام: {balance}.', 50),
  ('balance_reminder', 'تذكير بالمبلغ المتبقي',
   'مرحباً {name}، نذكّركِ بأن المبلغ المتبقي لطلبيتكِ رقم {ref} هو {balance}. شكراً لتفهمكِ.', 60),
  ('thank_you', 'شكر بعد الاستلام',
   'مرحباً {name}، نتمنى أن تنال طلبيتكِ رقم {ref} إعجابكِ. يسعدنا سماع رأيكِ، وشكراً لثقتكِ بـ Mery''s LotuS.', 70)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------------------------
-- Admins: none here. Create the user in Supabase Auth (dashboard, no public sign-up), then:
--   insert into public.admins (user_id, display_name)
--   select id, 'Mery' from auth.users where email = '<her email>';
-- ---------------------------------------------------------------------------------------------
