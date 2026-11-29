# Audit 2: money and data correctness

Date: 2026-11-29. Auditor role: accountant. Phase 1, audit only: no project file was changed except this
report. Scratch scenarios were run in PGlite (stub + all migrations + seed), outside the project:
`/private/tmp/claude-501/-Users-mac-Desktop-mery-lotus/3b51acb1-5c09-434f-8a82-b36b6e5f6b92/scratchpad/audit/`
(`run.mjs`, `s1.sql`, `s2.sql`). `npm run db:test`: 325 assertions pass.

**What this repo does:** A shop system for a handmade candle maker in Algeria. Customers order through
a public form, and the owner manages orders, payments (deposits, cash on delivery, refunds), workshops
and expenses on her phone. The database prices every order and computes the finance figures.
**Load assumed:** one shop, one or two admins, a few dozen orders a day at most.

The money core is in good shape. Totals, deposits and refund caps are enforced in the database. Every
finance figure matches its drill-down list. Month bounds use Africa/Algiers. The client price preview
uses the same rules as `create_order` (I compared them line by line, rounding included). The findings
below are the cases where two places disagree, or where a figure can be wrong.

## Must fix

1. **Unpriced quotes count as money owed** (`supabase/migrations/20261129120400_finance.sql:125`, used at `:188-191` and `src/lib/finance/queries.ts:164-174`)
   - **What this is:** "المبالغ المتبقية" (outstanding) adds up the balances of open orders. An open
     order is any order that is not cancelled or returned.
   - **Problem:** A quote request has no price yet. Its quote lines are 0, but the delivery fee is
     charged, so its total is just the fee. Proven: a public quote for a custom bouquet with office
     delivery 400 gives `total 400`, and `finance_summary.outstanding = 400, outstanding_count = 1`.
     The outstanding list shows "400 دج من أصل 400 دج" for this order. The order screen says
     "بعد التسعير" (price to come) and shows no balance. So the KPI and the order disagree.
   - **Fix:** In a new migration, `create or replace view public.order_balances` with
     `(o.status not in ('cancelled', 'returned') and not o.is_quote) as is_open`. Only finance reads
     `is_open`, so the KPI and its list both follow. Add one assertion to `03_finance`.
   - **If we skip it:** Once real delivery fees are entered (now 0, `TODO_CLIENT`), every open quote
     adds its fee to the home KPI. Wedding favours are quotes and stay open for months. 10 open
     quotes at 600 = 6,000 دج shown as owed that nobody owes.

## Should fix

2. **The required deposit can be larger than the order total** (`supabase/migrations/20261129130000_admin_orders.sql:560-570`, `src/app/admin/orders/actions.ts:214-223`, `admin_save_order_item` / `admin_delete_order_item`)
   - **What this is:** The deposit (عربون) is `ceil(subtotal × 30%)`, on the products only. The admin can
     add a discount and edit lines later.
   - **Problem:** Nothing compares the deposit with the total. Proven with a manual order: 5 candles =
     10,000, discount 8,000, home delivery 600 → total 2,600, `deposit_required` 3,000. Second case,
     proven: a form order of 3 × 2,000 gets a deposit of 1,800. The admin lowers it to 1 candle, so
     the total is 2,400 and the rule would give 600, but the deposit stays at 1,800. The status panel
     and the home "confirm" button say the deposit is missing until 3,000 (or 1,800) is paid. After
     that, the first order shows "دفع زائد 400".
   - **Fix:** In `admin_create_order`, after the rule:
     `v_deposit := least(v_deposit, greatest(v_subtotal + v_fee - v_discount, 0));`. In `saveAmounts`,
     refuse `deposit_required > subtotal + delivery_fee - discount`, the same way the discount is
     checked now. At the end of `admin_save_order_item` and `admin_delete_order_item`, add
     `update public.orders set deposit_required = total where id = p_order_id and deposit_required > total`.
     The `money_changed` event logs it. Do **not** clamp in `tg_orders_before_write`: `create_order`
     inserts the order before its lines, so the total is 0 or partial at that moment.
   - **If we skip it:** Mery asks a customer for a deposit that is larger than the whole order, or one
     based on the old quantity.

3. **The same typed amount gives a different number on order screens** (`src/lib/orders/text.ts:40-43` vs `src/lib/schemas/fields.ts:30-35`)
   - **What this is:** Two parsers turn typed text into dinars. `parseAmount` feeds every amount field
     on the order screens: payment, refund, discount, deposit, delivery fee, line price. `parseWholeNumber`
     feeds expenses, workshop payments, settings and products.
   - **Problem:** `parseAmount` deletes every character that is not a digit. Checked:
     `"2500.00"` → 250,000 and `"2 500,00 DA"` → 250,000 on order screens. The expense form refuses
     both with an error. `"-500"` becomes 500. A BaridiMob or CCP message shows amounts with ",00", so
     pasting one into a payment records 100 times the amount. The field shows `250000` without
     grouping, which is easy to miss on a phone.
   - **Fix:** In `parseAmount`, cut a trailing decimal part before stripping:
     `const digits = toWesternDigits(value).replace(/[.,]\d{1,2}\s*\D*$/, "").replace(/\D/g, "")`.
     `"1.500"` still gives 1,500, and typing key by key does not change.
   - **If we skip it:** One pasted payment of 250,000 instead of 2,500 inflates income, net profit, and
     the refund limit of that order.

4. **A new expense can be saved twice** (`src/app/admin/expenses/actions.ts:51-55`, `src/lib/schemas/expenses.ts:16`)
   - **What this is:** Every other money form picks its id in the browser once: payments, booking
     payments, order lines, bookings, and manual orders (idempotency key). A repeated submit then finds
     the first one and does not insert again.
   - **Problem:** A new expense is sent with `id: null` and inserted with a new id each time. Case: on a
     weak connection Mery saves a 12,000 expense. The row is saved, but the reply is lost, and she sees
     "تحققي من اتصال الإنترنت ثم أعيدي المحاولة". She taps again. Now there are two rows: expenses are
     24,000, and net profit is 12,000 too low.
   - **Fix:** Copy the `saveBooking` pattern. The sheet creates `crypto.randomUUID()` once and sends it
     with `is_new: true`. The action inserts with that id and treats error `23505` as already saved.
   - **If we skip it:** Duplicate expenses lower the profit silently until she notices them in the list.

## Nice to have

5. **Moving a line to another category leaves no trace in the history** (`supabase/migrations/20261129120200_order_triggers.sql:56-71`)
   - **What this is:** `_item_audit` is the snapshot that decides whether a line change is logged as
     `item_updated`.
   - **Problem:** The snapshot has no `category_id`. Proven: a free line of 1,000 moved from شموع to
     باقات wrote 0 new events. The income-by-source split of that order's payment of 3,400 changed to
     2,267 / 1,133, also for past months.
   - **Fix:** In a new migration, `create or replace function public._item_audit` with
     `'category_id', p.category_id` added.
   - **If we skip it:** Past "income by source" figures can change, and the order history does not
     show why.

I left out 3 smaller points: a discount stays larger than the lines after a line is removed (the total
silently stops at 0); changing the options of a saved line keeps the old price (a hint shows the list
price); the seeded `deposit_request` WhatsApp text does not state the deposit amount (there is no
`{deposit}` variable).

Checked and sound, no finding: `create_order` pricing, options and idempotency; deposit rounding (client
`estimateDeposit` = DB `(x + 99) / 100`); ready date (client = DB, wedding included); totals and
subtotal triggers; refund caps for orders and bookings (including delete or edit of a refunded
deposit); `admin_close_order` kept or refunded money and its `deposit_decision` event; income, refunds,
expenses, profit and margin against BRIEF §4.5; delivered sales and outstanding match their lists
(same filters, `shop_period_bounds`); the income list by method total; category split shares add up to
each payment; `_add_pct` sums to 100.0; the 12-month trend bounds; the period picker's 3,660-day cut matches
`_check_period`; seat caps, frozen seat price and `amount_due` recompute; `workshop_booking_balances` and
workshop income under "الورشات"; reference numbering by Algiers year; back-dated payments at 12:00
+01:00; `formatNumber` refuses non-integers and uses Western digits; customer totals add `paid_net` and
match finance income.

Verdict: healthy core. Fix 1 first (wrong KPI on the home screen), then 2, 3 and 4.

Not checked: real Postgres locks and concurrency (PGlite has one connection); PostgREST embedded selects
on a real Supabase project; the screens in a browser or on a phone (findings 2 to 4 were read from the
code and proven in the database or with a node check, not clicked); whether the service worker ever
replays a failed POST; product, settings and delivery-rate edit flows (they are not order money); the
public `/atelier` booking flow end to end.
