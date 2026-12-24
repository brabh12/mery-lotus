# Mery's LotuS — order and shop management

Order form, admin app and bookkeeping for Mery's LotuS (متجر مريم), a handmade candle and decor
shop in Algeria. Built by CodeIt Agency.

- `/` — public store: home, `/shop`, `/category/[code]`, `/product/[code]`. Arabic, RTL, phone first.
- `/order` — cart and checkout. `/review/[token]` — review of a delivered order.
- `/atelier/<id>` — public booking page for a workshop.
- `/admin` — the owner's app (installable PWA): orders, payments, products, expenses, finance,
  workshops, customers, settings.

Stack: Next.js 16 (App Router, TypeScript), Supabase (Postgres, Auth, RLS, Storage), Tailwind +
shadcn/ui, deployed on Vercel. Product brief: `docs/BRIEF.md`. Design: `docs/DESIGN.md`. Decisions and
assumptions: `docs/NOTES.md`. Security and money review: `docs/QA_REPORT.md`.

## 1. Local setup

Requirements: Node.js 20 or later, npm. For database work: the Supabase CLI and Docker.

```sh
npm install
cp .env.example .env.local     # then fill it in (section 2)
npm run dev                    # http://localhost:3000/order and /admin
```

Checks (run all three before every deploy):

```sh
npm run lint
npm run build                  # also bundles the admin service worker (prebuild)
npm run db:test                # migrations + seed + 639 pgTAP assertions in PGlite, no Docker needed
```

`npm run db:test` also runs the concurrency checks when `DATABASE_URL` points to a local database
(section 3); without it they print `SKIPPED`.

## 2. Environment variables

Set them in `.env.local` for development and in Vercel (Production and Preview) for deployments.

| Variable | Where it is used | Notes |
|----------|------------------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | browser and server | Project URL, `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser and server | Public "anon" key. Safe in the browser: it reaches no table (RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Bypasses RLS. Never prefix it with `NEXT_PUBLIC_`, never paste it in client code. Needed for orders, bookings, invitations, health and cleanup |
| `CRON_SECRET` | server only | At least 16 characters (`openssl rand -hex 32`). Vercel Cron sends it as `Authorization: Bearer …`. Without it `/api/health` and the cleanup job answer 401 |
| `DATABASE_URL` | scripts only | Local database for `npm run db:concurrency`. Never production |

`NEXT_PUBLIC_*` values are inlined at build time: change them, then redeploy.

## 3. Supabase

### Create the project
1. New project on supabase.com. Region: **Paris (eu-west-3)**, to sit next to the Vercel functions
   (`vercel.json` pins them to `cdg1`, Paris). If you choose another region, change `regions` in
   `vercel.json` to the nearest Vercel region.
2. Authentication → Sign In / Providers: **turn off "Allow new users to sign up"**. Keep email + password.
3. Authentication → URL configuration: Site URL = the production address; add
   `https://<domain>/invite` (and the preview domain if you test invitations there) to Redirect URLs.
4. Authentication → SMTP: set a custom SMTP sender (the built-in one sends only a few emails per hour).
   Enable leaked-password protection and MFA if the plan offers them.

### Apply migrations and seed
```sh
npx supabase login                                   # once per machine (opens the browser)
npx supabase init                                    # once: creates the config file, keeps migrations/ and seed.sql
npx supabase link --project-ref <ref>                # <ref> = the part before .supabase.co; asks the DB password
npx supabase db push --remote --include-seed --dry-run   # shows what would be applied
npx supabase db push --remote --include-seed         # first time only; afterwards: npx supabase db push --remote
npx supabase gen types --lang=typescript --remote --schema public > src/lib/database.types.ts   # optional
```
**Always pass `--remote`.** Since Supabase CLI 3.x, `db push`, `gen types` and `storage cp` target the
local Docker stack by default; without `--remote` they fail with `ECONNREFUSED 127.0.0.1:54322` or
change nothing on the real project. If `/order` says the catalog cannot be read, the migrations or the
seed did not reach the project: rerun the two `db push` lines (the seed can also be pasted into the SQL
editor; it is safe to run twice).
Migrations live in `supabase/migrations/` and are applied in name order. **Never edit an applied
migration**; add a new file. The seed is safe to re-run and only fills empty rows; every value marked
`TODO_CLIENT` is a placeholder (prices, fees, deposit, WhatsApp number, payment text).

Wilayas and communes: the seed loads a sample only. Load the verified official list as two CSV files
(format and commands at the top of `supabase/seed.sql`: through a temporary table, because the sample
wilayas already exist). A wilaya appears on `/order` only once a delivery company has a rate for it.
Then adjust them in
الإعدادات → الولايات والبلديات.

### First admin
1. Authentication → Users → Add user (email + password, "auto confirm").
2. SQL editor:
   ```sql
   insert into public.admins (user_id, display_name)
   select id, 'Mery' from auth.users where email = '<her email>';
   ```
3. Further admins are invited from الإعدادات → حسابات الإدارة (needs SMTP and the `/invite` redirect URL).
   Removing an admin is not in the app: delete the row in `public.admins` (and the user in Auth).

### Test on a real Postgres (before launch)
```sh
npx supabase start                      # local stack (Docker)
npx supabase db reset                   # migrations + seed
npx supabase test db                    # the same pgTAP files as npm run db:test
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run db:concurrency
```
Testing orders by hand: the limits count every attempt, refused ones included — 5 per phone per hour,
10 per address per hour and 30 per day (orders and bookings each), 2 bookings per address per workshop
per day, 20 sign-ins per address per hour. To reset the counters on a test project: `delete from public.rate_limits;` in the SQL
editor.

`db:concurrency` proves idempotency, gapless references, seat limits, refund limits and rate limits with
many sessions at once. It writes and then deletes rows named "QA concurrency" but advances the yearly
order-reference counter, so it refuses non-local hosts unless `DB_CONCURRENCY_ALLOW_REMOTE=1` (staging
only, **never production**).

### Storage
The migrations create three buckets: `product-images` (public read), `order-uploads` and `receipts`
(private; admins open files through short signed links). Uploads go straight from the browser with signed
upload URLs. If the project uses a custom domain, add it to `images.remotePatterns` in `next.config.ts`.

## 4. Deploy on Vercel

1. Import the repository in Vercel (framework: Next.js; build command `npm run build`, the default).
2. Add the environment variables of section 2 to Production and Preview.
3. Settings → Advanced → turn on **Skew Protection**, so a customer who kept `/order` open across a
   deploy can still send her order.
4. Deploy, then check `/order`, sign in at `/login`, and run the before-launch list in
   `docs/QA_REPORT.md`.

**Plan:** Vercel's free Hobby plan is for personal, non-commercial use only. This is a commercial shop, so
the project must run on the **Pro plan** (or the client's own Pro team).

`/order` is prerendered with the catalog and refreshed every 5 minutes; changes made in the admin show at
once. If Supabase was unreachable during a build, the build still succeeds and `/order` reads the catalog
on each request; redeploy once Supabase is back to get the fast prerendered page again.

## 5. Scheduled jobs (Vercel Cron, `vercel.json`)

| Job | Schedule (UTC) | What it does |
|-----|----------------|--------------|
| `/api/health` | daily 06:00 | One cheap query with the service key. Keeps a free Supabase project from pausing after a week without activity, and fails (503) if the server cannot reach the database |
| `/api/cron/cleanup-uploads` | Mondays 03:30 | Deletes uploaded files that no row points to any more (older than 2 days, known folders only): signed uploads never recorded, files of deleted orders or products, replaced logos and receipts. `?dry=1` lists them without deleting |

Both need `CRON_SECRET`. Test by hand:
```sh
curl -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/health
curl -H "Authorization: Bearer $CRON_SECRET" "https://<domain>/api/cron/cleanup-uploads?dry=1"
```
Vercel → Project → Cron Jobs shows each run and its logs.

## 6. Backups

Supabase's free plan keeps no downloadable backups; Pro keeps daily backups for 7 days. In both cases keep
your own weekly copy, because orders, payments and receipts are the shop's accounting records.

Every week (for example Sunday evening):
```sh
# Database (Project Settings → Database → connection string, "session" pooler, with the password)
pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --file="mery-$(date +%F).dump"

# Private files (deposit receipts, order photos, expense receipts) and product photos
npx supabase storage cp -r ss:///order-uploads ./backup/order-uploads --remote --experimental
npx supabase storage cp -r ss:///receipts      ./backup/receipts      --remote --experimental
npx supabase storage cp -r ss:///product-images ./backup/product-images --remote --experimental
```
Keep at least the last 8 weekly copies somewhere other than Supabase (an encrypted drive or private
cloud folder). Once per quarter, restore the latest dump into a scratch project
(`pg_restore --no-owner --dbname=<scratch url> mery-YYYY-MM-DD.dump`) and open the finance page to check
the totals. The dump contains customers' names and phone numbers: store it like any personal data.

## 7. Handover checklist (with the client)

Accounts and ownership
- [ ] Supabase project and Vercel project owned by the client (or transferred), with the agency as a member.
- [ ] Vercel on the Pro plan; custom domain connected.
- [ ] Repository in the client's or agency's Git hosting (`git init` first: the folder is not a repository yet).
- [ ] All secrets from section 2 stored in a password manager the client controls.

Settings to fill in (all marked `TODO_CLIENT`)
- [ ] Shop logo (الإعدادات → الهوية) and WhatsApp number.
- [ ] Deposit percentage, minimum order for a mandatory deposit, wedding rule, days before the event.
- [ ] CCP / BaridiMob payment text.
- [ ] Delivery companies and fees per wilaya; the official wilaya and commune list.
- [ ] Real products, prices, options, preparation days and photos; expense categories.
- [ ] Message templates read and approved; all Arabic copy reviewed.
- [ ] Open questions in `docs/QA_REPORT.md` (follow-ups marked "Client") answered.

Launch checks
- [ ] Before-launch list in `docs/QA_REPORT.md` done (real database tests, concurrency, auth settings,
      storage, phone and Instagram browser).
- [ ] Mery's admin account created; a second agency admin for support; public sign-up off.
- [ ] Admin app installed on her phone (Safari → Share → Add to Home Screen; Chrome → Install app).
- [ ] A test order placed from Instagram, confirmed, paid, delivered, and seen in المالية; then deleted or
      cancelled.
- [ ] Both cron jobs show a successful run in Vercel.
- [ ] First weekly backup taken and stored.

Training (30 minutes with Mery)
- [ ] Confirming an order, recording a deposit, a payment on delivery, a refund.
- [ ] Cancelling or returning an order, and what happens to the money.
- [ ] Adding an expense with a receipt photo; reading the finance page and tapping a KPI.
- [ ] Closing the order form for a holiday; adding a workshop and sharing its link.
- [ ] Who to contact, and that a password is never shared over WhatsApp.
