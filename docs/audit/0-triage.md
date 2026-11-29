# Audit triage (CTO)

Source reports: `1-security.md` (S), `2-money.md` (M), `3-public-and-setup.md` (P), `4-admin.md` (A),
`5-clean-code.md` (L). Rule for every fix: ponytail (smallest complete change, root cause once, delete
before adding, a test for money and security fixes, no edit to an applied migration).

## Owner action (dashboard, no code)
- **S1** Turn off public sign-up in Supabase Auth. Told to the owner.
- Real delivery fees: the seeded `TODO_CLIENT` company charges 0 in the 5 sample wilayas.

## Fix now

### DB team — owns `supabase/**`, `scripts/**`, `src/lib/database.types.ts`, `src/lib/rpc-types.ts`
One new migration + pgTAP tests.
- **M1** Unpriced quotes count in outstanding: `order_balances.is_open` must exclude `is_quote` orders.
- **M2** Required deposit can exceed the total: cap it in `admin_create_order`, and after line edits
  (`_admin_refresh_order_flags` runs after the total is recomputed).
- **M5** `_item_audit` misses `category_id` (moving a line between categories changes income by source
  with no audit row).
- **S6** `revoke delete on public.orders from authenticated` (no screen deletes orders; deleting one
  cascades away its audit history).
- **P3** Settings row only exists after the seed: insert the default row in a migration
  (`on conflict do nothing`).
- **P7** `normalize_phone_dz` must strip U+202A–202E and U+2066–2069 (the JS twin is fixed by the CTO).
- **P2** Seed header: the CSV import must go through a temporary table + `insert … on conflict`, and say
  that a wilaya appears on /order only once it has a delivery rate.

### Public team — owns `src/app/order/**`, `src/app/atelier/**`, `src/components/order/**`, `src/components/atelier/**`, `src/lib/order/**`, `src/lib/schemas/{order,workshop-booking}.ts`, `src/lib/catalog.ts`, `src/lib/uploads.ts`, `src/lib/anti-abuse.ts`
- **S3** Add a 24-hour per-IP cap next to the hourly ones (orders and bookings).
- **S4** Public bookings: limit per IP per workshop per day.
- **P8** Per-phone limit 3 → 5 per hour.
- **S7** Never return `ML_BLACKLISTED` to the browser: map it to the neutral refusal.
- **P4** Server-side failures must not tell the customer to check her internet when the page loaded.
- **P5** No WhatsApp number set: no "send it on WhatsApp / contact us" text without a button.
- **P6** No wilaya with a delivery offer: show a "delivery not available" notice instead of an empty step 2.
- **L4** (only if it falls out of S3/S4) one shared submit guard; **L5** move the one-constant file.

### Admin team — owns `src/app/admin/**`, `src/components/admin/**`, `src/lib/{admin,orders,finance,home,customers,expenses,workshops}/**`, the other `src/lib/schemas/*`
- **M3 / L12** `parseAmount` turns "2500.00" into 250000: one amount parser for all admin money fields,
  refusing decimals other than a trailing `.00` / `,00`.
- **L15** `/admin/orders?from=2026-02-31` crashes: validate calendar dates in the filter parsing (one
  shared helper for orders, expenses, finance, customers).
- **M4** New expense double submit: browser-chosen id, 23505 = already saved.
- **M2 (app half)** `saveAmounts` refuses a deposit above the total.
- **A1** Default delivery company cleared before a save that can fail: switch the default in one statement
  after the save.
- **A2** Editing the customer on an order: a corrected name reaches the customer record; customers with no
  order left are not listed.
- **A6** Database refusals (23503/23505/23514) are not "check your internet".
- **A7** Order page: do not ignore errors of the blacklist and deposit-percent reads.
- **L6** `addPayment`: drop the checks the database now does (refund cap trigger, duplicate id).
- **L7** template variables defined twice with different labels; **L8** enums retyped; **L9** duplicated
  total/balance cells; **L11** "payment date → instant" rule written twice; **L13** two `MAX_AMOUNT`;
  **L16** `isCalendarDate` copied; **L23** dead code.

### CTO — shared files and docs
- **P1** README: CLI 3.x is local by default → `--remote`, `supabase login`, `config.jsonc`, dry run first.
- **P7** `normalizePhoneDZ` strips the same direction marks.
- **S2** Login rate limit per IP.
- **S8** `images.remotePatterns` pinned to the project host.
- **P3 (app half)** `/api/health` reports not ok when the settings row is missing.
- **P9** README: Vercel Skew Protection. README testing note: clearing `rate_limits`.
- **L24** remove `react-day-picker`; `.gitignore` duplicate line.
- After the teams: shared lean pass (L25–L30, whole unused shadcn files from L31) by a cleanup agent.

## Later (recorded, not now)
- **S5** Unconfirmed orders in outstanding: changes the BRIEF definition → client decision.
- **S3 (part)** compress customer photos / smaller `order-uploads` limit.
- **A3** admin commune picker uses the public RPC; **A4** signed links expire on a page left open;
  **A5** order of embedded lines on home; **A8** expense header total when cut at 500 rows.
- **P10** Android back button and open sheets; **L2/L3** SQL search folding and helper names (next time
  those functions are replaced); **L17–L22** smaller admin duplicates; **L31/L32** partial trimming of
  shadcn files; **L33** needless exports.

## Rejected
- **L1** Turnstile comment in an applied migration: editing applied migrations is not allowed.
- **L34** root PNGs: not ours to delete without the owner (screenshots); listed for him.
