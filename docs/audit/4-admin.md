# Audit 4: admin app (phase 1, audit only)

Date: 2026-11-29. Scope: `src/app/admin/**`, `src/components/admin/**`,
`src/lib/{admin,orders,finance,home,customers,expenses,workshops}/**`,
`src/lib/schemas/{settings,catalog,expenses,workshops,customers,fields}.ts`,
`src/lib/database.types.ts` against `supabase/migrations`. No project file was changed except this report.

**What this repo does:** an Arabic, phone-first admin app (Next.js 16 + Supabase) where one shop owner
runs her handmade-goods business: orders, payments and refunds, products, workshops and bookings,
expenses, customers, finance. The public order form sends orders in; the admin screens read and edit them.
**Load assumed:** one or two admins on phones, tens to a few thousand orders per year.

## How it was checked

- **Real project, real PostgREST.** Every read the admin code makes was replayed as a raw `GET
  /rest/v1/...` with the service-role key (same select string, embeds, filters, order, range, count
  header). The read-only RPCs (`admin_list_orders`, `finance_summary`, `finance_breakdown`,
  `finance_trend`, `shop_period_bounds`) were called with the app's exact argument names. For write
  calls, the filter part (`.eq/.neq/.not.in/...`) was replayed as a GET to prove PostgREST parses it,
  and the write itself was reviewed by reading. No POST/PATCH/DELETE to tables, no write RPC, no storage
  write. Keys were loaded inside one shell command and never printed.
- **Schema vs types.** The project's OpenAPI document (`GET /rest/v1/`) was compared with
  `database.types.ts`: the column sets of all 27 tables and views match exactly, and the argument names
  of every RPC the admin calls (`admin_list_orders`, `admin_create_order`, `admin_save_order_item`,
  `admin_delete_order_item`, `admin_close_order`, `get_delivery_quote`, `get_communes`, the finance
  functions) match the calls in the code.
- **Storage.** `GET /storage/v1/bucket`: `product-images` public (5 MB, jpeg/png/webp/avif),
  `order-uploads` and `receipts` private (10 MB, images + PDF). This matches the migration, the upload
  type lists in the code and `next.config.ts` (`/storage/v1/object/public/product-images/**`).
- **Keys.** The project uses the new key format (`sb_publishable_…` / `sb_secret_…`). Requests that send
  the same key in `apikey` and `Authorization: Bearer` (what `upload-file.ts` does) are accepted by the
  gateway (all checks below used that form).
- `npx tsc --noEmit`: clean. `npm run db:test`: 325 assertions pass.
- Logic: read every admin action file, every query file, the order detail sections, home, finance,
  customers, workshops, expenses and settings pages.

**Result of the real-stack check: about 100 request shapes checked, 0 rejected.** No PGRST200 (missing
relationship), PGRST201 (ambiguous embed), 42703 (unknown column) or 400 parse error. The only non-200
answers were the expected `416 PGRST103` for a finance page past the last row, which
`finance/queries.ts:69-79` already handles.

## Must fix

None found in this area. The embedded selects, `.or()` / `.ilike` / `.in` / date filters, count
options, `.single()` / `.maybeSingle()` uses and RPC argument names all work against the real
PostgREST.

## Should fix

1. **A failed company save can leave the shop with no default delivery company** (`src/app/admin/settings/delivery/actions.ts:17-33`)
   - **What this is:** saving a company marked "default" first clears `is_default` on every other
     company, then inserts or updates the company.
   - **Problem:** the two writes are separate. If the second one fails, the first one stays. Case: the
     owner adds a company named like an existing one and ticks "default". The insert fails with 23505
     and she sees "توجد شركة بهذا الاسم.", but the old default company is no longer default.
     `_delivery_rate()` then picks the first active company by `sort_order`, so with two or more companies
     new orders can get another company and its fee. Nothing on screen says so.
   - **Fix:** write the row first with `is_default: false`, then clear the other default, then set this
     one to `true`. Each failure then leaves the old default in place. Or move the three steps into one
     small SQL function.
   - **If we skip it:** the default company changes quietly after an error, and the public form can quote
     the wrong company's fee until someone notices.

2. **Editing the customer on an order never updates the customer record** (`src/app/admin/orders/actions.ts:151-178`, `src/lib/customers/queries.ts:116` and `:214`, `create_order` in `..._public_rpcs.sql:605-611`)
   - **What this is:** customers are rows keyed by phone. The name is written once, at the first order,
     and `create_order` keeps it ("an existing admin-curated name is kept"). The customer screens show
     `customers.name` first.
   - **Problem:** no screen edits `customers.name`. `saveCustomer` only updates the order. Case: a
     customer first orders as "مريم". The owner corrects it to "مريم بن علي" on the order. Her الزبونات
     list and her customer page still say "مريم", for good. Second case: the owner fixes a mistyped phone
     on an order. The order moves to a new customer row, and the old row (wrong number, 0 orders) stays in
     the list and cannot be removed from the app.
   - **Fix:** in `saveCustomer`, when the phone is unchanged and the order has a `customer_id`, also run
     `update customers set name, instagram where id = customer_id`. That is the "curated" name the RPC
     already respects. For the ghost row, filter `orderCount === 0 && !isBlacklisted` out of
     `loadCustomers` (one line).
   - **If we skip it:** customer names stay wrong after a correction, and typos in phone numbers leave
     empty customers in the list.

## Nice to have

3. **The admin commune picker only lists active communes of active wilayas** (`src/components/admin/orders/delivery-fields.tsx:7,36` uses `fetchCommunes` from `src/app/order/actions.ts:166`, which calls the public `get_communes`)
   - **What this is:** the order and new-order forms load communes through the public RPC, which hides
     switched-off wilayas and communes. The wilaya list itself (`loadDeliveryChoices`) shows all wilayas.
   - **Problem:** `admin_create_order` and `saveDelivery` accept any existing commune, active or not, but
     the UI cannot offer one. Case: the owner switches off a wilaya on the public form, then takes a phone
     order there. The commune field disappears. An old order in a switched-off commune shows "اختاري
     البلدية" in its edit sheet (the stored value is kept on save, so nothing is lost).
   - **Fix:** a small admin action that reads `communes` of the wilaya with the admin client (all of
     them, ordered by name), used by `DeliveryFields`.
   - **If we skip it:** small confusion on manual orders outside the public delivery area.

4. **Photo and receipt links on an open order page stop working after an hour** (`src/lib/orders/queries.ts:149-153`)
   - **What this is:** the page signs every attachment URL for 60 minutes when it renders.
   - **Problem:** the admin is an installed PWA that stays open. Case: the owner opens an order, comes
     back two hours later and taps the deposit receipt. Storage answers with an "expired" error page.
   - **Fix:** link each file through a route handler that signs on click, the same pattern as
     `src/app/admin/expenses/receipt/[id]/route.ts`.
   - **If we skip it:** she has to pull to refresh before opening a file on a page left open.

5. **Order lines on the home "due this week" list come in no fixed order** (`src/lib/home/queries.ts:24`)
   - **What this is:** `order_items(name_snapshot, qty)` is embedded without an order.
   - **Problem:** real PostgREST returns embedded rows in storage order. After a line is edited, it can
     jump position on the home card while the order page shows `sort_order`.
   - **Fix:** add `.order("sort_order", { referencedTable: "order_items" })`.
   - **If we skip it:** only the order of item names on a card changes.

6. **Order actions show "check your internet" for database refusals** (`src/app/admin/orders/actions.ts:40-44`, `src/lib/orders/errors.ts:38-41`)
   - **What this is:** any database error that is not an `ML_*` code becomes `unavailable`:
     "تعذّر الحفظ. تحققي من اتصال الإنترنت".
   - **Problem:** case: a delivery company is deleted in another tab while an order's delivery sheet is
     open. Saving fails with 23503 (foreign key), and the owner is told to check her connection, so she
     retries the same failing save.
   - **Fix:** map 23503 / 23514 to a "refresh the page and check the fields" message in
     `databaseFailure`, the way `adminAction` already does with `DEFAULT_DB_MESSAGES`.
   - **If we skip it:** rare, but the message sends her the wrong way.

7. **Two reads on the order page drop their errors** (`src/lib/orders/queries.ts:121-123`, `src/app/admin/orders/[id]/page.tsx:41`)
   - **What this is:** the customer's `is_blacklisted` and the settings `deposit_percent` are read without
     checking `error`.
   - **Problem:** case: a short network failure on the customers read. The order of a blacklisted
     customer shows without the "blacklisted" badge, and nothing says the read failed.
   - **Fix:** pass both through `check()` like the other reads, so the page shows the retry screen.
   - **If we skip it:** a warning can be missing for one page load.

8. **Month totals on the expense list are partial when the list is cut at 500** (`src/components/admin/expenses/expenses-page.tsx:56-66`, `src/lib/expenses/filters.ts:2`)
   - **What this is:** the list reads the newest 500 expenses and adds up each month in the browser.
   - **Problem:** case: a year filter with 600 expenses. The oldest month shown has only some of its rows,
     so its header total is too low. The banner says the list is cut, but not that this month's sum is
     incomplete.
   - **Fix:** leave out the header total of the last (partial) month when `truncated` is true, or read
     the month sums with one grouped query.
   - **If we skip it:** misleading only past 500 expenses in one filter.

9. **Lean: small duplicated helpers** (`src/lib/schemas/workshops.ts:19` and `src/lib/schemas/expenses.ts:10`; `UUID` regex in `src/app/admin/orders/[id]/page.tsx:29`, `src/app/admin/workshops/[id]/page.tsx:10`, `src/lib/orders/filters.ts:34`, `src/lib/expenses/filters.ts:16`, plus two outside this area)
   - **What this is:** `isCalendarDate` is copied word for word in two schema files. The same UUID regex is
     defined six times, while other pages use `z.guid()`.
   - **Problem:** copies drift. `MAX_AMOUNT` already did: 100,000,000 in `schemas/fields.ts` and
     999,999,999 in `orders/schemas.ts`, so an order discount can be ten times larger than any price the
     catalog accepts.
   - **Fix:** export `isCalendarDate` once from `schemas/fields.ts`, use `z.guid().safeParse` (or one
     exported regex) everywhere, and keep one `MAX_AMOUNT`.
   - **If we skip it:** no bug today. About 20 lines could go.

Checked and found sound (no finding): `requireAdmin` / `adminAction` / `orderAction` on all 68 admin
actions and on every admin page (workshops and expenses via their page components); `.select()` after
every update and delete whose missing row matters (PGRST116 → "not found" message); upsert targets
(`customers.phone`, `order_attachments.storage_path`, `delivery_rates (company_id, wilaya_code)`,
`communes (wilaya_code, name_ar)`, `admins.user_id`, primary key for `product_options`) all match a
unique index; enum values in schemas match the database enums; pagination maths (orders offset, finance
`range`, customers `slice`) has no off-by-one; `PGRST103` past the last finance page is handled; every
audit trigger is `security definer` (admins have no INSERT on `order_events`); revalidation is enough,
because a Server Action's `revalidatePath` refreshes every visited page in this Next version
(`node_modules/next/dist/docs/.../revalidatePath.md`, line 19) and catalog edits expire the
`public-catalog` tag.

## Queries checked against the real project

Service-role GETs and read-only RPCs on the owner's project (migrations and seed applied, one test order
`ML-2026-0001`). "200" means PostgREST accepted the exact request shape. Many tables are empty, but
relationships, columns and filters are resolved before rows are read, so an empty 200 still proves the
shape.

| Area | Request (as the code builds it) | Result |
|---|---|---|
| Orders list | `rpc/admin_list_orders` with all ten `p_*` arguments (no filter; all filters at once; phone search; reference search) | 200 ×4 |
| Order choices | `categories?select=id,name&order=sort_order,name` | 200 |
| | `products?select=id,name,category_id,base_price,is_custom_quote,is_wedding,is_active` | 200 |
| | `product_options?select=id,product_id,group_name,name,price_delta,is_active` | 200 |
| | `wilayas?select=code,name_ar`; `delivery_companies?select=id,name,is_default,is_active` | 200 ×2 |
| | `message_templates?select=id,name,body&is_active=eq.true` | 200 |
| Order detail | `orders?select=*&id=eq.…` (maybeSingle) | 200 |
| | `order_items`, `payments` (order received_at.desc), `order_attachments`, `order_events` by `order_id` | 200 ×4 |
| | `order_balances?select=*&order_id=eq.…` with object Accept header (`.single()`) | 200 |
| | `customers?select=is_blacklisted`; `admins?select=user_id,display_name`; `communes?select=id,name_ar&id=in.(…)`; `settings?select=deposit_percent` | 200 ×4 |
| Order actions (reads) | `orders?select=status,subtotal,delivery_fee,discount,customer_phone,wilaya_code`; `payments?id=eq&order_id=eq`; `order_balances?select=paid_net`; `customers?select=id&phone=eq`; `communes?id=eq&wilaya_code=eq` | 200 ×5 |
| Order actions (write filters as GET) | `orders?id=eq&status=eq` (status guard); `order_attachments?id=eq&order_id=eq` | 200 ×2 |
| Finance | `rpc/finance_summary`, `rpc/finance_breakdown` (month and year), `rpc/finance_trend {p_months:12}`, `rpc/shop_period_bounds` (month and one day) | 200 ×7 |
| | `categories?select=id` | 200 |
| | `payments?select=id,kind,method,amount,received_at,order_id,orders(ref,customer_name),workshop_bookings(name,workshop_id,workshops(title))` + `received_at` gte/lt + `count=exact`, page 1 | 200 |
| | same with `method=eq.cash`, page 2 | 416 PGRST103 (expected, handled) |
| | `orders?select=id,ref,customer_name,total,delivered_at&status=eq.delivered` + `delivered_at` gte/lt, pages 1 and 2 | 200, 416 PGRST103 (handled) |
| | `order_balances?select=order_id,ref,status,total,balance&is_open=eq.true&balance=gt.0`; `orders?select=id,customer_name&id=in.(…)` | 200 ×2 |
| Home | `orders?select=…,order_items(name_snapshot,qty)&status=in.(…)&due_date=lte…` + count | 200 |
| | `orders?select=…&status=in.(new,awaiting_deposit)` + count; `message_templates?key=in.(…)&is_active=eq.true`; `order_balances?order_id=in.(…)` | 200 ×3 |
| | `workshops?select=id,title,starts_at,place,seats,workshop_bookings(seats,is_cancelled)` + `starts_at` gte/lt | 200 |
| Workshops | `workshops?select=*` upcoming and past (gte/lt, order, limit 100) | 200 ×2 |
| | `workshop_stats?workshop_id=in.(…)`; `workshops?id=eq`; `workshop_stats?workshop_id=eq` | 200 ×3 |
| | `workshop_bookings?select=*,payments(*),customers(is_blacklisted)&workshop_id=eq` | 200 |
| | `workshop_booking_balances?workshop_id=eq` | 200 |
| | write filters: `workshop_bookings?id=eq&workshop_id=eq`; `payments?id=eq&workshop_booking_id=eq` | 200 ×2 |
| Customers | `customers`, `orders`, `order_balances` read in 1000-row ranges (pages 1 and 2) | 200 ×4 |
| | detail: `customers?select=id,phone,…`; `orders?customer_id=eq`; `order_balances?customer_id=eq` | 200 ×3 |
| | `workshop_bookings?select=…,workshops(title,starts_at),payments(…)&or=(customer_id.eq.…,phone.eq.…)` | 200 |
| | `workshop_booking_balances?booking_id=in.(…)` | 200 |
| Settings | six `HEAD … count=exact` (companies, priced rates with `or=(home_fee.gt.0,office_fee.gt.0)`, wilayas, communes, templates, admins) | 200 ×6 |
| | `settings?select=*`; `settings?select=logo_path&id=eq.true` | 200 ×2 |
| | `wilayas?select=code,name_ar,name_latin,is_active,communes(count)` | 200 |
| | `wilayas?code=eq`; `communes?wilaya_code=eq&order=name_ar` | 200 ×2 |
| | `delivery_companies?select=id,name,is_active,is_default,delivery_rates(count)`; `delivery_companies?select=*,delivery_rates(*)&id=eq` | 200 ×2 |
| | `wilayas?select=code,name_ar,is_active`; `message_templates?select=id,key,name,body,is_active`; `admins?select=user_id,display_name,created_at` | 200 ×3 |
| | action reads: `message_templates?select=key&id=eq`; `orders` head counts by `delivery_company_id`, `wilaya_code`, `commune_id`; `admins?user_id=eq` | 200 ×5 |
| | write filters: `delivery_companies?is_default=eq.true&id=neq.…` | 200 |
| Products | `categories?select=id,name,is_active`; `products?select=…,product_images(storage_path,sort_order,created_at)` | 200 ×2 |
| | `products?select=*,product_options(*),product_images(id,storage_path,sort_order,created_at)&id=eq` | 200 |
| | `product_options?select=group_name`; `categories?select=id,name,description,is_active,products(count)`; `settings?select=default_prep_days` | 200 ×3 |
| | action reads: head counts (`products` and `order_items` by `category_id`, `order_items` by `product_id`, `product_images` by `product_id`); `product_images?select=storage_path`; `products?select=category_id` / `id`; `product_options?select=id&product_id=eq`; next sort order (with and without parent) | 200 ×10 |
| | write filter: `product_options?product_id=eq&id=not.in.(…)` | 200 |
| Expenses | `expenses?select=…,expense_categories(name),workshops(title)` with no filter and with category + date filters | 200 ×2 |
| | `or=(supplier.ilike.%…%,note.ilike.%…%)` with Arabic, space, dot and dash in the term | 200 |
| | `expense_categories?select=id,name,is_active,expenses(count)`; `workshops?select=id,title&limit=100`; `expenses?select=amount` month range; `expenses?select=receipt_path&id=eq` | 200 ×4 |
| | action read: `expenses` head count by `category_id` | 200 |
| Schema | OpenAPI: 27 table/view column sets vs `database.types.ts`; RPC argument names | all match |

Total: about 100 request shapes, 0 rejected (2 expected `416 PGRST103`, handled by the code).

Verdict: healthy. The real-stack fear did not come true: every admin query works on the real PostgREST.
Fix 1 and 2 first.

Lean: -20 lines possible (finding 9).

Not checked:
- Queries as the signed-in admin (`authenticated` role with RLS and grants). There is no admin password
  here, so every check ran as the service role, which bypasses RLS. The migrations grant what each query
  needs, and pgTAP covers it in PGlite, but it has not run on the hosted project.
- Every write (insert, update, upsert, delete, write RPCs) on the real project, by rule. They were
  reviewed by reading and their filters replayed as GETs.
- Storage calls (`createSignedUploadUrl`, `list`, `remove`, `createSignedUrls`). They are POST or DELETE
  on the Storage API, so they were not sent. Only the bucket settings were read.
- The project's "Max rows" setting. `readAll` in `customers/queries.ts` stops when a page has fewer than
  1000 rows, so a lower setting in the dashboard would cut the customer list without an error. The
  tables are too small here to observe the cap.
- Invitation e-mail flow and `/invite` (outside this area, needs SMTP and redirect URLs).
- Any browser or phone run (`npm run dev` / `build` not run, by rule), and Safari parsing of PostgREST's
  six-digit fractional timestamps in `formatDate` (`Date.parse`).
- Data on the project, not code: the seeded delivery company is still `TODO_CLIENT` with fee 0 in all
  5 seeded wilayas, so live orders get free delivery until the owner sets real rates.
