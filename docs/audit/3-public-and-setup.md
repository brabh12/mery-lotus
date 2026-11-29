# Audit 3: public order flow, workshop booking, first-run setup

Date: 2026-11-29. Phase 1: audit only. No project file was changed except this report.

**What this repo does:** A public, Arabic, phone-first order form (`/order`) and workshop booking page
(`/atelier/<id>`) for a handmade candle shop in Algeria, plus the owner's admin app. The browser
collects choices and contact details; a Server Action validates them and calls a database function
(`create_order` / `create_workshop_booking`) that prices everything and saves it.
Load assumed: a few customers at a time, coming from Instagram on phones, a few dozen orders a day at
most; one developer setting up a fresh Supabase project by following `README.md`.

**How it was checked:** read every file in the area (list at the end), traced catalog -> sheet ->
cart -> step 2 -> step 3 -> `submitOrder` -> `create_order` -> uploads -> `confirmUploads` -> success
page, and the booking path. Compared the browser schema, the server schema and the SQL rule for
every field. `npx tsc --noEmit`: clean. `npm run db:test`: 325 assertions pass (concurrency SKIPPED).
Read-only anon calls to the owner's real project (`get_public_catalog`, `get_communes`,
`get_delivery_quote`, `get_public_workshop`). Supabase CLI 3.4.0 (`npx supabase@latest`) run in an
empty scratch folder only (`init`, `--help`, `db push --dry-run` against nothing); nothing was linked
or pushed.

**Real project state today (anon read):** migrations and seed are applied. Settings: orders open,
deposit 30% on every order, `whatsapp_number` = null, `payment_info` = TODO_CLIENT (hidden from
customers). 3 sample products, no photos. 5 sample wilayas, all delivery fees 0, company named
"TODO_CLIENT شركة التوصيل" (not shown to customers). No public workshop.

**What is sound (no finding):** browser, server and database rules agree for name, phone, Instagram,
wilaya, commune, delivery type, address, notes, quantities, options, wedding date and guest count
(the browser is equal or stricter everywhere; the server re-normalises the phone before the
database sees it). Every `ML_*` code `create_order` and `create_workshop_booking` can raise has an
Arabic message, and the order ones send the customer to the right step. Double tap (busy ref +
idempotency key), draft restore, closed shop, empty catalog, quote and wedding products, wilaya
without communes and the back button between steps behave as `docs/NOTES.md` describes. Decisions
from NOTES (fee 0 shown as `0 دج`, no captcha, 14-day draft, first order kept on a changed resend,
confirmation not kept after reload on `/atelier`) are not reported.

---

## Must fix

1. **The README's database commands push to the wrong database** (`README.md:63-68`, also `:143-145`
   backups and `:67` types)
   - **What this is:** Section 3 tells the developer how to put the migrations and the seed into the
     real Supabase project.
   - **Problem:** `npx supabase` with no version now installs CLI 3.4.0. In 3.x, `db push`,
     `gen types`, `storage cp`, `db reset` and `test db` target the **local Docker stack by default**
     (`TARGET: Local by default. Pass --remote for the linked project`). Following the README,
     `npx supabase db push --include-seed` tries `127.0.0.1:54322` and fails with
     `ECONNREFUSED ... Make sure Docker is running` (tested), or, if Docker is running, fills the
     local database instead. The real project stays empty: /order then shows "database functions
     missing", the owner's first error. Also: `init` now writes `supabase/config.jsonc`, not
     `config.toml`; `link` needs `supabase login` first (it requires an access token); the weekly
     backup `storage cp ss:///receipts ...` copies from the local stack, so the receipts backup is
     empty or fails.
   - **Fix:** pin the CLI and add `--remote`. Exact commands:
     ```sh
     npm i -D supabase@3.4.0                 # pins the CLI; npx supabase then uses this version
     npx supabase login                      # opens the browser for an access token
     npx supabase init                       # once; writes supabase/config.jsonc (seed: ./seed.sql)
     npx supabase link --project-ref <ref>   # asks for the database password
     npx supabase db push --remote --include-seed --dry-run   # should list the 10 migrations + seed
     npx supabase db push --remote --include-seed             # first time; later: db push --remote
     npx supabase gen types typescript --remote --schema public > src/lib/database.types.ts
     ```
     Backups: add `--remote` to the three `storage cp` lines. Then check the result with one anon
     call (step to add to the README): `get_public_catalog` must return a non-null `settings`.
   - **If we skip it:** every new setup repeats today's two errors, and the weekly backup silently
     misses the deposit receipts.

2. **The official wilaya list cannot be imported the way the seed says** (`supabase/seed.sql:11-13`,
   `:101-139`; `README.md:73-75`)
   - **What this is:** the seed loads 5 sample wilayas and 13 communes, and tells the developer to
     load the official list with `\copy public.wilayas ... from 'wilayas.csv'`.
   - **Problem:** the official list contains codes 9, 16, 25, 31 and 35, which the seed already
     inserted. `COPY` stops at the first duplicate primary key and imports nothing
     (`duplicate key value violates unique constraint "wilayas_pkey"`). The same happens for
     communes whose name matches a sample (`unique (wilaya_code, name_ar)`). Even after a manual
     import, the new wilayas have no row in `delivery_rates` (the seed made rates only for the 5
     samples), so `/order` hides them (it lists only wilayas with a delivery offer). Result today:
     a customer from Sétif or Tlemcen does not find her wilaya and cannot order.
   - **Fix:** replace the two `\copy` lines in the seed header with a staging import:
     ```sql
     create temp table w (code int, name_ar text, name_latin text);
     \copy w from 'wilayas.csv' with (format csv, header true)
     insert into public.wilayas (code, name_ar, name_latin) select * from w
     on conflict (code) do update set name_ar = excluded.name_ar, name_latin = excluded.name_latin;
     create temp table c (wilaya_code int, name_ar text, name_latin text);
     \copy c from 'communes.csv' with (format csv, header true)
     insert into public.communes (wilaya_code, name_ar, name_latin) select * from c
     on conflict (wilaya_code, name_ar) do nothing;
     ```
     and one README line: "a wilaya appears on /order only once it has a delivery fee
     (الإعدادات -> التوصيل)". Sample communes with a different spelling must be switched off by hand.
   - **If we skip it:** the shop launches with 5 wilayas, or the developer edits the database by hand
     under time pressure.

## Should fix

3. **The settings row exists only if the seed ran, and nothing can create it later**
   (`supabase/seed.sql:19-36`, `src/lib/catalog.ts:29`, `src/lib/admin/settings-data.ts:7`,
   `src/app/api/health/route.ts:15`)
   - **What this is:** `settings` is a single-row table that the order form, the booking page and the
     admin settings read.
   - **Problem:** no migration inserts that row. Migrations without the seed (the owner's second
     error): `/order` shows the "could not load" notice, `/admin/settings` throws on `.single()` and
     shows an error page, and the settings actions only `update`, so Mery cannot fix it from the app.
     `/api/health` still answers `{ ok: true }` because `select ... limit(1)` returning no row is not
     an error.
   - **Fix:** one new migration: `insert into public.settings (id) values (true) on conflict (id) do
     nothing;`. The table defaults are safe (no deposit, no payment text, orders open). Note: on a new
     project the seed's settings insert then does nothing, so the 30% placeholder no longer applies;
     that is fine because it was a TODO_CLIENT guess. In `/api/health`, use `.single()` so a missing
     row answers 503.
   - **If we skip it:** any setup where the seed fails or is skipped gives a dead shop and an admin
     page that cannot repair it.

4. **Every setup or server failure tells the customer to check her internet**
   (`src/app/order/page.tsx:40-41`, `src/app/atelier/[id]/page.tsx:39-40`,
   `src/components/page-error.tsx:11`, `src/lib/catalog.ts:47-52`)
   - **What this is:** the notice shown when the catalog or the workshop cannot be read.
   - **Problem:** the catalog is read on the server, so if this page reached the phone, her internet
     works. Missing env vars (`supabaseUrl is required`), migrations not applied (`PGRST202`), and no
     settings row all end in "تعذّر تحميل المنتجات. تحققي من اتصال الإنترنت ثم أعيدي المحاولة."
     The customer retries a problem she cannot fix, and the developer gets only a raw log line with
     no hint of the cause.
   - **Fix:** customer copy: "تعذّر تحميل المنتجات الآن. أعيدي المحاولة بعد قليل." (same on
     `/atelier` and `PageError`). In `getCachedCatalog`'s catch, add the cause to the log:
     `PGRST202` -> "migrations not applied: npx supabase db push --remote"; no settings ->
     "settings row missing: run the seed"; no URL/key -> "set NEXT_PUBLIC_SUPABASE_URL and
     NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local". About 10 lines.
   - **If we skip it:** each first-run error costs a support round trip, and customers blame their
     connection.

5. **"Send it on WhatsApp" with no WhatsApp button** (`src/app/order/success/page.tsx:88-96`,
   `src/components/order/problems.ts:21-38`, `src/components/atelier/booking-flow.tsx:38-48`)
   - **What this is:** messages after a failed upload, a refused order and the rate limit.
   - **Problem:** all WhatsApp buttons hide while `whatsapp_number` is unset (it is null on the real
     project today). A customer whose receipt upload fails reads "أرسليه لنا عبر واتساب" with no
     number anywhere. A refused or rate-limited customer reads "يمكنكِ مراسلتنا مباشرة" with no way to
     do it.
   - **Fix:** when `contactUrl` is null, use copy that needs no channel: success page "سنتواصل معكِ
     على رقمكِ لاستلام الملف."; refusal and limit messages without "راسلينا مباشرة". A ternary at
     each of the 3 places. Keep the WhatsApp number on the launch checklist (already in README).
   - **If we skip it:** until the number is set, every upload failure is a dead end, and receipts
     are lost.

6. **No wilaya offered: the customer is stuck on step 2 with an empty list**
   (`src/components/order/step-info.tsx:107`, `src/app/order/page.tsx:66-77`)
   - **What this is:** step 2 lists only wilayas that have an active delivery offer.
   - **Problem:** if no wilaya has one, the picker opens on "لا توجد نتيجة مطابقة" and the customer
     cannot continue, with no explanation. This happens the day Mery switches off the placeholder
     company "TODO_CLIENT شركة التوصيل" before entering the real company's fees, or when every rate of
     a company is disabled.
   - **Fix:** in `OrderView`, if `catalog.wilayas.every(w => w.home_fee === null && w.office_fee ===
     null)`, show a `ShopNotice` ("التوصيل غير متاح حالياً" + contact). Three lines.
   - **If we skip it:** the form looks open but nobody can order, and Mery sees no error anywhere.

7. **A phone number pasted from WhatsApp is refused although it is correct**
   (`src/lib/format.ts:31`, `supabase/migrations/20261129120300_public_rpcs.sql:57`)
   - **What this is:** `normalizePhoneDZ` removes spaces, dashes, brackets and LRM/RLM before the
     `^0[567][0-9]{8}$` check.
   - **Problem:** numbers copied from WhatsApp or the contacts app often carry invisible direction
     marks such as U+202A ... U+202C or U+2066 ... U+2069 around "+213 550 12 34 56". They are not
     removed, so the customer sees "أدخلي رقم هاتف محمول صحيحاً..." under a number that looks
     right, on both `/order` and `/atelier`.
   - **Fix:** add `‪-‮⁦-⁩` to the strip class in `format.ts` and the same
     characters to `normalize_phone_dz` (new migration, `create or replace`). Add one case to the
     pgTAP phone test.
   - **If we skip it:** some customers give up on step 2, or type the number again by hand.

8. **Failed attempts use up the 3-per-hour phone limit** (`src/app/order/actions.ts:58-63`,
   `src/app/atelier/actions.ts:41-46`)
   - **What this is:** every submit calls `check_rate_limit` for the IP and the phone before
     `create_order`.
   - **Problem:** the hit is counted even when the database then refuses the order. A customer who
     gets "التوصيل بهذه الطريقة غير متاح" twice, fixes step 2 and sends again is blocked on her
     fourth try for an hour. The owner testing with his own phone hits it after 3 test orders and
     reads "وصلتنا عدة محاولات"; this is likely part of the "many errors".
   - **Fix:** smallest: raise `ORDERS_PER_PHONE` to 5 and add a README testing note ("each phone
     can send 3 attempts per hour; clear with `delete from public.rate_limits;` in the SQL editor").
     Better, if wanted: skip the phone limit when `create_order` would return a duplicate.
   - **If we skip it:** honest customers with one database refusal can be locked out, and testers keep
     reporting a false error.

## Nice to have

9. **An open tab breaks after a deploy and says "check your internet"**
   (`src/components/order/order-wizard.tsx:396-398`, `vercel.json`)
   - **What this is:** the form sends with a Server Action whose id changes with each build.
   - **Problem:** a customer who keeps `/order` open in Instagram while a new version is deployed
     taps send; the old action id is unknown, `submitOrder` throws, and she gets the "network"
     message on every retry until she reloads (her draft would survive a reload).
   - **Fix:** turn on Vercel Skew Protection (project setting, Pro plan, which the README already
     requires). Optionally add a "إعادة تحميل الصفحة" link to the network message.
   - **If we skip it:** rare lost orders right after deploys.

10. **The phone's back button closes the form instead of the open product sheet**
    (`src/components/order/order-wizard.tsx:191-200`, open follow-up from task 04)
    - **What this is:** steps push history entries; sheets do not.
    - **Problem:** on step 1, a customer opens a product, picks a scent, presses Android back:
      Instagram leaves the page. The cart is saved, the choice in the sheet is lost.
    - **Fix:** `history.pushState({ mlSheet: true }, "")` when a sheet opens and `history.back()` when
      it closes by button; the existing `popstate` handler already closes sheets.
    - **If we skip it:** a small annoyance; the draft limits the damage.

Left out: 4 smaller items (address with repeated spaces counted differently by browser and database;
a commune list cached for the session if Mery adds communes while a customer is on step 2; JS vs
Postgres length counting for emoji in names; `ML_INVALID_EVENT_DATE` sends to step 1 without
reopening the wedding sheet). None has a realistic case today.

## First-run map (what a developer meets, and what it shows)

| Situation | `/order` shows | Developer sees | Clear? |
|-----------|----------------|----------------|--------|
| `.env.local` missing | "check your internet" notice | log `supabaseUrl is required` | No (P4) |
| Service key missing | form loads; send fails "try again later" | log `supabaseKey is required` | Partly |
| Migrations not applied | "check your internet" notice | log `PGRST202 ... get_public_catalog` | No (P1, P4) |
| Seed not applied | "check your internet" notice; `/admin/settings` error page; health ok | log `no settings row` | No (P3) |
| No admin row yet | `/admin` access denied after login | README "First admin" steps | Yes |
| Only sample wilayas | 5 wilayas, fee 0 دج | nothing | Decision on fee 0; P2 for the import |
| No delivery offer at all | empty wilaya picker on step 2 | nothing | No (P6) |
| WhatsApp unset | no contact buttons, copy still says WhatsApp | admin settings warning | Partly (P5) |
| 4th test order from one phone in an hour | "many attempts, try in an hour" | nothing | No (P8) |

Is `supabase init` needed before `db push --include-seed`? Run it: it writes `supabase/config.jsonc`
whose `db.seed.sql_paths` is `["./seed.sql"]`, which is what `--include-seed` reads. Without it,
`db push` still runs; whether the seed is found without a config file was not verified (no database).

**Verdict:** the order and booking code is correct and its three validation layers agree; fix the
README commands (1) and the wilaya import (2) first, then the settings row and the misleading
messages (3, 4), which are exactly what the owner ran into.

Not checked:
- `npm run build` / `npm run dev` (not allowed here), so no browser run, no phone, no Instagram
  in-app browser, no Lighthouse.
- Anything that needs the service-role key or writes: a real `create_order`, signed upload to hosted
  storage (CORS, `sb_publishable` key in the upload headers), `confirmUploads`, the success-page
  summary, `create_workshop_booking`, the rate limits on the real project. Whether the hosted project
  gives `service_role` table privileges (no migration grants them explicitly; `confirmUploads`,
  `signUploads` and the success page depend on it): check with one real test order with a receipt.
- `db:concurrency` (no local Postgres); the 325 pgTAP assertions ran in PGlite only.
- What `/order` serves when a background revalidation of the cached catalog fails at runtime (only
  the build-time failure was checked by task 12).
- Whether `db push --include-seed` finds `seed.sql` without `supabase init`.
- Admin screens other than the settings-row behaviour (other auditors' area).
