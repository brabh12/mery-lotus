# Security audit (phase 1, audit only)

Date: 2026-11-29. Area: security and access control, end to end.

**What this repo does:** A shop management app for a handmade candle shop. Customers place orders
on `/order` and book workshops on `/atelier/[id]` without an account. The owner manages
orders, money, workshops and settings in an admin app (`/admin`) on her phone. Data lives in
Supabase (Postgres with row level security, Storage, Auth).

**Load assumed:** one shop. One or two admins, tens of orders a week, customers on phones (often
inside the Instagram app). Abuse means one person with a script and a few IP addresses, not a
botnet. Hosting is Vercel (region `cdg1`), the Supabase project probably on the Free plan (the
keep-alive cron suggests it).

**What I checked:**
- All 10 migrations: RLS, grants, security definer functions, `search_path`, views, storage
  policies, and the privileges rule.
- Every `"use server"` file (13 files, about 70 actions) and the 3 route handlers.
- `src/proxy.ts`, `src/lib/supabase/*`, `src/lib/auth/*`, `anti-abuse.ts`, `cron.ts`, the
  upload flows, the invite flow, the service worker, `next.config.ts`, and a secret scan of the
  repo.
- `npm run db:test`: 325 assertions pass.
- The live project, probed with the anon key only (no data created):
  - all 24 tables and 3 views answer `401 permission denied`;
  - all admin, finance, intake and helper RPCs I tried answer `permission denied`;
  - only the 5 public read RPCs and `is_admin` answer;
  - private buckets cannot be listed or read;
  - GraphQL is off;
  - **public sign-up is on** (S1).

The database side is solid. The previous QA items F1 to F10 are fixed and I do not report them
again. The findings below are what is left.

## Must fix

1. **S1. Anyone can create an account on the live project** (Supabase Auth setting; `README.md:56`)
   - **What this is:** Admins are meant to come only from invitations. The README says to turn off
     "Allow new users to sign up".
   - **Problem:** On the real project, `GET /auth/v1/settings` returns `disable_signup: false`.
     That means anyone can call `POST /auth/v1/signup` with any email address. Three concrete results:
     - **Accounts:** after confirming the email, the person is a signed-in user (role
       `authenticated`). RLS gives them nothing today. But every grant to `authenticated` is now
       only one policy mistake away from being open to the public.
     - **Email spam:** each sign-up makes the project send a confirmation email to an address the
       caller picks. With the built-in email sender (a few emails an hour), a loop of sign-ups uses
       up the quota, and the owner's admin invitations then fail with "too many emails".
     - **Blocked invitations:** someone who knows the backup admin's email can sign up with it
       first. `inviteAdmin` then refuses that address ("account not created by invitation",
       `src/app/admin/settings/admins/actions.ts:51`).
   - **Fix:** In the Dashboard, go to Authentication → Sign In / Providers and turn off "Allow
     new users to sign up". No code change. Check again with
     `curl $URL/auth/v1/settings -H "apikey: $ANON"` and look for `"disable_signup": true`.
   - **If we skip it:** Strangers can create accounts, use up the email quota, and block admin
     invitations. One future RLS slip would expose customer data to any of them.

## Should fix

2. **S2. Login has no limit of its own, and Supabase cannot tell attackers apart** (`src/lib/auth/actions.ts:14-22`, decision in `docs/NOTES.md:166`)
   - **What this is:** `signInAction` is a Server Action. It calls `signInWithPassword` from the
     Vercel server. The notes say login limits "rely on Supabase Auth's own limits".
   - **Problem:** Supabase counts its sign-in limit per calling IP address, and here the caller is
     always the Vercel server, never the attacker. A script that sends password guesses to the
     `/login` action is limited only by the server's shared allowance. There are two bad outcomes:
     - if Vercel sends from many IPs, the guessing is not really limited;
     - if it sends from one IP, about 30 wrong guesses in 5 minutes block **every** login, and
       the owner sees "محاولات كثيرة" on her own phone.
     The admin account is protected by a password only.
   - **Fix:** At the top of `signInAction`, add the limiter the public forms already use:
     `if (!(await allowHourly(ipRateKey("login", await clientIp()), 20))) return { ok: false, error: AUTH_MESSAGES.tooManyAttempts }`.
     Optionally also limit per email address (`login:email:<email>`, for example 10 an hour).
     About 4 lines.
   - **If we skip it:** Unlimited password guessing against Mery's account, or an easy way to lock
     her out of her own admin.

3. **S3. Limits are per hour only: one IP can send 240 fake orders and about 4.8 GB of uploads a day** (`src/app/order/actions.ts:45-63`, `src/lib/anti-abuse.ts:31-39`, `supabase/migrations/20261129120500_storage.sql:17`)
   - **What this is:** With the captcha gone, the only control that holds against a script is
     "10 orders per IP per hour". The phone limit and the blacklist do not hold, because a script
     can pick a new phone number for every order. The honeypot does not hold either: the browser
     fills it, so a script that calls the action directly just sends `""`.
   - **Problem:** The window resets every hour and there is no daily cap. From one address, that
     is 240 fake orders a day in the "new orders" list. Each order can also carry 2 files of up to
     10 MB through the signed upload URLs. That is 200 MB an hour, so a Free-plan project's 1 GB
     of storage is full in about 5 hours. Files attached to fake orders are not orphans, so the
     weekly cleanup never removes them.
   - **Fix:** Give `allowHourly` a `window` parameter. In `submitOrder` and `submitBooking`, add a
     second per-IP check with a 24-hour window (for example 20 a day). Also, before upload, shrink
     customer photos with the existing `compressImage` (`src/lib/admin/upload-image.ts`), and lower
     the `order-uploads` size limit to about 4 MB in a new migration.
   - **If we skip it:** One person with one IP can bury the orders list overnight and fill the
     storage, and then real receipts and product photos can no longer be uploaded.

4. **S4. One person can fill a workshop in under a minute** (`src/app/atelier/actions.ts:26-46`, `supabase/migrations/20261129150000_workshops.sql:308-313`)
   - **What this is:** Public bookings are free to make (no payment needed). Each booking takes
     up to 5 seats, and each phone can hold up to 5 seats per workshop.
   - **Problem:** With 3 made-up phone numbers, 3 requests from one IP take 15 seats. The IP limit
     (10 bookings an hour) allows 50 seats an hour. A 12-seat workshop then shows "full" to real
     customers, and the owner has to cancel each fake booking by hand.
   - **Fix:** Add a per-IP limit for each workshop in `submitBooking`: key
     `ipRateKey(\`booking:${workshop_id}\`, ip)`, at most 1 booking in 24 hours (needs the
     `window` parameter from S3). Also lower `_workshop_public_seat_limit()` to 2 or 3 if the
     owner agrees.
   - **If we skip it:** A competitor or a prank can block a paid workshop for free.

5. **S5. One anonymous order can add millions to "المبالغ المتبقية"** (`supabase/migrations/20261129120400_finance.sql:125,188-191`, `src/lib/schemas/order.ts:11-12`)
   - **What this is:** "Outstanding" (المبالغ المتبقية) adds up the balances of every order that
     is not cancelled or returned. That includes form orders still in `new` / `awaiting_deposit`
     that nobody has confirmed yet.
   - **Problem:** The public form allows 30 lines of 1000 pieces each. One fake order of a
     4,000 دج product adds 120,000,000 دج to the outstanding KPI on the home screen and the finance
     page, until the owner notices it and cancels it.
   - **Fix:** Count only orders the owner has accepted. In `finance_summary`, add
     `and b.status not in ('new', 'awaiting_deposit')` to the outstanding query (confirm with the
     owner first: this changes a BRIEF definition). Also lower the public per-line quantity, for
     example `MAX_QTY = 300` in the public schema and in `create_order`.
   - **If we skip it:** The main money figure on her phone can be made wrong by anyone, with one
     request.

6. **S6. An admin token can erase an order's money history** (`supabase/migrations/20261129120000_core_schema.sql:292`, `supabase/migrations/20261129120600_privileges.sql:21`)
   - **What this is:** `order_events` is the audit log. Its `order_id` foreign key is
     `on delete cascade`. Admins have `DELETE` on `orders` through RLS. No screen deletes orders:
     I grepped `src/`, and there is no delete call on `orders` and no trigger that logs a deleted
     order.
   - **Problem:** With an admin session (or a stolen one), someone can delete an order's payments
     one by one (each is logged), then call `DELETE /rest/v1/orders?id=eq.<id>`. The cascade then
     wipes every log row, including the payment removals. The income for that month drops and
     nothing shows why. CLAUDE.md requires every money edit to be audited.
   - **Fix:** In a new migration, run `revoke delete on public.orders from authenticated;` and add
     one line to the privileges test. A finished order is cancelled, never deleted.
   - **If we skip it:** Money can disappear from the books without a trace.

## Nice to have

7. **S7. The order and booking forms reveal whether a phone number is blacklisted** (`src/app/order/actions.ts:69-72`, `src/app/atelier/actions.ts:51-54`)
   - **What this is:** The screen shows a neutral refusal. But the action returns the raw reason
     `ML_BLACKLISTED` to the browser.
   - **Problem:** Anyone can type a person's phone number and read the network reply. That tells
     them whether Mery blocked that person, which is private information about a customer.
   - **Fix:** In both actions, map `ML_BLACKLISTED` to the same reason used for another refusal
     (for example `"rejected"`) before returning it. 2 lines each.
   - **If we skip it:** A small privacy leak about blocked customers.

8. **S8. The image optimizer accepts any Supabase project** (`next.config.ts:21-27`)
   - **What this is:** `images.remotePatterns` allows `**.supabase.co`, under the path
     `/storage/v1/object/public/product-images/**`.
   - **Problem:** Any Supabase project with a public bucket named `product-images` matches. Someone
     can send `/_next/image?url=https://<their-project>.supabase.co/storage/v1/object/public/product-images/<many files>`
     through the shop's site and use up its Vercel image allowance. Product photos then stop
     loading.
   - **Fix:** Set `hostname` to the shop's own project host, read from
     `NEXT_PUBLIC_SUPABASE_URL` in `next.config.ts`.
   - **If we skip it:** The shop's image quota can be burned from outside.

I left out 3 smaller items:
- `/invite` accepts any `#access_token` with `type=invite`. That allows a low-impact "login as me"
  link.
- `rate_limits` stores plain phone numbers until a random cleanup removes them.
- A public submit can ask for two signed uploads of the same kind.

## How the remaining anti-abuse holds (Turnstile removed)

It is not broken. It is sized per hour only.
- **IP limit (holds):** Vercel sets `x-real-ip` itself, so a script cannot fake its address. Vercel
  also has no IPv6 entry, so there is no cheap address rotation. The 10-per-hour IP limit is the
  one control that holds.
- **Does not hold:** the phone limit, the blacklist and the honeypot. A script picks a new phone
  for each request, and it sends an empty honeypot.
- **Database rules (hold):** prices, fees, seat counts and idempotency are enforced in the
  database and cannot be tampered with.
- **The gaps:** daily volume (S3), seat blocking (S4), and the KPI distortion (S5).

## Verdict

Fix S1 first: it is one switch in the Supabase dashboard. Then S2, S3 and S4, which are a few
lines each in the existing limiter.

**Not checked:**
- Hosted Auth settings that the anon key cannot read: the redirect allow-list for `/invite`,
  SMTP, password policy, the Auth rate-limit values, and MFA.
- A live probe as a signed-in non-admin (that needs a new account, which means creating data).
- A live anon upload to a private bucket (it would create an object if it were allowed). This was
  checked by reading the storage policies, plus the empty listings.
- Vercel project settings and its environment variables.
- The build output (`npm run build` was not allowed; QA item 1d covers the secret grep).
- `npx tsc --noEmit` (not run).
- Real-device behaviour of the invite link.
- Postgres concurrency on a real server.
