# Mery's LotuS — Product & Technical Brief (full delivery, not an MVP)

## 1. Goals
1. Mery knows at any time: money received, expenses, net profit, % split of income and expenses, number of orders by status.
2. Orders come in through a public form (link in Instagram bio) instead of DMs, and she manages/edits them freely.
3. She always knows "what do I have to make this week" (made-to-order, 10–15 days).

## 2. Users
- **Customer** (anonymous, on phone, usually inside Instagram in-app browser).
- **Admin** = Mery (+ one backup agency admin). No public sign-up.

## 3. Public order form (`/order`) — no account
3 steps with progress bar, sticky CTA, draft saved in localStorage:
1. **Products**: photo cards grouped by category; options (scent, color) as chips with price deltas; qty stepper.
   Products flagged `is_custom_quote` (custom bouquets, wedding favors) have no price → order becomes a quote request.
   Wedding favors ask: event date, guest count / quantity, theme notes, optional reference photo.
2. **Customer info**: full name, phone (Algerian mobile: normalize +213/00213 → 0, regex `^0[567][0-9]{8}$`), optional Instagram handle,
   wilaya → commune (searchable comboboxes, data from DB), delivery type: office (stop-desk) / home, address (home only), notes.
3. **Summary**: lines, delivery fee, total, required deposit (عربون) and how to pay it (CCP/BaridiMob info from settings),
   estimated ready date (today + product prep days, max across items), optional upload of deposit receipt.
   Submit → thank-you page with order reference (e.g. ML-2026-0042) and a WhatsApp button prefilled with the reference.
Anti-abuse: Cloudflare Turnstile, honeypot, rate limit (per IP + phone), idempotency key (no double submit).
If the shop is "closed for orders" (setting), the form shows a polite message.

## 4. Admin (`/admin`, mobile-first PWA, bottom tab bar)
Tabs: الرئيسية · الطلبيات · إضافة (+) · المالية · المزيد

### 4.1 Home (الرئيسية)
- Orders due this week (sorted by due date, wedding orders flagged, overdue in red).
- New orders awaiting confirmation (one tap: confirm / call / WhatsApp).
- KPI cards (current month, compare to last month): money received, expenses, net profit, outstanding balances.
- Today's workshops if any.

### 4.2 Orders (الطلبيات)
- Status tabs + search (name/phone/reference) + filters (date range, category, wedding, overdue).
- Cards (not tables) on mobile; table on desktop.
- Order detail: edit EVERYTHING (customer, items, qty, prices, discount, delivery fee, due date, notes, tracking number),
  add payments (deposit, COD, transfer, refund), upload photos, status change, audit history.
- Manual order creation by admin (orders from DMs / phone / expo).
- Statuses: `new` جديدة → `awaiting_deposit` بانتظار العربون → `confirmed` مؤكدة → `in_production` قيد التحضير
  → `ready` جاهزة → `shipped` عند شركة التوصيل → `delivered` مُسلّمة ; side: `cancelled` ملغاة, `returned` مرتجعة.
- Balance = total − sum(payments net of refunds); never shown negative (overpayment flagged).
- One-tap WhatsApp message templates (editable in settings) with variables {name} {ref} {total} {balance} {date}.

### 4.3 Products (المنتجات) — in "المزيد"
Categories (editable), products: name, description, photos, base price, prep days, active, is_custom_quote, options with price deltas, sort order.

### 4.4 Expenses (المصاريف)
Fields: date, category, amount, supplier (optional), note, receipt photo (optional), optional link to a workshop.
Default categories (editable): المواد الأولية، القوالب والأدوات، التغليف، التوصيل والمرتجعات، الإشهار، الورشات، أخرى.
Quick-add from the + tab. List with filters and monthly totals.

### 4.5 Finance (المالية)
Period picker (this month, last month, this year, custom).
**Definitions (cash basis — must match exactly):**
- Income (المداخيل) = sum of payments received in the period (deposits + COD + transfers + workshop payments) − refunds.
- Expenses (المصاريف) = sum of expenses dated in the period.
- Net profit (الربح الصافي) = Income − Expenses. Margin % = profit / income.
- Delivered sales (المبيعات المسلّمة) = sum of totals of orders delivered in the period (info KPI).
- Outstanding (المبالغ المتبقية) = sum of positive balances of open orders (not cancelled/returned/delivered-and-settled).
- Breakdowns: income by source (product category / workshops), income by payment method, expenses by category; monthly trend (12 months).
- No per-product cost in profit (raw materials are logged as expenses → avoid double counting).
Every KPI is tappable → list of the underlying records. Computed in SQL (views / RPC), never in the client.

### 4.6 Workshops (الورشات)
Sessions: title, date/time, place, seats, price per seat, notes. Bookings: name, phone, seats, payments (reuse payments table with `workshop_booking_id`).
Optional public booking page `/atelier/[id]` sharing the same anti-abuse pipeline. Remaining seats shown.

### 4.7 Customers (الزبونات)
Derived from orders by phone: total orders, total paid, last order, notes, blacklist flag (blocks form submissions politely).

### 4.8 Settings (الإعدادات)
Shop name, logo, WhatsApp number, deposit rules (percentage, minimum order value for mandatory deposit, always for wedding favors),
payment info text (CCP/BaridiMob — TODO_CLIENT), delivery companies + rates per wilaya (home/office), wilayas/communes data (editable),
orders open/closed toggle, message templates, admin users.

## 5. Data model (Postgres, all money bigint DZD)
admins, settings (single row), categories, products, product_options, product_images,
wilayas (code, name_ar), communes (wilaya_code, name_ar), delivery_companies, delivery_rates (company, wilaya, home, office),
customers (phone unique, name, instagram, notes, is_blacklisted),
orders (ref, customer_id, snapshot name/phone, wilaya, commune, address, delivery_type, company, tracking, status, is_quote,
        is_wedding, event_date, due_date, subtotal, delivery_fee, discount, total, deposit_required, notes, source: form|admin, idempotency_key),
order_items (order_id, product_id, name_snapshot, options_snapshot jsonb, qty, unit_price_snapshot, line_total),
payments (order_id NULL | workshop_booking_id NULL, kind: deposit|balance|full|refund, method: cash|ccp|baridimob|other, amount, received_at, note),
expense_categories, expenses, workshops, workshop_bookings, order_events (audit), rate_limits.
Storage buckets: product-images (public read), order-uploads (private; signed URLs for admin), receipts (private).
Note: verify the official current wilaya list and the delivery company lists before launch — data is editable in DB, not hard-coded.

## 6. Non-functional
Arabic RTL, mobile-first, LCP < 2s on 4G for /order, accessible (labels, contrast AA), PWA for admin,
Supabase keep-alive cron (Vercel Cron hitting /api/health which runs a cheap query) + weekly backup notes in README.
