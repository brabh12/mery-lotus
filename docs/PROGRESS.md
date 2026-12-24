# Progress

## 00 — Design context (done)
- Wrote `docs/PRODUCT.md` (impeccable init, no interview) and `docs/DESIGN.md` (tokens, Tailwind/shadcn CSS, type, components, status chips, charts, copy, assumptions).
- Contrast computed for 63 pairs: all pass except `--chart-2` (2.78:1), which requires a written figures list beside its chart. Chart sets passed the palette validator. Lint/build not run: no app yet.
- Open: all colors are unconfirmed against real packaging, no logo or photos; see `docs/NOTES.md`.

## 01 — Scaffold (done)
- Next.js 16.4.6 (App Router, TS strict, Tailwind v4, `src/`, `@/*`), shadcn nova preset on Radix (RTL), with all listed components plus `alert-dialog`, `checkbox`, `radio-group`, `field` (the `form` item is an empty stub here).
- Root layout `lang="ar" dir="rtl"`, IBM Plex Sans Arabic, Radix `Direction` RTL provider, Sonner toaster. DESIGN.md theme tokens loaded into `globals.css`; no dark mode; logical classes and 44px+ control heights applied.
- Supabase helpers (client, server, admin with `server-only`, middleware) and `src/proxy.ts` guarding `/admin`. `src/lib/format.ts` (formatDZD, formatNumber, formatDate in Africa/Algiers, normalizePhoneDZ, isValidPhoneDZ) and `<Money>`. `.env.example` with `TODO_CLIENT` values.
- `npm run lint` and `npm run build` pass; smoke-tested `/` → `/order`, `/admin` → `/login`.
- Open: `cacheComponents` kept from defaults (Suspense needed for runtime data); no `.env.local` yet, so auth pages need Supabase keys; focus ring and small controls to be fixed in task 11. See `docs/NOTES.md`.

## 02 — Database (done)
- 7 migrations in `supabase/migrations/`: schema (enums, 23 tables, money as bigint DZD), RLS on every table with `is_admin()` admin policies, order triggers (gapless `ML-YYYY-NNNN` refs, subtotal/total always recomputed, `order_events` audit of status/money/items/payments), public RPCs (`get_public_catalog`, `get_communes`, `get_delivery_quote`, `check_rate_limit`, `create_order` with DB-only pricing and idempotency), finance (`order_balances`, `finance_summary/breakdown/trend`), storage buckets and policies, explicit privileges (anon: 4 read RPCs only).
- `supabase/seed.sql` (categories, expense categories, settings, 7 Arabic templates, 3 `TODO_CLIENT` products, sample wilayas/communes plus a CSV import note, placeholder delivery company at 0).
- pgTAP tests in `supabase/tests/database/` (RLS, create_order ignores client prices, 20-order finance fixture checked by hand to the dinar): 162 assertions pass in PGlite through `npm run db:test`. No Docker or CLI here, so it is not yet verified on a real Supabase stack.
- Hand-written `src/lib/database.types.ts` (CLI format) wired into the Supabase clients, and `src/lib/rpc-types.ts` (JSON shapes and `ML_*` error codes). Lint and build pass.
- Open: run `supabase test db` on a real stack (task 12); concurrent double-submit untested; all assumptions and per-task follow-ups are in `docs/NOTES.md`.

## 03 — Auth + admin shell (done)
- `/login` (email + password, Arabic errors, no sign-up), `/access-denied`, and `requireAdmin()` re-checking `is_admin()` in the admin layout and every admin page; sign-out.
- Admin shell: bottom tab bar with "+" sheet, desktop sidebar, "المزيد" links, placeholder screens with empty states and skeletons for every section.
- PWA: manifest, lotus placeholder icons, Serwist worker (scope `/admin`, offline page, no data cached). Manifest scope is `/` so login stays inside the installed app.
- `npm run lint` and `npm run build` pass; flows checked in a browser against a fake Supabase server.
- Open: not verified on a real Supabase project or phone; logo and copy review are `TODO_CLIENT`. See `docs/NOTES.md`.

## 04 — Public order form (done)
- `/order`: 3-step RTL wizard (product cards and option sheet, details with searchable wilaya/commune, summary with deposit, receipt upload, ready date), saved draft, closed/empty/error states; `/order/success` with reference, summary, deposit instructions and WhatsApp.
- `submitOrder`: shared Zod schema (`src/lib/schemas/order.ts`) → honeypot → Turnstile → rate limits → `create_order` (service role) → signed uploads; prices come only from the database.
- `npm run lint`, `npm run build` and `npm run db:test` pass; flows checked in a browser against a fake Supabase backed by the real migrations.
- Open: not verified on real Supabase, a phone or Lighthouse; needs real catalog, fees, WhatsApp number, payment text and Turnstile keys (`TODO_CLIENT`). See `docs/NOTES.md`.

## 06 — Products, categories, settings, delivery (done)
- `/admin/products` (list, show/hide, reorder, create/edit with option groups, photo upload with client-side compression, delete) and `/admin/products/categories`.
- `/admin/settings`: identity and logo, order intake, deposit rules, payment info, delivery companies with inline per-wilaya rates and bulk price, wilayas/communes, message templates, admins with email invite, plus `/invite` to set a password.
- Reusable form and Server Action patterns for task 07 (`src/lib/admin/`, `src/lib/schemas/fields.ts`, `src/components/admin/forms/`); no database changes.
- `npm run lint`, `npm run build` and `npm run db:test` pass; flows checked in a browser against a fake Supabase backed by the real migrations.
- Open: not verified on real Supabase or a phone; invite needs the `/invite` redirect URL and SMTP in Supabase; `/order` does not show the logo yet. See `docs/NOTES.md`.

## 05 — Orders management (done)
- `/admin/orders`: status tabs with counts, search, filters (dates, category, wedding, overdue), cards / table, 20 per page; `/admin/orders/[id]`: status steps with optimistic change, cancel/return with kept or refunded deposit, customer (call, WhatsApp templates), lines, amounts, delivery, payments, photos, Arabic history, confirmation for delivered orders; `/admin/orders/new` manual order.
- New migration `20261129130000_admin_orders.sql` (list, create, line save/delete, close; prices and totals stay in the database); server actions re-check the admin and revalidate.
- `npm run lint`, `npm run build` and `npm run db:test` (210 assertions) pass; flows checked in a browser at 320/360/1280px against a fake Supabase backed by the real migrations.
- Open: not verified on real Supabase (PostgREST, storage) or a phone; Arabic copy needs review. See `docs/NOTES.md`.

## 07 — Expenses (done)
- `/admin/expenses`: month cards with totals, search, category and date filters (address bar), receipt and workshop badges, add/edit sheet with receipt upload (private bucket, opened through a signed-link redirect), delete with confirmation, and a "الفئات" sheet for expense categories (add, rename, switch off, reorder, delete when unused). `/admin/expenses/new` opens the add sheet from the "+" tab.
- Reuses the task 06 form, sheet, action and upload patterns; one shared export added (`countExpenses`); no migration.
- `npm run lint` and `npm run build` pass; not checked in a browser or on Supabase.
- Open: expense edits are not in `order_events` (its `order_id` is required); list stops at 500 rows; orphaned receipt uploads have no cleanup. See `docs/NOTES.md`.

## 10 — Customers (done)
- `/admin/customers`: list of customers derived from orders (name, phone, orders count, total paid, last order, blacklist flag), search by name or phone, four sorts, 20 per page; `/admin/customers/[id]`: call and WhatsApp buttons, orders with totals and balances, private notes, blacklist with reason (lifting asks for confirmation).
- No migration: reads `customers`, `orders` and `order_balances` under RLS and adds them up in the app (pages of 1000 rows). Reuses the task 05 and 06 patterns; one export added to `count.ts`.
- `npm run lint` and `npm run build` pass; not checked in a browser or on Supabase.
- Open: order detail does not link to the customer yet (orders route, left out on purpose); the list reads every row per request; copy needs client review. See `docs/NOTES.md`.

## 08 — Finance dashboard + Home KPIs (done)
- `/admin/finance`: period picker, ledger (income, expenses, net profit and margin, outstanding, delivered), income-by-source donut, expense bars, payment-method list, 6/12-month trend; record lists at `/admin/finance/{income,delivered,outstanding,profit}`.
- `/admin`: due this week, orders to confirm (confirm with undo, call, WhatsApp), today's workshops, month ledger compared with last month. Money comes only from the finance RPCs and `order_balances`; no migration.
- `npm run lint`, `npm run build` and `npm run db:test` (286 assertions) pass; checked in a browser at 320/360/1280px against a fake Supabase.
- Open: not verified on real Supabase or a phone; comparison shows last month's figure, not the difference; copy needs client review. See `docs/NOTES.md`.

## 09 — Workshops (done)
- `/admin/workshops`: upcoming and past lists with seats meter, add / edit / delete, workshop page with online-booking link, bookings (add, edit, cancel, restore, attendance) and payments / refunds; public `/atelier/[id]` with remaining seats, same anti-abuse pipeline as `/order`.
- New migration `20261129150000_workshops.sql` (`create_workshop_booking`, public read RPC, database-computed amounts, seat and refund limits, audit in `order_events`); workshop income verified under "الورشات" in `finance_breakdown`.
- `npm run lint`, `npm run build` and `npm run db:test` (286 assertions) pass; flows checked in a browser against a fake Supabase backed by the real migrations.
- Open: not verified on real Supabase, Turnstile or a phone; finance and home links still open the list, not the workshop; copy needs client review. See `docs/NOTES.md`.

## 11 — Design polish (done, with one open target)
- Ran impeccable critique / audit and finish review plus unslop and ui-ux-pro-max checks; fixed focus rings and focus return, touch targets, Arabic 404 / error pages, one feminine-friendly Arabic voice, order confirmation guards with undo, and 360px / desktop layout issues.
- Integration: workshop rows link to their workshop; the customer page lists workshop bookings and payments apart from orders; duplicated form, dialog, chip, search and pagination components merged. No migration changed (`seed.sql` copy only); `docs/DESIGN.md` updated.
- `npm run lint`, `npm run build` and `npm run db:test` (286 assertions) pass; checked in a browser against a fake Supabase, not on real Supabase or a phone.
- Open: `/order` Lighthouse mobile 87–89 with LCP 3.7–4.0 s simulated (2.4–2.9 s applied throttling), above the brief's 2 s; options and all assumptions in `docs/NOTES.md`. Arabic copy needs the client's review.

## 12 — QA and security gate (done, with before-launch items)
- Reviewed app, routes and database as attacker and accountant; results per item, fixes, risks and the triage of every earlier follow-up in `docs/QA_REPORT.md`; new `README.md` (setup, env, Supabase, Vercel Pro, crons, backups, handover checklist).
- New migration `20261129170000_qa_hardening.sql`: order refunds capped by the database (could go negative before), `expense_events` audit log, `storage_orphans()`; new test file `12_qa_hardening` (39 assertions). New `/api/health` (keep-alive) and `/api/cron/cleanup-uploads` with `vercel.json` crons; security headers; HMAC IP keys; per-IP limit 10; `.env.example` no longer git-ignored; unused shadcn components removed.
- `/order` catalog cached in the static shell (expired by admin edits, outages never cached): LCP 1.9 s on a 4G profile (was 2.1–2.2 s), still 3.9 s on Lighthouse's slow-4G default, which is bound by first-load bytes.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` and `npm run db:test` (325 assertions) pass; no secret in `.next/static` (sentinel build).
- Open: `scripts/db-concurrency.mjs` (concurrent idempotency, refs, seats, refunds, rate limit) is written and its logic checked, but not run on a real Postgres (none available here); real Supabase project, auth settings, storage, phone and PWA checks remain (QA report, "Before launch").

## 13 — Team audit and fixes on the real stack (done)
- Five parallel read-only audits (security, money, public flows + setup, admin queries against the real Supabase project, ponytail lean) in `docs/audit/1-5`; triage in `docs/audit/0-triage.md`; fixes by three file-owning teams plus a cleanup pass (`docs/audit/fix-*.md`).
- New migration `20261130090000_audit_fixes.sql` (quotes out of outstanding, deposit capped to the total, category changes audited, no order deletes for admins, default settings row, phone direction marks) + `13_audit_fixes` tests; app: one amount parser ("2500.00" was stored as 250000), invalid filter dates no longer crash, expense double submit, default delivery company switch, customer name sync, daily and per-workshop rate limits, login rate limit, neutral error copy, no-WhatsApp wording, no-delivery notice, README fixed for Supabase CLI 3.x (`--remote`), ~500 lines of duplicates and dead code removed.
- All ~100 admin queries accepted by the real PostgREST; anon probes of the real project refused on every table and private bucket.
- `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run db:test` (343 assertions) pass.
- Open: push the new migration to the real project; public sign-up still on in the dashboard; concurrency script still not run on a real Postgres; no browser or phone run. "Later" items listed in `docs/audit/0-triage.md`.

## 14 — Photo requests and the catalog switch (done)
- `/order`: a customer can send 1–3 photos of a product (Instagram screenshot or photo) with a description, alone or with catalog products; it becomes a quote line «طلب بالصورة» the owner prices later. With the catalog hidden the form opens on the photo step.
- Admin: settings → استقبال الطلبيات → two switches «عرض المنتجات» and «الطلب بالصورة» (never both off); order page shows the description, photos appear under «الصور والوصولات».
- New migration `20261201100000_photo_requests.sql` (flags, `orders.photo_request`, `request_photo` kind, `get_public_catalog` / `create_order` / `_order_result`), test file `14_photo_requests` (52 assertions), `src/lib/schemas/order.check.ts`.
- `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run db:test` (395 assertions) pass; browser QA at 360/1280px against a fake Supabase: 6 scenarios pass, its 4 bugs and the QA review's 5 findings fixed.
- All migrations on the real project and recorded in its migration history (repair, 2026-12-01). Open: pre-existing undo-under-sheet issue; copy needs client review. See `docs/NOTES.md` (Task 14).

## 15 — Original logo and decorated backdrop (done)
- Her logo redrawn as a vector from her card; used in the public header, admin sidebar, login, empty states, success animation, favicon and PWA icons, offline page.
- Marble, lotus sprays, pond scenes, heading sprigs (`public/brand`, built by `scripts/brand/build.mjs`) on `/order`, `/atelier`, login and 404; `docs/DESIGN.md` updated.
- Link preview image and Open Graph tags, canonical on `/order`, clearer title and description.
- Open: not checked on a real phone; follow-ups in `docs/NOTES.md` (Task 15).

## 16 — Full store, offers and the announcement ribbon (done locally, not deployed)
- Store pages: home, shop with search and filters, category, product, moderated reviews; `/order` is now cart → details → summary with coupon codes. Sitemap, robots, structured titles.
- Admin: `/admin/offers` (announcement ribbon, discounts, coupon codes), `/admin/reviews`, bundles, ready stock, «+» shortcuts.
- Migration `20261224120000_storefront.sql` (promotions, coupons, announcements, bundles, stock, reviews; every price computed in the database) and `16_storefront` tests.
- `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run db:test` (639 assertions) pass; independent money/security review and browser QA on a local fake backend.
- Open: nothing committed, migration not on the real project (apply it BEFORE the code). See `docs/NOTES.md` (Task 16).

### Task 16: QA pass after the migration (2026-12-24)
- The storefront migration is applied on the real database (checked read-only as `anon`); lint, tsc, build and the 639 database assertions pass.
- Fixed: a lost first tap after correcting a field in the order and booking forms. Blur validation moved the page between press and release; it now runs after the tap (`src/lib/after-tap.ts`).
- Fixed: the home page showed one product when only one was new. New pieces now lead the rest of the catalog until there are four of them.
- Fixed: "how to order" mentioned ready pieces when the store has none.
- Run on the demo database: search, cart, coupon, order, admin view, cancel (stock returned), announcement, workshop booking. Open: real phone, delivery fees, payment details.

## 17 — Product categories easier to find (done locally, not deployed)
- Add, edit, hide, reorder and delete already existed at `/admin/products/categories` (task 06). It now has its own entry, «فئات المنتجات», under «المزيد».
- An active category that the store does not list (no products, or all switched off) now says why.
- No database change. Delete rules unchanged: only a category without products, past orders or a discount.
