# QA and security report (task 12)

Date: 2026-11-29. Scope: the whole app (`src/`), the database (`supabase/migrations`, `seed.sql`,
`tests/`), build and deploy configuration. The review was done as an attacker (anon visitor, signed-in
non-admin, tampering browser, double submit) and as an accountant (every dinar from payment to KPI).

**Verdict: ready for a staging deployment, not yet for launch.** Every check that can run on this
machine passes. Three things still need a real Supabase project before launch (see
[Before launch](#before-launch)): the pgTAP suite and the concurrency script on a real Postgres, the
storage and auth settings on the hosted project, and a run on a real phone.

How it was checked: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run db:test` (325 pgTAP
assertions in PGlite on a Supabase stand-in), a production build with sentinel secrets grepped in
`.next/`, a plumbing run of the new concurrency script, and Lighthouse 12.8.2 on a local production build
with a fake Supabase (the real migrations and seed in PGlite, 120 ms delay per call).

## Results per item

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1a | anon cannot read or write any table, view or sequence | **Pass** | `01_rls_privileges`: catalog-wide check of every relation and sequence; only 5 read RPCs are executable by anon |
| 1b | signed-in non-admin cannot read or write anything | **Pass** | `01`, `04`, `09`, `12`: 0 rows from every table and view, writes refused, admin RPCs raise `ML_FORBIDDEN` |
| 1c | private buckets closed to anon and non-admins | **Pass** (stub) | `01`, `12`: no read, no upload to `order-uploads` / `receipts` / `product-images`. Re-check on the hosted project |
| 1d | no service key in the client bundle | **Pass** | Build with sentinel values: service key, Turnstile secret and cron secret found in 0 files of `.next/static` and 0 prerendered pages. Only the public anon key is in the bundle (expected) |
| 2a | every admin Server Action re-checks the admin | **Pass** | 68 actions in 10 files. 53 go through `adminAction()`, 13 through `orderAction()`, 2 call `requireAdmin()` first. The database refuses non-admins again (RLS, `_assert_is_admin`) |
| 2b | no route leaks data | **Pass** | Route handlers: `/admin/expenses/receipt/[id]` (requireAdmin + RLS, 5-minute signed link), `/api/health` and `/api/cron/cleanup-uploads` (new, `CRON_SECRET` required, answer counts only; checked at runtime against a fake backend: 401 without or with a wrong secret, health ok, dry run lists only files older than 2 days, the run deletes them with the service key, a second run finds none). Public Server Actions (`submitOrder`, `confirmUploads`, `fetchCommunes`, `fetchDeliveryQuote`, `submitBooking`) return no customer data; the success page needs the httpOnly order cookie |
| 3a | price tampering impossible | **Pass** | `create_order` and `create_workshop_booking` read ids and quantities only; `02_create_order` sends forged prices, totals, fees and statuses and checks they are ignored |
| 3b | idempotency, sequential | **Pass** | Same key returns the same order / booking (`02`, `09`); unique indexes on both `idempotency_key` columns (`12`) |
| 3c | idempotency and seat limits **under concurrency** | **Open: not run on a real server** | `scripts/db-concurrency.mjs` written (12 sessions with one key, 12 distinct keys, booking with one key, 8 people for 3 seats, two refunds at once, 20 rate-limit hits). Its logic passed on a stand-in that serialises transactions; the four "sessions were really blocked" checks need real Postgres locks. No Postgres server or Docker is available here and installing one was not permitted. Run it before launch (README) |
| 3d | rate limits | **Pass** | Fixed-window upsert (one row lock per key); `02` tests it; the concurrency script checks exactly `max` of 20 parallel hits pass |
| 3e | double submit | **Pass** | Browser guard (`busy` ref, one key per draft) plus database idempotency; admin forms reuse browser-chosen ids (payments, lines, bookings) |
| 4a | money is integer only | **Pass** | Every money column is `bigint` with range checks; `formatNumber` throws on non-integers; the only client arithmetic is display-only (deposit suggestion with `Math.ceil` on integers) |
| 4b | finance RPCs match a hand-calculated fixture to the dinar | **Pass** | `03_finance`: 20 orders across Jan–Mar 2025, income, refunds, expenses, profit, margin, delivered, outstanding, category split with largest-remainder rounding, method split, 12-month trend |
| 4c | cancellations, refunds, returns per BRIEF | **Pass after fix** | Cancel / return with kept or refunded deposit (`04`), refunds counted in the month they are paid back, returned orders leave outstanding. **Fixed:** refunds of an order were not capped by the database (F1) |
| 4d | percentages sum to 100 | **Pass** | `_add_pct` largest remainder; `03` checks sums of 100.0 and `null` when a share is negative |
| 5 | Africa/Algiers month boundaries | **Pass** | `03` places payments, deliveries and orders at 23:59 / 00:30 local around month ends; drill-down lists use `shop_period_bounds`; app dates use `formatDate` / `shopToday` in the shop zone. Algeria has no DST, so the fixed `+01:00` used for back-dated payments is correct |
| 6 | build, lint, type check | **Pass** | `npm run lint`, `npx tsc --noEmit`, `npm run build` clean; `npm run db:test` 325 assertions |
| + | `/order` LCP < 2 s on 4G | **Pass on 4G, fail on Lighthouse's "slow 4G" default** | See [Performance](#order-performance) |

## Findings and fixes

New migration `supabase/migrations/20261129170000_qa_hardening.sql` (no applied migration was edited) and
new test file `supabase/tests/database/12_qa_hardening.test.sql` (39 assertions).

| Id | Severity | Finding | Fix |
|----|----------|---------|-----|
| F1 | High (money) | Order refunds were limited only by `admin_close_order` and by a read-then-write check in the `addPayment` action. Two refunds sent together, a direct table write, or deleting / lowering a deposit that had already been refunded could leave an order with negative paid money, and the shop's income too low. Workshop bookings already had a database rule | Trigger `order_payments_guard` + `_assert_order_refunds`: after any payment change on an order it locks the order row and refuses `ML_REFUND_TOO_HIGH` when refunds exceed payments. The order screen explains a refused payment deletion ("احذفي الاسترجاع أولاً") |
| F2 | Medium (BRIEF §6) | No keep-alive: `CRON_SECRET` was in `.env.example` but there was no `/api/health` route and no Vercel cron, so a free Supabase project would pause after a week without orders | `src/app/api/health/route.ts` (one cheap query with the service role, `{ ok }` only), `vercel.json` cron daily at 06:00 UTC, `src/lib/cron.ts` (constant-time bearer check; refuses everything while the secret is unset) |
| F3 | Medium (audit) | Expense create / edit / delete was not logged (BRIEF: every money-affecting edit is audited) | `expense_events` table written by trigger, admin read-only, no foreign key so history outlives a deleted expense; existing expenses get a starting `created` event |
| F4 | Low (storage, privacy) | Files uploaded but never recorded (signed upload then failure, deleted orders / products, replaced logos and receipts whose removal failed) stayed in the buckets forever | `storage_orphans()` (service role only; known folders only; older than 2 days) and `/api/cron/cleanup-uploads` (weekly cron, `?dry=1` to list), deleting through the Storage API |
| F5 | Low (privacy) | Rate-limit keys stored a plain SHA-256 of the IP; IPv4 has only 2^32 values, so it is reversible | HMAC-SHA-256 keyed with a server secret (`src/lib/anti-abuse.ts`) |
| F6 | Low (abuse vs. honest customers) | 5 orders / bookings per hour per IP: Algerian mobile carriers put many phones behind one address, and refused attempts count | Raised to 10 per IP per hour; per-phone limit unchanged (3) |
| F7 | Low (web) | No clickjacking protection on the admin; `X-Powered-By` header sent | `next.config.ts`: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; `poweredByHeader: false` |
| F8 | Low (repo) | `.gitignore` had `.env*`, which also ignored `.env.example` | `!.env.example` added; the file documents `CRON_SECRET` and `DATABASE_URL` |
| F9 | Perf | `/order` read the catalog from the database on every request before the products could stream | Catalog cached in the static shell (see below) |
| F10 | Hygiene | 10 unused shadcn components | Removed from `src/components/ui/` (their npm packages stay; nothing imports them) |

Checked and found sound (no change): advisory-lock + unique-index idempotency; gapless references under a
row lock; seat capacity under a row lock; immutable `ref`, `idempotency_key`, `created_at`; totals always
recomputed by triggers; `order_events` and `expense_events` not writable by admins; every security
definer function pins `search_path = ''`; storage policies require `is_admin()`; invitation flow checks the
admin before the service role is used and refuses accounts not created by invitation; links built from customer text use fixed prefixes and `encodeURIComponent`; no
`dangerouslySetInnerHTML` outside shadcn's chart style tag.

## /order performance

Lighthouse 12.8.2, mobile, local production build, fake Supabase (real migrations and seed, 120 ms per
call, no product photos), 3 runs each.

| Build | Throttling | Score | FCP | LCP | Server time |
|-------|-----------|-------|-----|-----|-------------|
| Before (catalog per request) | Lighthouse default "slow 4G" (1.6 Mbps, 150 ms RTT, 4× CPU) | 87–89 | 1.4–1.8 s | 3.7–3.9 s | ~0.32 s full response |
| After (cached catalog) | same | 86–87 | 1.2 s | 3.9 s | ~0.05 s full response |
| Before | "4G" (9 Mbps, 170 ms RTT, 4× CPU) | 97–98 | 1.4 s | 2.1–2.2 s | |
| After | "4G" | 98–99 | 1.2 s | **1.9 s** | |

What decides the number: the page paints at about 0.4 s unthrottled (FCP = LCP, the step heading). Lighthouse's
simulated LCP counts every request started before that paint: about 240 KB of JavaScript (React and Next
alone are about 105 KB), 150 KB of fonts (IBM Plex Sans Arabic, 3 weights × Arabic + Latin) and 28 KB of CSS.
On 1.6 Mbps that is about 3.7 s whatever the server does, so the "slow 4G" figure only moves by shipping
fewer bytes. On 4G (the BRIEF's wording) the target is met.

**Implemented** (low risk, real-world gain): `/order` reads the catalog through `getCachedCatalog()`
(`"use cache"`, revalidate 5 min, expire 1 h, tag `public-catalog`). The page is prerendered with its
products and served from the CDN with no function cold start and no database call on the critical path,
which the local test (15 ms server) understates. Safeguards:
- admin actions under `/admin/products` and `/admin/settings` expire the tag at once (`updateTag`), so a
  price change or "orders closed" shows on the next visit;
- a failed read returns `null` with a zero cache life: an outage is never cached. Checked: built while the
  backend was down, the page showed the retry notice, then the products as soon as the backend came back;
- the browser corrects a cached "today" around midnight (`useShopToday`), and `create_order` re-checks
  every price, fee and date anyway.

Not implemented: fewer font weights or files (the design specifies 400/500/600), `experimental.inlineCss`
(no gain under simulation, experimental), lazy-loading steps 2–3 (about 20–30 KB, little effect).
Recommendation: measure on the Vercel deployment with real product photos and a real phone; if the "slow 4G"
figure matters, the next step is a lighter font setup (Arabic subset only, digits from the system font),
which is a design decision.

## Before launch

Each of these needs the client's Supabase project, Vercel account or a phone. Steps are in `README.md`.
1. `supabase db reset && supabase test db` on a local stack or a staging project (expect 325 assertions),
   then `DATABASE_URL=… npm run db:concurrency` against the same local database (expect all checks `ok`,
   including the four "blocked" checks).
2. Hosted project: public sign-up **off**, `<site>/invite` in redirect URLs, custom SMTP, then a real
   invitation; storage upload from the order form (CORS, signed URL) and opening a receipt.
3. Repeat the order, payment, refund, workshop and expense flows on the deployment; anon / non-admin probe
   with the anon key (`curl …/rest/v1/orders` must answer 401/permission denied).
4. One order from the Instagram in-app browser.
5. Install the admin PWA on iPhone and Android; check toast position and sheets.
6. Lighthouse on the deployment with real photos.

## Remaining risks

| Risk | Likelihood / impact | Recommendation |
|------|---------------------|----------------|
| **No captcha on `/order` and `/atelier`** (Turnstile removed at the owner's request after this review). A script that changes its IP and phone number for each request can still send fake orders; the honeypot only stops simple bots | Medium / medium | Watch the orders list after launch. If fake orders appear: lower the per-IP limit, block the phones (blacklist), or add a captcha back (see `docs/NOTES.md`) |
| Database verified only in PGlite with a Supabase stand-in; concurrency not run on a real server | Medium / high | Item 1 above, before launch |
| No full Content-Security-Policy (only `frame-ancestors`) | Low / medium | Add a nonce-based CSP once the Supabase host is final |
| Admin accounts protected by password only (Supabase Auth limits) | Low / high | Strong password, enable leaked-password protection and, if available on the plan, MFA |
| `clientIp()` trusts `x-real-ip` / `x-forwarded-for` | Low / low | Correct on Vercel only; change it if hosted elsewhere |
| Customer list and its totals are added up in server code from up to 1000-row pages | Low / low | Move to a SQL view or RPC past a few thousand orders |
| Expense list stops at 500 rows | Low / low | Add paging or a yearly view when needed |
| `expense_events` and booking events have no screen yet | Low / low | Add a small history to the expense sheet if Mery wants it |
| Delivered sales for a past month change if an order is later returned (current-status rule) | Low / low | Documented in task 02; confirm with the client |
| Running the concurrency script advances the yearly reference counter | Low / low | Never point it at production (the script refuses non-local hosts by default) |

## Follow-ups from `docs/NOTES.md`

Every follow-up still open after task 11, and what happened to it.

| From | Follow-up | Status |
|------|-----------|--------|
| 00 | Client assets: logo, packaging and product photos, copy review, feminine address, `1.234.567 دج` grouping, palette | Client (handover checklist) |
| 00 | Project folder is not a git repository | Recommend `git init` before handover (README) |
| 01 / 11 | Toast position and sheets on a real phone | Before launch, item 5 |
| 02 | pgTAP on a real stack; concurrent double submit; hosted storage policies; service-key grep | Grep done (pass); concurrency script written; the rest is before-launch items 1–2 |
| 02 | Client values: deposit %, minimum, wedding lead days, delivery companies and fees, WhatsApp, CCP/BaridiMob text, products, official wilaya / commune list, separate COD method | Client (handover checklist) |
| 03 | First admin, sign-in and non-admin checks on the real project, PWA install | README steps; before-launch items 3 and 5 |
| 04 | 5 orders / hour / IP may block honest customers | **Fixed** (F6, now 10) |
| 04 | Signed upload against hosted storage; `clientIp()` trusts proxy headers | Before-launch item 2; risk table |
| 04 / 06 / 07 | Uploads never recorded stay in the bucket | **Fixed** (F4) |
| 05 | Apply the orders migration and repeat the flows on a real project | Before-launch item 3 |
| 05 | Client: skip confirmation for cash on delivery on a delivered order? | Client question (kept as is) |
| 06 | Supabase Auth: `/invite` redirect URL, sign-up off, custom SMTP, real invitation | README; before-launch item 2 |
| 06 | `/order` does not show the shop logo yet | Open: needs the real logo to size it; small change in `components/order/brand-header.tsx` |
| 06 | Removing an admin is not in the app | README (delete the `admins` row) |
| 06 | Wilaya / commune bulk import is the CSV route in `seed.sql` | README |
| 06 | A custom Supabase domain must be added to `images.remotePatterns` | README |
| 07 | Expense audit trail | **Fixed** (F3) |
| 07 | Expense list stops at 500 rows | Risk table |
| 07 | Client: seeded expense categories, supplier list | Client |
| 08 | Client: unpaid workshop bookings in المبالغ المتبقية? difference in dinars vs last month? | Client questions |
| 08 / 09 | Repeat finance, home and workshop screens on a real project | Before-launch item 3 |
| 09 | Booking history has no screen; a person with bookings but no order has no customer page and cannot be blacklisted | Open, low priority |
| 09 | Concurrent bookings and both rate limits on a real stack | Script written (3c); before-launch items 1 and 4 |
| 09 | Client: seats per phone, workshop deposit, payment instructions on the booking page | Client |
| 10 | Customer list reads every row per request | Risk table |
| 10 | Client: blacklisted customers in the list? log blocking? | Client |
| 11 | `/order` LCP above 2 s | Cached catalog implemented; 1.9 s on 4G, 3.9 s on slow 4G (see Performance) |
| 11 | Separate CCP and BaridiMob fields in settings | Open, recommended (safer than parsing one text) |
| 11 | Wedding favours grey in the income donut; one large expense flattens the bars | Client question |
| 11 | Unused shadcn components | **Fixed** (F10) |
| 11 | Lighthouse on the deployment | Before-launch item 6 |
