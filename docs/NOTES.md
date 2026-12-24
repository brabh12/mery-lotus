# Notes

## Follow-ups

From task 00 (status after task 01):

- **Task 01, shadcn setup:** done. `alert-dialog`, `checkbox`, `radio-group` added; `.dark` block and `dark:`
  variants removed; physical classes converted to logical ones; control heights raised (see Task 01 below).
- **Task 01, month names:** decided. Dates use date-fns `ar` (CLAUDE.md), which prints فبراير. `Intl`
  prints فيفري instead. `formatDate()` in
  `src/lib/format-date.ts` (moved there in task 11) is the only date formatter.
- **Task 01, money:** done. `formatDZD()` returns a plain string for WhatsApp and exports. `<Money>`
  (`src/components/money.tsx`) isolates the number for screens.
- **Context file location:** `PRODUCT.md` and `DESIGN.md` are both in `docs/`. Impeccable finds them
  there. Keep the two together: with `PRODUCT.md` at the root it did not find `docs/DESIGN.md`.
- **Task 06:** product-category chart colors follow category sort order; no color column is planned.
- **Client (`TODO_CLIENT`):** logo, packaging photos, product photos; review of the Arabic sample copy and
  the feminine form of address; confirm the `1.234.567 دج` grouping and the palette against real
  packaging.
- **Repository:** the project folder is not a git repository yet.

From task 01:

- **Task 11, focus ring:** shadcn's focus classes (`ring-3 ring-ring/50`) use 50% opacity. DESIGN.md
  asks for a ring of at least 2px at full `--ring` opacity. Fix in the polish pass.
- **Task 11, small controls:** checkbox (16px), switch and radio are visually small. Their hit area needs
  to reach 44px through the label or padding. Check on device.
- **Task 11, Sonner position:** `top-center` was chosen so toasts do not cover the admin bottom tab bar.
  Confirm on a phone.
- **Shadcn CLI output:** `shadcn add` writes `import { cn } from "cn"` into components (the CLI did not
  rewrite it in this run). It was replaced with `@/lib/utils`. Check that import after each `shadcn add`.
  `form` is an empty stub in this registry, so `field` (react-hook-form compatible) was added instead.
  Tasks 04 and later should build forms with `Field` + `Controller`.
- **Next 16 `proxy`:** `middleware` was renamed to `proxy`. The auth guard is `src/proxy.ts`. The session
  logic is in `src/lib/supabase/middleware.ts`. The matcher covers `/admin/*` and `/login` only.
- **Missing env:** without `.env.local`, `/admin` and `/login` fail because the Supabase client reads env
  at request time. Pages without Supabase (`/order`, `/`) work without it.
- **`cacheComponents` on:** kept from the create-next-app defaults (`cacheComponents` and
  `partialPrefetching` in `next.config.ts`). Runtime data (cookies, DB) must sit under `Suspense`.
  Watch this in tasks 02–03.
- **Lint scope:** `.claude/**`, `.impeccable/**` and `docs/**` are excluded in `eslint.config.mjs`. They
  hold agent tooling scripts, not app code.
- **Package name:** `mery-lotus`. The default Next favicon is still in place (`src/app/favicon.ico`).
  Replace it with the logo later.

## Task 02 — Database

### How it was validated
- No Supabase CLI, Docker or Postgres on this machine. The migrations, the seed and the pgTAP tests
  were run in **PGlite** (Postgres in WASM) with `npm run db:test` (`scripts/db-test.mjs`). It first
  applies `scripts/pglite/supabase-stub.sql`, a small stand-in for Supabase: roles, `auth.uid()`,
  `storage.*` and Supabase's default grants. Result: all 7 migrations apply and 162 assertions pass.
- PGlite reports Postgres 19; Supabase runs 15/17. The SQL avoids features newer than 15. It is still
  not a real Supabase stack. **Task 12 must run** `supabase db reset && supabase test db` (local
  stack) or the tests against a staging project. Behaviour that needs two connections (two
  concurrent submits with the same idempotency key, concurrent refs) could not be tested in PGlite.
  The design relies on an advisory lock and a row lock on the year's counter.

### Applying it later
```
npx supabase init                      # creates supabase/config.toml; keeps migrations/ and seed.sql
npx supabase link --project-ref <ref>
npx supabase db push --include-seed    # first time; later pushes without --include-seed
npx supabase gen types typescript --linked --schema public > src/lib/database.types.ts
```
`config.toml` was not written by hand because its keys depend on the CLI version. After `gen
types`, the file will also list internal helper functions. Only the allow-listed ones are callable.
First admin: create the user in Supabase Auth, then insert it into `public.admins` (snippet at the end of
`seed.sql`).

### Assumptions (decided without asking)
- **Deposit**: `ceil(subtotal × deposit_percent / 100)` on the products subtotal (delivery excluded).
  It is due when `subtotal >= deposit_min_subtotal`, or always for wedding orders when
  `deposit_always_wedding`. Quotes get 0 (the admin sets it after pricing). Seed values are 30% and
  minimum 0 (`TODO_CLIENT`).
- **Initial status of form orders**: `awaiting_deposit` when a deposit is due, otherwise `new`
  (quotes are always `new`). The home list "new orders awaiting confirmation" (task 08) should show
  both statuses.
- **Wedding due date** = `max(today, event_date − wedding_ready_days_before)`; the seed uses 2 days
  (`TODO_CLIENT`). A wedding product requires an event date after today and at most 2 years ahead.
  Other orders: `today + max(prep_days)` in Africa/Algiers.
- **Quotes**: only the custom-quote lines are priced 0. Other lines in the same order keep their
  prices, and the delivery fee is charged.
- **Options**: at most one option per group (`group_name`); no group is mandatory. `price_delta` is
  `>= 0`, so there are no negative deltas (all money is `>= 0`).
- **Commune** is required only when the wilaya has communes in the DB (the sample seed is incomplete).
- **Delivery company**: the customer does not choose one. The default company is used if it serves
  that wilaya and type, otherwise the first active one. With no rate, create_order rejects with
  `ML_DELIVERY_UNAVAILABLE`. The catalog gives per-wilaya fees (`null` = not offered), so the form can
  hide wilayas without delivery.
- **Customers**: upserted by phone. An existing name is kept; an empty Instagram handle is filled in.
  Admin-created orders are also linked to a customer by phone (trigger).
- `payments.amount` and `expenses.amount` are `> 0` with no default, on purpose (a 0 payment means
  nothing). All other money columns follow `not null default 0 check (>= 0)`.
- **Cash on delivery** has no method of its own (the BRIEF enum is cash/ccp/baridimob/other). Record
  it as `kind = balance`, `method = cash`. If Mery wants COD as its own line in the breakdown, add a
  `cod` enum value (ask the client).
- **Outstanding** is a current snapshot, not tied to the period. **Delivered sales** count orders
  whose current status is `delivered` and whose `delivered_at` falls in the period. `delivered_at` is
  set or cleared automatically on status change.
- **Income by category**: each payment is split by the order's *current* line totals; the delivery
  fee and discount are spread with the lines. Full rule in the `finance_breakdown` comment.
  Percentages use largest-remainder rounding (they sum to exactly 100.0). They are `null` when any
  amount in the list is negative.
- `finance_trend(p_months, p_until)` has an optional `p_until` (default today), used by the tests.
- Tables added beyond BRIEF §5: `order_attachments` (deposit receipt, wedding reference, photos),
  `message_templates` (§4.8), `order_ref_counters` (internal, gapless refs per year).
- Errors: RPCs raise `ML_<CODE>` messages; the list and `dbErrorCode()` are in `src/lib/rpc-types.ts`.

### Follow-ups
- **Task 04**: call `check_rate_limit` with namespaced keys, and hash the IP (`order:ip:<sha256>`,
  `order:phone:<phone>`). For the receipt upload, create a signed upload URL at
  `orders/<order_id>/<random>.<ext>` in `order-uploads`, then insert an `order_attachments` row
  with the service role. Map `ML_*` codes to polite Arabic. The payload shape is
  `CreateOrderPayload`. Product image URLs come from the `product-images` public URL plus the path.
- **Task 05**: `ref`, `idempotency_key` and `created_at` are immutable. `subtotal` and `total` cannot
  be set; they follow the items, `delivery_fee` and `discount`. Deleting an order that has payments
  fails (FK restrict on `payments_order_id_fkey`), so the UI should explain it or offer cancel. A
  manual order inserted as order + items in separate requests logs `created` plus one `item_added`
  per line. For a single event, add an `admin_create_order` RPC in a new migration.
- **Task 06**: only one `is_default` delivery company is allowed (unique index). Rates have
  `home_enabled` / `office_enabled` flags. Admins are added through the service role (no client
  insert on `admins`). Load the official wilaya/commune list (CSV format in the `seed.sql` header).
- **Task 08**: KPI drill-down lists must use `shop_period_bounds(from, to)` so they select exactly what
  the finance RPCs counted.
- **Task 09**: `create_workshop_booking` in a new migration must follow the rule in
  `20261129120600_privileges.sql`: revoke from public/anon/authenticated, then grant to service_role.
  Seat overbooking is not enforced yet; bookings are not linked to customers or the blacklist; there
  is no booking balance view yet. Workshop payments are not written to `order_events`.
- **Task 12**: run the pgTAP suite on a real stack (see above), test concurrent double submit, check
  the storage policies on the hosted project, and run `grep` for the service key in `.next/static`.
- **Client (`TODO_CLIENT`)**: deposit percentage and minimum, wedding lead days, delivery companies
  and all fees (seeded at 0), WhatsApp number, CCP/BaridiMob payment text, real products/prices/options,
  the verified official wilaya and commune list, and whether COD needs its own payment method.
- **Dev dependency**: `@electric-sql/pglite` + `@electric-sql/pglite-pgtap` were added for
  `npm run db:test`. They are not used by the app.

## Task 03 — Auth, admin shell, PWA

### For later tasks
- **Guard**: start every admin page and admin Server Action with
  `const { supabase } = await requireAdmin()` (`src/lib/auth/admin.ts`). The admin layout checks too,
  but it does not run again on in-app navigation. Route Handlers should call `getAdminSession()` and
  answer 401 / 403 / 503. Only `signInAction` and `signOutAction` are open to non-admins.
- **Screens to fill**: sections use `PlaceholderScreen`; home sections are in
  `src/app/admin/(home)/page.tsx`. The "+" sheet already links to `/admin/orders/new`,
  `/admin/expenses/new` and `/admin/workshops/new`. Reshape each `loading.tsx` skeleton to match the
  real content, and replace the "قيد الإعداد" copy with true empty states.
- Shared pieces: `LotusMark`, `PageHeader`, `EmptyState`, `ErrorState`, navigation lists in
  `src/components/admin/nav-items.ts`.

### Assumptions (decided without asking)
- **PWA scope**: the service worker scope is `/admin`, but the manifest `scope` is `/`. `/login` and
  `/access-denied` are outside `/admin`; with a narrower manifest scope an installed iPhone app may
  open them in a separate browser view and fail to keep the session. Confirm on a real device.
- **Serwist**: the `serwist` library bundled by `scripts/build-sw.mjs` with esbuild (`prebuild`
  script), not the `@serwist/next` webpack plugin. Run `npm run build`; a bare `next build` skips the
  worker. It is registered in production only, and caches build assets and
  `public/admin-offline.html`, never pages or data.
- The manifest and icons are linked from `/login`, `/access-denied` and `/admin` only, so customers
  are not offered the admin app. `short_name` is "Mery's LotuS".
- Icons are placeholders drawn from the lotus line (`TODO_CLIENT`: logo). `favicon.ico` is unchanged.
- Non-admins are sent to `/access-denied` (Next's `forbidden()` is still experimental).
- Sign-out ends the session on the current device only.
- No "forgot password" screen (not in the brief). Passwords are reset from Supabase.
- Login rate limiting relies on Supabase Auth's own limits.
- The two-field login focuses the first invalid field instead of showing an error summary.
- The manifest `name` follows the task text. All new Arabic copy needs the client's review.
- Shared files changed: `package.json` (`serwist`, `esbuild`, `build:sw`, `prebuild`), `.gitignore`,
  `eslint.config.mjs`, `globals.css` (scroll padding above the tab bar), `lib/supabase/middleware.ts`
  (an Auth outage no longer redirects to `/login`; cookie changes survive the redirect),
  `ui/sheet.tsx` (optional `overlayClassName`).

### How it was checked
- Lint and build, then a browser run at 360px and 1280px against a **fake** Supabase server in a
  throwaway copy: sign-in errors, admin and non-admin routing, outage screen, sign-out, tabs, add
  sheet, skeletons, offline page. Not checked on a real Supabase project, a real phone, or a PWA
  install.
- Browser testing tip: use a strong test password. Chrome's leaked-password dialog silently swallows
  input in automated runs.

### Follow-ups
- **Task 11**: shared `Dialog`, `AlertDialog` and `Sheet` still blur the backdrop by default
  (DESIGN.md rules out blur); the built-in close buttons are labelled "Close" in English; the `Button`
  primary hover is `bg-primary/80` instead of `primary-hover`.
- **Task 12**: create the first admin (snippet in `seed.sql`), repeat the sign-in and non-admin checks
  on the real project, and install the PWA on iPhone and Android.

## Task 04 — Public order form

### Assumptions (decided without asking)
- **Options**: a group with two or more options must be chosen in the form; a group with a single
  option is an optional extra. The database still allows either.
- **Wedding**: one event per order. Opening a wedding product already in the cart edits that line.
  Quantity can be typed (up to 1000).
- **Delivery**: only wilayas with at least one delivery offer are listed; a single offer is selected
  automatically. The customer does not choose a company. Fees still at 0 show as `0 دج`.
- **Placeholders**: text containing `TODO_CLIENT` (descriptions, payment info, closed message) is
  hidden behind a neutral fallback. The WhatsApp buttons stay hidden until the number is set.
- **Turnstile**: skipped only outside production. A production build without `TURNSTILE_SECRET_KEY`
  refuses every order (fail closed), so preview deployments need keys (Cloudflare test keys work).
- **Redirect**: the browser opens `/order/success` after `submitOrder` returns, not through a server
  `redirect()`, because files are uploaded after the order exists.
- **Success page**: the summary shows only in the browser that sent the order (httpOnly `ml_order`
  cookie, 7 days, plus matching reference). A shared link shows the reference only.
- **Draft**: kept 14 days in `localStorage` on the customer's phone (including name, phone, address),
  cleared after sending. Chosen files are not saved.
- **Idempotency**: one key per draft. If a reply is lost and the cart is changed before resending, the
  first order is returned; the success page shows what was actually recorded.
- **Layout**: a product alone in its category spans both columns.
- All new Arabic copy needs the client's review, including the header line
  "أعمال يدوية تُحضَّر حسب الطلب".
- **Design process**: structure taken from `docs/DESIGN.md`; no concept round and no separate
  impeccable reviewer agent (reviewed in the same session from screenshots). One scoped detector
  ignore in `.impeccable/config.json` (`broken-image` on `file-upload.tsx`: local preview URL).

### Shared files
- Changed: `next.config.ts` only (`images.remotePatterns` for `**.supabase.co` product images).
- Reused from task 03: `components/lotus-mark.tsx`, `SheetContent`'s `overlayClassName`.

### How it was checked
- Lint, type check, build, `npm run db:test` (162 assertions).
- Browser runs at 320/360px in a throwaway copy against a **fake** Supabase (the real migrations in
  PGlite, a hand-written REST/storage layer): order with receipt, wedding quote with a failed upload,
  wilaya without communes, back navigation, draft restore, blacklisted phone, phone rate limit,
  honeypot, product switched off mid-order, triple click (one order), closed shop, catalog failure,
  Turnstile with Cloudflare test keys, production refusal without the secret. A script found no
  target under 44px and no horizontal scroll on the screens it measured.
- Not checked: real Supabase (storage upload and CORS in particular), a real phone or the Instagram
  in-app browser, Lighthouse / LCP.

### Follow-ups
- **Client / task 12**: the 5 orders per hour per IP limit may block honest customers, since mobile
  carriers share IP addresses, and refused attempts count too. Confirm or raise it.
- **Task 05**: show `order_attachments` through signed URLs. A file uploaded but never confirmed
  stays in `order-uploads` without a row.
- **Task 06**: the catalog is read on every request, so edits need no revalidation. A custom Supabase
  domain must be added to `images.remotePatterns`.
- **Task 09**: reuse `src/lib/anti-abuse.ts` (Turnstile, hashed IP key, hourly limit).
- **Task 11**: run Lighthouse on `/order`. Its first load was about 279 KB of gzipped JS against
  182 KB for the app's 404 page; lazy-loading the sheets and keeping `date-fns` out of the first
  chunk (it comes with `format.ts`) would reduce it. The phone's back button changes step but does
  not close an open sheet.
- **Task 12**: test the signed upload against hosted storage. `clientIp()` trusts `x-real-ip` /
  `x-forwarded-for`, which is right on Vercel only.

## Task 05 — Orders management

### For later tasks
- **Database**: new migration `20261129130000_admin_orders.sql` with `admin_list_orders`,
  `admin_create_order`, `admin_save_order_item`, `admin_delete_order_item`, `admin_close_order`.
  Other order edits are plain table writes under RLS in `src/app/admin/orders/actions.ts`.
- **Links**: an order is `/admin/orders/<id>`. The list reads `?status=`, `?q=`, `?overdue=1`,
  `?wedding=1`, `?category=`, `?from=&to=&by=due`, `?page=`.
- **Reuse**: `StatusChip` / `FlagBadges`, `ORDER_STATUS`, `dueState()`, `nextStep()`
  (`src/lib/orders/status.ts`), `countOrders()`.

### Assumptions (decided without asking)
- **Overdue**: the due date is the day the order must be ready. Late means the date passed while the
  status is new, awaiting deposit, confirmed or in production. "Due soon" is within 3 days. The same
  rule is in `admin_list_orders` and `dueState()`; task 08 should use it.
- **Delivered orders**: every change asks for confirmation, including a payment recorded after
  delivery (cash on delivery), photos, and moving the status away from delivered. The server and the
  line / close functions enforce it too.
- **Cancel / return**: when money was received, the admin must choose kept or refunded. A refund
  defaults to everything paid, can be partial, and is a `refund` payment. The decision is logged as a
  `deposit_decision` event.
- **Status**: any status can be picked; the order of steps is suggested, not enforced.
- **Payments** can be deleted (confirmed and logged) to fix a mistake; there is no edit. A payment
  dated before today is stored at 12:00 Algiers time.
- **No "delete order"** button: cancel instead (an order with payments cannot be deleted anyway).
- **Manual order**: wilaya optional (handed over in person, fee 0); mobile or landline accepted;
  switched-off products can be sold; free lines are allowed, with an optional category; empty price,
  fee, deposit and due date are computed in the database.
- **Lines**: an order keeps at least one. An order stays a quote while a custom-quote line has no
  price; the flag clears by itself. Pricing a quote does not set the deposit: the amounts sheet
  suggests the shop percentage.
- **Customer edit**: a new phone moves the order to that customer (created if needed). The customer
  record's name is not changed.
- **List**: 20 per page. Newest first; the confirmed, in production and ready tabs and the overdue
  filter sort by due date. The date range applies to the order date or the due date.
- Choosing "no delivery" on an order sets its delivery fee to 0.
- **WhatsApp**: values are filled from the order and editable before opening the chat; total and
  balance stay empty for unpriced quotes.
- Blacklisted customers are flagged; the admin can still create orders for them.
- All new Arabic copy needs the client's review.
- **Design process**: structure from `docs/DESIGN.md`; no impeccable interview, concept round or
  separate reviewer agents (reviewed in session from screenshots); unslop as a light polish pass
  (one icon stroke).

### Shared files
- `src/lib/database.types.ts`: the five new functions. `supabase/tests/database/01_rls_privileges.test.sql`:
  they were added to the `authenticated` allow-list. New test file `04_admin_orders.test.sql`.
- Reused from the order form without changes: `components/order/ui.ts`, `sheet-frame.tsx`,
  `qty-stepper.tsx`, `search-picker.tsx`, `upload-file.ts`, `fetchCommunes`.
- Products and settings routes were not touched.

### How it was checked
- Lint, build, `npm run db:test` (210 assertions, 48 of them for the order functions).
- Browser runs at 320, 360 and 1280px in a throwaway copy against a **fake** Supabase (the real
  migrations in PGlite under RLS roles, hand-written REST/auth/storage layer): list, search, tabs,
  overdue filter, status change and rollback on a stale status, cancel with partial refund, return of
  a delivered order, confirmation on a delivered order, add / edit / remove lines, quote pricing,
  payments, customer / delivery / date edits, photo upload and delete, WhatsApp link, manual order,
  signed-out redirect. A script found no horizontal scroll or small target on the list, detail and
  new-order screens at 360 and 320px.
- Not checked: real Supabase (PostgREST syntax, signed upload and signed view URLs), a real phone,
  `tel:` and WhatsApp on a device, the category filter and pagination in the browser (covered by
  database tests only).

### Follow-ups
- **Task 12**: apply the new migration and repeat the order flows on a real project.
- **Task 11**: tasks 05 and 06 each built admin form fields and action helpers
  (`components/admin/orders/form-fields.tsx` and `components/admin/forms/`, `lib/admin/action.ts`).
  Merge them.
- **Task 10**: a customer's orders can link to `/admin/orders?q=<phone>`.
- **Client**: should recording cash on delivery on a delivered order skip the confirmation?

## Task 06 — Products, categories, settings, delivery

### Patterns to reuse (task 07 and later)
- **Server Action**: `adminAction(schema, input, handler, { revalidate, dbMessages })`
  (`src/lib/admin/action.ts`) does requireAdmin → Zod → handler → Arabic database errors →
  `revalidatePath`. Throw `ActionError` for a refusal the admin should read. Use `.throwOnError()`
  on queries and `.select().single()` on updates, so a missing row is reported.
- **Schema**: one per form in `src/lib/schemas/`, built from `fields.ts` (`requiredText`,
  `optionalText`, `wholeNumber`, `amount`; Arabic-Indic digits accepted). Inputs hold strings and the
  action parses them again. Expenses need an amount above 0, so add a refine to `amount()`.
- **Form**: `useSchemaForm(schema, { defaults, action, success, onSuccess })` with the fields in
  `src/components/admin/forms/fields.tsx` (`TextField`, `MoneyField`, `SelectField`, …).
- **Add / edit sheet**: `FormSheet`, rendered only while open, with `useSchemaForm` inside it.
  Delete with `ConfirmButton`; instant switches with `ActiveToggle`; ordering with `useReorder` +
  `MoveButtons` and `saveSortOrder` (`expense_categories` is already in its list).
- **Uploads**: `createSignedUpload` / `assertUploaded` / `removeFiles` (`src/lib/admin/storage.ts`)
  and `uploadImage` in the browser. `receipts` is private (show with a signed URL); `uploadImage`
  re-encodes pictures, so a PDF receipt has to go through `uploadFile` directly.
- Keep forms fresh by keying them on their stored values (`key={JSON.stringify(defaults)}`): Next
  keeps visited pages alive, with their state.

### Assumptions (decided without asking)
- **Settings layout**: an index with one page per section, not a single long page.
- **Delete rules**: a product, category, delivery company, wilaya or commune that an order mentions
  cannot be deleted, only switched off. A category with products and a wilaya with communes cannot
  be deleted. The seven seeded message templates can be switched off, not deleted.
- **Prices**: edits apply to new orders only (order lines keep snapshots), so nothing is written to
  `order_events`.
- **Products**: a non-quote product needs a price above 0. Up to 10 option groups, 30 options per
  group, 8 photos. Photos are resized to 1600px (WebP, or JPEG where the browser cannot write WebP).
  Image `alt` text is not edited. The option "at least two = required" rule from task 04 is
  explained in the editor.
- **Saving a product** is several requests, not one transaction. A failed new product is removed; a
  failed edit can be saved again and ends in the same state. No migration was added in this task.
- **Delivery rates**: edited in place, saved together in one statement. "سعر موحّد" fills the rows
  shown (all, or the search result) and waits for the same save.
- **Admins**: invite by email, resend while the person has never signed in. An existing account is
  made admin only if it was created by an invitation. No removal or rename of admins.
- New page `/invite` (outside `/admin`): the invited person chooses a password there.
- Seed placeholders: text containing `TODO_CLIENT` starts empty in the form; a company name shows
  without the token, marked as needing a new name.
- Message preview uses made-up sample values, labelled as such.
- All new Arabic copy needs the client's review.
- **Design process**: structure from `docs/DESIGN.md`; no impeccable interview or separate reviewer
  agents (reviewed in session from screenshots); unslop used as a light polish pass on copy.

### Shared files
- `src/components/ui/sonner.tsx`: toasts now use the app font.
- `src/lib/auth/paths.ts`: added `INVITE_PATH`.
- Reused from the order form: `components/order/ui.ts`, `sheet-frame.tsx`, `upload-file.ts`,
  `lib/order/text.ts` (digits, search key, day counts).

### How it was checked
- Lint, build, `npm run db:test` (210 assertions, including the orders tests added in parallel).
- Browser run at 360px (one look at 1280px) in a throwaway copy against a **fake** Supabase (the real
  migrations in PGlite, queries run under RLS roles, hand-written REST/auth/storage layer): product
  create/edit/delete, photos, reordering, delete refusals, rate bulk set and validation, identity,
  logo, deposit, shop open/closed, wilaya and communes, templates, invitation and `/invite`.
- Not checked: real Supabase (PostgREST syntax, storage upload and CORS, invitation email), a real
  phone, Safari's JPEG fallback.

### Follow-ups
- **Task 12 / deployment**: in Supabase Auth, add `<site>/invite` to the redirect URL allow-list, keep
  public sign-up off, and set up custom SMTP (the built-in sender is heavily rate limited). Send a
  real invitation and open it. `SUPABASE_SERVICE_ROLE_KEY` is required for invitations.
- **Order form**: `settings.logo_path` is stored but `/order` still shows the lotus mark
  (`components/order/brand-header.tsx`).
- Removing an admin is not in the app (delete the `admins` row in Supabase).
- Wilaya and commune bulk import stays the CSV route in `seed.sql`; the screen adds communes by
  pasting one name per line.
- A custom Supabase domain must be added to `images.remotePatterns`.
- An upload that is never recorded stays in its bucket.
- **Task 11**: `AlertDialog` still blurs the backdrop.

## Task 07 — Expenses

### Assumptions (decided without asking)
- **Add / edit / quick-add:** one sheet (`ExpenseSheet`, FormSheet pattern from task 06). `/admin/expenses/new`, the "+" link, renders the same list with the add sheet already open; closing or saving it returns to `/admin/expenses`.
- **Categories:** managed from a "الفئات" sheet on the page (add, rename, switch off, reorder, delete when unused). Switched-off categories stay selectable only on expenses already filed under them.
- **Receipts:** private `receipts` bucket, `expenses/<uuid>.<ext>`. The browser compresses photos (2000px, WebP/JPEG) and sends PDFs as they are. The picker accepts JPEG, PNG, WebP and PDF; iPhone HEIC is converted by the browser when picked from Photos. A receipt is opened through `/admin/expenses/receipt/[id]`, a redirect to a 5-minute signed link, so the new tab works on phones.
- **Replacing or removing a receipt** deletes the old file after the row is saved.
- **Workshop link:** optional; choices are the 100 latest workshops by start date.
- **Filters:** a plain GET form (search, category, from, to) so the address keeps them. Search matches supplier or note only; characters that change the query pattern are dropped.
- **Month grouping and totals:** groups are built from the rows shown. The header card shows the current shop month (Africa/Algiers) and is computed by its own query, so it is not limited by the filters.
- **Money:** integer DZD. The amount must be greater than 0 (`amount().refine`). The date must be a real calendar day; the default is today in the shop zone.
- **Shared-file edits:** only one export added to `src/lib/admin/count.ts` (`countExpenses`). No migration and no change to `nav-items.ts`, the orders routes or the shared forms.

### Follow-ups
- **Audit trail (BRIEF §4.4 / §5):** `order_events.order_id` is NOT NULL, so expense edits are not logged. Needs a decision and a migration: an `expense_events` table, or a nullable `order_id`. Ask the client whether a history is wanted at all.
- **Pagination:** the list stops at 500 rows (newest first) and says so. Month totals in the list are only for the rows shown. Add paging or a yearly view if the shop grows past that.
- **Orphan receipts:** if a save is refused after the receipt reached the bucket, the file stays there. A cleanup job (files in `receipts/expenses` with no row) is still to write.
- **Receipt-only check:** the picker checks type and size; the bucket also enforces them (10 MB, the same MIME list).
- **Finance:** `finance_summary` / `finance_breakdown` already read `expenses`; nothing to change there. Task 08 can link to `/admin/expenses?from=…&to=…`.
- **Client (`TODO_CLIENT`):** the seeded categories and whether she wants a "supplier" list.
- **Not verified in a browser:** no Supabase project or phone here. `npm run lint` and `npm run build` pass; flows still need a check on a real stack (task 12).
- **Copy review (unslop, light pass):** the screen is built on DESIGN.md and shadcn primitives, with no emoji, uppercase labels or gradients. Copy is plain MSA; the heavier unslop process (direction, passes, story video) was not run because the audit found no heavy slop.

## Task 10 — Customers

### Assumptions (decided without asking)
- **Derived, no migration:** the list and detail add up `customers`, `orders` and `order_balances` in the app (`src/lib/customers/queries.ts`). Each table is read in pages of 1000 rows, because PostgREST caps a request at 1000. Once the shop has thousands of orders, replace this with a SQL view or RPC.
- **Name:** the saved customer name; when empty, the name on her latest order; when that is missing too, the phone.
- **Orders count** includes cancelled and returned orders. **Total paid** is payments net of refunds over all her orders, so it matches the finance income for the same payments.
- **Last order** is the latest order by creation time, shown in the shop zone.
- **List:** search by name (Arabic letter variants ignored) or by phone digits; sort by latest order, most orders, most paid, or name; 20 per page; state in the address bar.
- **Balance on each order** follows the order list rules: finished orders show "—", unpriced quotes "بعد التسعير", paid orders "مدفوعة".
- **Notes** are private, free text up to 1000 characters, edited in a sheet.
- **Blacklist:** blocking needs a reason (up to 200 characters, private to the admin). Lifting the block asks for confirmation and clears the reason. The order form already refuses blacklisted phones politely; the admin can still add an order by hand, as task 05 decided. Blacklist changes do not touch money, so they are not written to `order_events`.
- **WhatsApp** on the detail page uses the same template sheet as orders; the order-specific values (reference, total, balance, date) are left empty for the admin to fill in.
- **Phone and Instagram** are shown as on the order screen. The call button uses `tel:`.
- Copy: a light unslop pass on the Arabic strings only (the screens already follow DESIGN.md). The full unslop process was not run, since it is written for whole-screen redesigns with a direction step that waits for approval.

### Shared files
- `src/lib/admin/count.ts`: one export added, `countCustomers`.
- Reused without changes: `components/admin/orders/detail/section.tsx`, `template-sheet.tsx` (`WhatsappButton`), `status-chip.tsx` (`FlagBadges`, `StatusChip`), `components/admin/forms/*`, `lib/orders/queries.ts` (`loadTemplates`), `lib/orders/text.ts`, `lib/order/text.ts` (`searchKey`).
- Orders routes, finance and workshops were not touched. `nav-items.ts` already had the customers link.

### How it was checked
- `npm run lint` and `npm run build` pass.
- Not checked in a browser or on Supabase: no project here, so the RLS reads and the blacklist and note writes have not run against a real database.

### Follow-ups
- **Order detail:** the customer block on `/admin/orders/[id]` could link to `/admin/customers/<id>`. `loadOrderDetail` does not return the customer id yet, so this needs a one-field change in the orders routes. Left out to keep shared-file edits minimal.
- **Scale:** the list reads every customer and order on each request. Add a SQL view or RPC when the shop grows.
- **Client (`TODO_CLIENT`):** should a blacklisted customer's history stay visible in the list, or be filtered out? Should blocking be logged in an audit trail?
- **Copy review:** Arabic copy needs the client's review (as for all screens).
- **Browser run:** check the list, search, sort, pagination, notes, block and unblock flows at 360px and on Supabase (task 12).

## Task 08 — Finance and Home

### Assumptions (decided without asking)
- **Comparison with last month:** this month against the whole previous month. It says higher, lower or equal
  and shows last month's figure. It does not show the difference, because that is money math outside the
  database (DESIGN.md writes "أعلى من الشهر الماضي بـ …"). A difference, or a same-days comparison, would
  need SQL. Outstanding is a snapshot of today, so it has no comparison.
- **KPI cards** are the DESIGN.md ledger, not tiles. Home shows income, expenses, net profit and
  outstanding; delivered sales is on the finance page only.
- **Periods:** "this month" and "this year" are the whole calendar month and year in Africa/Algiers. A custom
  range accepts 2000 to 2099, is swapped if reversed and cut to 3660 days; broken values fall back to the
  current month up to today.
- **Trend:** always the 12 months ending with the current one, whatever the period; 6 shown first.
- **Donut:** nothing is added up in the app, so sources without their own color are separate grey slices and
  not one merged "أخرى". With the six seeded categories, توزيعات العروس is grey. No donut when a source is
  negative (the database gives no percentages then).
- **Drill-down:** income (filter by method), delivered and outstanding have lists under `/admin/finance/*`,
  30 per page. Expenses open `/admin/expenses?from=…&to=…`. Net profit opens a page with both parts. Rows of
  "income by source" are not links: a payment is split across categories, so it has no matching payment list.
- **Home, due this week:** unfinished orders (new to in production, the `dueState()` rule) due today or in the
  next 6 days, plus all late ones; earliest first, 20 at most. Ready orders are not listed.
- **Home, to confirm:** `new` and `awaiting_deposit`, newest first, 5 at most. One tap confirms, with undo; it
  asks first when the required deposit is not fully recorded. A quote offers pricing instead.
- **Home WhatsApp:** opens with the `order_received` or `deposit_request` template when it is switched on;
  empty for quotes.
- **Today's workshops:** active ones starting today; the section is hidden when there is none. Seats (not
  money) are summed in the app from bookings that are not cancelled.
- All new Arabic copy needs the client's review.
- **Design process:** structure from `docs/DESIGN.md`; no impeccable interview, concept round or reviewer
  agents (reviewed in session from screenshots); unslop as a copy-only polish pass.

### Shared files
- `src/lib/orders/status.ts`: `UNFINISHED` is now exported. Nothing else outside the finance and home files.
- Reused: `PageHeader`, `Money`, `StatusChip` / `FlagBadges`, `ConfirmDialog`, `changeStatus`,
  `countOrders`, `countExpenses`, `FinanceSkeleton`, `HomeSkeleton`. No migration. Expenses routes untouched.

### How it was checked
- `npm run lint`, `npm run build`, `npm run db:test` (286 assertions, including the workshop tests added in
  parallel).
- Browser runs at 320, 360 and 1280px in a throwaway copy against a **fake** Supabase (the real migrations in
  PGlite under RLS roles, hand-written REST/auth layer), **without** the later workshops migration: home,
  finance, chart tooltips, 6 / 12 months, a loss month, broken addresses, empty states, confirm / undo /
  deposit question. The income, CCP, delivered and outstanding lists each added up to the database total.
  A script found no horizontal scroll or small target on the screens it measured.
- Not checked: real Supabase (the embedded selects in `lib/finance/queries.ts` and `lib/home/queries.ts`),
  a real phone, opening the filtered expense list from finance, a failed confirm.

### Follow-ups
- **Task 09:** point workshop payments (finance income list) and "today's workshops" at the workshop's own
  page, and consider `workshop_stats.booked_seats` and one shared seat counter.
- **Client:** unpaid workshop bookings are not part of المبالغ المتبقية (BRIEF §4.5 counts open orders). Should
  they be?
- **Client:** is last month's figure enough, or does she want the difference in dinars?
- **Task 12:** repeat these screens on a real project with the workshops migration applied.

## Task 09 — Workshops

### Database
- New migration `20261129150000_workshops.sql`: `create_workshop_booking` (service role only),
  `get_public_workshop` (anon read), views `workshop_booking_balances` and `workshop_stats`, and
  triggers for seat price and amount, seat capacity, refund limit and audit.
- `workshop_bookings.unit_price` is new (seat price at booking time). `amount_due = null` means
  "seats × that price, computed by the database"; its default was dropped.
- `order_events.order_id` is now nullable and `workshop_booking_id` was added (one of the two is set,
  no foreign key, so history outlives a deleted booking). This changes the premise of the task 07
  audit follow-up: expense events could be added the same way.

### Assumptions (decided without asking)
- **Public limit:** 5 seats per phone number per workshop through the form. The admin may add 1 to 100
  seats per booking.
- **Rate limits:** 5 bookings an hour per IP, 3 per phone (same pipeline as the order form).
- **Open for booking:** active, "الحجز عبر الرابط" on, and not started yet. The shop's "orders closed"
  switch does not affect workshops.
- **Blacklist:** a blacklisted phone gets the same neutral refusal as on the order form. A booking links
  to an existing customer by phone but never creates one (customers are derived from orders).
- **Capacity** binds the admin too: to add someone to a full workshop, raise its seats first.
- **Amounts:** the admin may type another amount, including 0. A new seat price applies to new bookings
  only.
- **Cancel, not delete:** bookings are cancelled and can be restored. Money received stays in income
  until a refund is recorded. A refund above what the booking paid is refused by the database.
- **Deleting a workshop** works only with no active booking and no payment; otherwise switch it off.
- **Notes** of a workshop are public: the form labels them "تفاصيل الورشة" and says clients read them.
- **Payment:** no deposit rule or CCP text on the booking page; the confirmation says the shop will make
  contact about payment.
- **Dates:** one date with a start and an optional end time, Africa/Algiers. "Upcoming" includes today.
- **Attendance** is one checkbox per booking, not per seat.
- **Public page:** the confirmation replaces the form in place (a reload shows the form again). Link
  previews use a generic title, not the workshop's.
- All new Arabic copy needs the client's review.
- **Design process:** structure from `docs/DESIGN.md`; no impeccable interview, concept round or
  reviewer agents (reviewed in session from screenshots); ui-ux-pro-max checklist (its search had no
  match); unslop as a light copy pass.

### Shared files
- `src/lib/database.types.ts` (new column, views, functions, nullable audit target),
  `src/lib/rpc-types.ts` (workshop types, 7 error codes),
  `supabase/tests/database/01_rls_privileges.test.sql` (`get_public_workshop` in both allow-lists).
- Imported without changes: `countSeats` (`lib/finance/text.ts`), `ChoiceChips` / `chipClass`, the task 06
  form and action helpers, `lib/anti-abuse.ts`, and order-form components.
- Finance, home, customers routes and earlier migrations were not edited.

### How it was checked
- `npm run lint`, `npm run build`, `npm run db:test` (286 assertions, 76 in `09_workshops.test.sql`,
  including workshop income under "الورشات" in `finance_breakdown`).
- Browser run at 360px (spot checks at 320 and 1280px) in a throwaway copy against a **fake** Supabase
  (the real migrations in PGlite under RLS roles, hand-written REST/auth layer): booking errors,
  success, triple tap (one booking), blacklisted phone, full / past / private states, honeypot, phone
  rate limit; admin attendance, payments, refund limit, cancel, restore into a full workshop, seat
  guards, create / edit / delete. One bug found and fixed: saving a workshop opened from "+" returned
  to the list.
- Not checked: real Supabase (embedded selects in `lib/workshops/queries.ts`), a real phone or the
  Instagram browser, the Turnstile widget on this page (no keys), the per-IP limit, two bookings at the
  same instant (PGlite has one connection).

### Follow-ups
- **Links (task 08 files):** the finance income list and "ورشات اليوم" on home still open
  `/admin/workshops`; point them at `/admin/workshops/<id>`.
- **History:** booking events are written to `order_events`, but no screen shows them yet.
- **Customers (task 10 files):** their totals and screens ignore workshop bookings and payments, and a
  person with no order cannot be blacklisted.
- **Task 12:** apply the migration on a real project; test concurrent bookings, Turnstile and both rate
  limits.
- **Client (`TODO_CLIENT`):** seats per phone, whether workshops need a deposit, and whether the booking
  page should show payment instructions.

## Task 11 — Design polish

### Assumptions (decided without asking)
- **No questions asked**, as instructed: impeccable's interview and approval steps and unslop's
  "show the direction and wait" step were replaced by these notes. The direction stayed the one in
  `docs/DESIGN.md`; unslop ran in polish mode (the audit found light slop, so palette, type, layout
  and lotus stayed). No story video, no generated images.
- **Order page**: headed by the customer's name (reference under it) with the items in the top card.
  A quote's main button is "تسعير الطلبية". Moving a new or waiting order to a committed status
  asks first when it has no price or the required deposit is not recorded. A status change can be
  undone from its message (not for cancel / return).
- **Public order header** is side by side and the category chips are one scrolling row, so products
  start higher. The running total includes delivery from step 2 and says so.
- **Payment text**: shown line by line; a line with six or more digits gets a copy button for that
  number. The text is still one free field in settings.
- **Unpriced quotes** show "بعد التسعير" instead of "0 دج" (lists, order page, customer page).
- **Wording**: customer messages in `seed.sql` now address one woman. "المسؤولون" became
  "حسابات الإدارة". "تاريخ الطلب" became "تاريخ الطلبية". Errors use "تحققي من اتصال الإنترنت ثم
  أعيدي المحاولة" and no "يرجى". All copy still needs the client's review.
- **Customer page**: workshop bookings are matched by phone number or customer link and listed with
  their payments in a separate card. "المدفوع على الطلبيات" excludes workshops, and so does the
  customer list.
- **Favicon**: the default Next.js icon was replaced by a lotus placeholder (`src/app/icon.svg`,
  `TODO_CLIENT`: logo).
- **Loss margin** is still shown (BRIEF §4.5 defines it), although "-885%" reads harshly.

### Shared components (use these; do not add copies)
- Admin inputs: `components/admin/forms/controls.tsx` (value / onChange) and `fields.tsx` (the same
  controls bound to react-hook-form); `choices.tsx` (`ChoiceChips`, `CheckRow`).
- `forms/confirm-dialog.tsx` (the one confirmation; `ConfirmButton` uses it), `forms/buttons.tsx`
  (`SubmitButton`, `SaveBar`).
- `admin/pagination.tsx`, `admin/search-input.tsx`, `admin/payment-line.tsx`,
  `admin/workshops/booking-state.tsx`, `components/chip.tsx` (`chipClass`),
  `components/field-message.tsx`, `components/page-error.tsx`.
- Buttons: never add `outline-none` beside `focus-visible:outline-*` (Tailwind v4 then draws no
  focus ring). `focusRing` in `components/order/ui.ts` already hides the default outline.

### Database
- No migration changed. `supabase/seed.sql` changed copy only. A database seeded before this task
  keeps the old closed message, wedding description and templates (`on conflict do nothing`): edit
  them in settings, or reseed an empty project.

### `/order` performance (Lighthouse 12.8, mobile, local production build, fake backend)
- Before: performance 84–89, FCP 1.2–1.6 s, LCP 3.7–4.2 s, CLS 0, TBT 40–140 ms.
- After: performance 87–89, FCP 1.2 s, LCP 3.7–4.0 s, CLS 0, TBT 80–140 ms; accessibility, best
  practices and SEO 100. With applied (DevTools) throttling: LCP 2.4–2.9 s.
- Done: the product and cart sheets load on demand, date-fns left the first chunk (about 27 KB
  gzipped less referenced by the first HTML).
- **The brief's LCP < 2 s on 4G is not met on Lighthouse's slow-4G profile.** Not applied:
  `experimental.inlineCss` gave LCP 2.1–2.2 s and score 99 with applied throttling, but 3.9–4.2 s
  (no better) in the default simulated mode, is experimental and stops CSS caching for every page.
  Preloading only the Arabic font subset made FCP worse. Measure on Vercel with real photos and a
  real phone (task 12) before deciding.

### How it was checked
- impeccable critique (two isolated reviewers: design 26/40 and detector / audit 16/20, both on the
  build before the fixes) and the finish reviewer on the fixed build: eight fixes, one regression
  from them, then `ship` for those items (not a verdict on every surface; the 12-month chart was
  not in its captures, and was checked by script). The critique snapshot was not saved
  (project-wide target). Its screenshots (synthetic test data) are in `.impeccable/review/`
  (added to `.gitignore`).
- A script focused every control on 20 screens at 360px and found a focus ring on each.
- Lint, build, `npm run db:test` (286 assertions).
- Browser runs at 320, 360 and 1280px against a fake Supabase (real migrations and seed in PGlite):
  order submit, validation, pickers, guarded confirm and undo, quote pricing link, expense add and
  filters, customer search and sort, booking payment, delete confirm, public booking, empty,
  loading and error states.
- Not checked: real Supabase, a real phone, the Instagram browser, screen readers, PWA install.

### Earlier follow-ups closed here
Task 01 (focus ring, small controls), task 03 (blur, English close labels, button hover), task 04
(Lighthouse, lighter first load), task 05 (duplicate form helpers), task 06 (dialog blur), task 09
(workshop links; workshop bookings on the customer page), task 10 (order page links to the
customer). Still open: the shop logo on `/order`, workshop booking history has no screen, a person
with bookings but no order has no customer page.

### Follow-ups
- **Task 12**: repeat on a real project; check the toast position and the sheets on a phone (task 01
  follow-ups); run Lighthouse on the deployment.
- **Settings delivery text**: separate fields for CCP and BaridiMob would be safer than parsing one
  text.
- **Charts**: توزيعات العروس is grey in the income donut (sixth category, DESIGN.md color rule), and
  one very large expense flattens the other bars. Ask the client.
- Unused shadcn components (`alert-dialog`, `avatar`, `calendar`, `card`, `dropdown-menu`,
  `popover`, `radio-group`, `select`, `tabs`, `badge`) are not shipped; remove in a cleanup.


## Task 12 — QA and security gate

Full results, fixes and the triage of every earlier follow-up: `docs/QA_REPORT.md`. Setup, deploy, crons,
backups and the handover checklist: `README.md`.

### Decisions (taken without asking)
- **Expense audit:** a separate `expense_events` table (created / updated / deleted, old and new values,
  actor), written by trigger, read-only for admins, no foreign key so history outlives a deleted expense.
  Chosen over making `order_events` generic: order and booking history readers stay unchanged. Existing
  expenses got one starting `created` event. No screen shows it yet.
- **Order refund cap in the database:** refunds of an order can never exceed what it received
  (`order_payments_guard`, `ML_REFUND_TOO_HIGH`), the same rule bookings already had. Consequence: a
  deposit that has been refunded cannot be deleted or lowered until its refund is deleted; the order
  screen says so.
- **Orphaned uploads:** cleaned by a weekly Vercel Cron job (`/api/cron/cleanup-uploads`) using
  `storage_orphans()`: only the known folders (`orders/`, `expenses/`, `products/`, `branding/`), only
  files older than 2 days, at most 500 per run, deleted through the Storage API. Chosen over
  delete-on-failure in each action because it also covers closed tabs, deleted orders and products.
- **Keep-alive:** `/api/health` (service role, one `settings` read, answers `{ ok }`), daily cron. Both
  cron routes require `CRON_SECRET` and refuse everything while it is unset.
- **Concurrency proof:** `scripts/db-concurrency.mjs`, run by `npm run db:test` when `DATABASE_URL` is
  set (otherwise SKIPPED) and by `npm run db:concurrency`. It could not be run on a real server here (no
  Postgres or Docker; installing one was not permitted). Its logic was checked on PGlite behind
  pglite-socket, which serialises transactions: every check passed except the four that require real
  lock waits. Dev dependency added: `postgres` (no install scripts, no dependencies).
- **`/order` performance:** catalog cached in the static shell (`getCachedCatalog`, revalidate 5 min,
  expire 1 h, tag `public-catalog`, expired by every admin action under `/admin/products` and
  `/admin/settings`). A failed read is returned as `null` with a zero cache life, so an outage is never
  cached. The browser corrects a cached "today" only when the phone says it is the next day
  (`useShopToday`). `getPublicCatalog()` (per request) stays for the success and workshop pages.
  Result: LCP 1.9 s on a 4G profile, still 3.9 s on Lighthouse's slow-4G default (bytes-bound).
- **"4G" profile** for the BRIEF target: 9 Mbps, 170 ms RTT, 4× CPU (WebPageTest-like 4G).
  Lighthouse's default mobile profile is "slow 4G" (1.6 Mbps); both are reported.
- **Rate limits:** 10 orders / bookings per IP per hour (was 5), 3 per phone unchanged. IP keys are an
  HMAC keyed with the service-role key (a plain SHA-256 of an IPv4 address is reversible).
- **Security headers** for every page: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`,
  `strict-origin-when-cross-origin`, a small `Permissions-Policy`; `X-Powered-By` off. No full CSP yet.
- **Vercel region** pinned to `cdg1` (Paris) in `vercel.json`; the README asks for the Supabase project in
  Paris (eu-west-3). Change both together if needed.
- **Unused shadcn components** removed from `src/components/ui/` (alert-dialog, avatar, badge, calendar,
  card, dropdown-menu, popover, radio-group, select, tabs). Their npm packages (`react-day-picker`, Radix)
  were left in `package.json`; `radix-ui` is still used. `npx shadcn add <name>` brings any of them back.
- `.gitignore` now keeps `.env.example`.

### Follow-ups
- **Before launch (needs the client's accounts):** the list in `docs/QA_REPORT.md` → "Before launch"
  (real-database tests and `db:concurrency`, auth settings, hosted storage, phone and Instagram browser,
  PWA install, Lighthouse on the deployment).
- **Still open, low priority:** shop logo on `/order`; separate CCP and BaridiMob fields; history screens
  for expenses and bookings; customers with bookings only; SQL view for the customer list; expense list
  paging past 500 rows; nonce-based CSP.
- **Client questions** collected in the QA report's follow-up table (rows marked "Client").

### Turnstile removed (owner's decision, after the task 12 review)
- The owner does not want a captcha on the public forms. Cloudflare Turnstile was removed entirely:
  widget component, server verification, `turnstile_token` in both schemas, the "captcha" error
  messages, and both env variables. This departs from BRIEF §3 ("Anti-abuse: Cloudflare Turnstile");
  `CLAUDE.md` was updated so later sessions do not add it back.
- What still protects `/order` and `/atelier`: Zod validation, the honeypot field, hourly rate limits
  (10 per IP, 3 per phone), the blacklist, idempotency keys, and the database's own checks and pricing.
- Remaining risk: a script that rotates IP addresses and phone numbers can still send fake orders. If that
  happens, lower `ORDERS_PER_IP` / `BOOKINGS_PER_IP`, blacklist the phones, or bring a captcha back
  (the removed code is in the history of this task: `components/order/turnstile.tsx` and
  `verifyTurnstile` in `lib/anti-abuse.ts`).

## Task 13 — Team audit and fixes

Plan: `docs/tasks/13-audit-and-fix-team.md`. Findings: `docs/audit/1-5`. Triage, including what was
deferred or rejected and why: `docs/audit/0-triage.md`. What each team changed: `docs/audit/fix-*.md`.

### Decisions (taken without asking)
- **Outstanding (المبالغ المتبقية)** now leaves out unpriced quotes. Unconfirmed orders (`new`,
  `awaiting_deposit`) still count, as BRIEF §4.5 defines it; changing that is a client question (S5).
- **Deposit** is never above the order total: capped by `admin_create_order` and after line edits, and
  refused by `saveAmounts`. A direct table write can still exceed it.
- **Admins cannot delete orders** (privilege revoked): cancel instead, as the UI already does.
- **Rate limits:** per phone 5 an hour; per IP 10 an hour and 30 a day (orders and bookings each); 2
  bookings per IP per workshop per day; 20 sign-ins per IP per hour. Every attempt counts.
- **Amounts in admin fields:** only whole dinars; a trailing `.00` / `,00` (also `٫٠٠`) is accepted and
  dropped, any other decimal is refused.
- **Customer list** hides customers with no order left, except blacklisted ones.
- **Template variable labels** unified: اسم الزبونة، رقم الطلبية، المجموع، المبلغ المتبقي، موعد الجاهزية.
- **Ponytail** skills installed globally (`~/.claude/skills/ponytail*`, v5.3.3, skill files only — no
  hooks or plugin).
- Supabase CLI 3.x is local by default: every remote command in the README carries `--remote`.

## Task 14 — Photo requests and the catalog switch

Owner request: a customer can send a picture of a product (an Instagram screenshot, a photo) instead
of, or with, catalog products; the owner can switch photo requests and the product list on and off.
Designed by a consult round (DB/security, UX, QA), built, then reviewed by QA (code + browser).

### Decisions (taken without asking)
- **Two switches** in settings → استقبال الطلبيات → «ما يظهر في نموذج الطلبية»: `catalog_visible`
  (default on) and `photo_requests_enabled` (default **on**, the feature the owner asked for). The
  database refuses both off (`settings_intake_channel`); to stop orders she closes the form.
- **Hidden catalog = not sent:** `get_public_catalog` returns no category or product, and
  `create_order` refuses catalog lines (`ML_CATALOG_HIDDEN`). The page then opens on the photo form.
- **A photo request is one free placeholder line** «طلب بالصورة» (no product, custom quote, price 0),
  so no order has zero lines: the order is a quote until the owner prices that line (as for custom
  products), and the admin screens, finance and line guards work unchanged. The photo line counts in
  the 30-line limit (29 catalog lines with it).
- **Description** required, 3–500 characters (counted as the database counts them), stored in
  `orders.photo_request` and in the `created` event. **Photos:** 1–3, images only, 10 MB, kind
  `request_photo`, uploaded after the order like the receipt. No quantity control: she writes it in
  the description; the owner sets qty and price on the line.
- A photo request has **no deposit** at creation (quote rule), even with a wedding product; the owner
  sets the deposit after pricing, as for other quotes.
- Before the migration is pushed, the new flags are absent from the catalog and the form behaves as
  before (feature invisible).

### Follow-ups
- All 13 migrations are on the real project. They had been pasted into the SQL Editor, so on
  2026-12-01 each was checked read-only on the database, then recorded with
  `supabase migration repair --status applied … --remote`; `db push --remote --dry-run` now reports
  "up to date". From now on: `npx supabase db push --remote` only.
- `src/lib/database.types.ts` stays hand-written (new columns checked against the real database).
  The generated file (`gen types --remote`) lists the audit helpers `_item_audit`,
  `_payment_audit`, `_booking_audit`, `_expense_audit` as required computed fields of each row and
  makes `workshop_bookings.unit_price` required on insert (a trigger fills it), which would need
  type changes in several working files. Revisit only if those are worth it.
- The 3-photo limit is enforced by the server action, not by a constraint: two simultaneous
  `confirmUploads` with the same key could record more (bounded by the 5-file folder cap).
- Photos are sent at full size (up to 3 × 10 MB on mobile data): consider shrinking them in the
  browser before upload.
- The customer's Arabic copy for this feature needs the client's review.
- Pre-existing (found by the browser QA, not caused by this task): the «تراجع» button of the undo
  toast cannot be tapped while the cart sheet is open (the sheet's modal layer blocks it). Undo from
  step 1 works. Fix in `cart-sheet.tsx` / `sheet-frame.tsx` (e.g. close the sheet on delete, or let
  the toaster sit above the modal layer).

### Hotfix: `normalize_phone_dz` broken by the SQL Editor (2026-12-01)
- The migrations were applied by pasting them into the Supabase SQL Editor. `normalize_phone_dz`
  (public_rpcs, audit_fixes) had the direction marks U+200E/U+200F/U+202A-202E/U+2066-2069 written
  literally in its regex; the paste can drop or alter invisible characters, which leaves an invalid
  range and makes every call fail. Symptom: the admin orders page shows «تعذّر تحميل الصفحة»
  (React #441 in the browser), because `admin_list_orders` always calls it; `create_order` too.
- `20261201120000_phone_marks_escaped.sql` redefines it with `\uXXXX` regex escapes only (ASCII
  source, safe to paste); `15_phone_marks_escaped` checks the source and every mark.
- Migrations applied through the SQL Editor are not recorded in `supabase_migrations`: a later
  `supabase db push` would try to run them all again. Prefer `supabase db push --remote`, or mark
  them applied with `supabase migration repair --status applied <version>`.

### Hotfix: admin orders page crash on Vercel (2026-12-01)
- Real cause of «تعذّر تحميل الصفحة» on `/admin/orders` (Vercel log: "Refs cannot be used in Server
  Components, nor passed to Client Components"): `order-list.tsx` spread the whole order row into
  `<OrderTotal>` / `<OrderBalance>`. The row has a `ref` field (the order reference), which React 19
  reads as a React ref. It only fails once the list has orders. Same pattern in
  `customer-orders.tsx`. Both now pass explicit props. Rule: never spread a DB row with a `ref`
  (or `key`) column into JSX.
- The `normalize_phone_dz` hotfix above stays: harmless, and it makes the function safe to paste.

## Task 15 — Logo and decoration (2026-12-24)
- Logo source: a 986x610 JPEG of her card. The mark is a curve fit of its centre lines; the handwriting is
  a smoothed trace. If she has the designer's vector file (AI, SVG, PDF), use it in `scripts/brand/logo.json`.
- Rebuild the brand files with `node scripts/brand/build.mjs`. The logo uploaded in the admin settings is
  still not shown on `/order`.
- Follow-ups (client): real delivery fees (customers see 0 دج today), payment details, photos for the
  products without one, confirmation of the 30% deposit.
- Follow-ups (conversion): products with a photo first, a WhatsApp link on the first screen, the
  option names on the cards, the deposit mentioned before step 3.
- Follow-ups (SEO, once the domain is known): `robots.ts`, `sitemap.ts`, a title per workshop.

## Task 16 — Store, offers, reviews, stock (2026-12-24)
### Deployment order
1. Apply `20261224120000_storefront.sql` to the real project. The old code keeps working with it (by reading; not run).
2. Then deploy the code. The other way round, the store pages build but only show a retry.
3. Check the canonical links and `/sitemap.xml`: the site URL comes from `VERCEL_PROJECT_PRODUCTION_URL`.

### Decisions
- The spec, contract and design direction are in `docs/tasks/16-storefront.md`.
- A coupon never applies to a discounted product, a bundle or a quote line. The cart preview does not check
  "once per phone" (it would reveal who used a code): `create_order` does, when the order is sent.
- A coupon's amount is fixed when the order is placed. If the owner removes lines it is capped at what is
  left, and the order page asks her to review it; it is not recomputed.
- A ribbon published with an offer follows it: same dates, off when the offer is stopped, deleted, or
  its amount or code changes (the old text would be wrong). A
  ribbon made with «نشر إعلان» on an existing offer is separate and must be stopped by hand.
- A cached page may show a scheduled discount up to 5 minutes late. Prices charged are always exact.
- A refused order brings the current catalog back with it. Do not use `updateTag` in `submitOrder`: right
  after a deployment it restarted the form and lost the message explaining the refusal.
- `ml.order-sent.v1` (localStorage) keeps the lines of a send without an answer, so a repeated send never
  swallows what was added to the cart since.

### Follow-ups
- Link ribbons made with «نشر إعلان» to their offer, so they stop with it too.
- Reopening a cancelled order can take a coupon one use above its limit (owner only): add a warning.
- Saving a discount is several writes, not one transaction; it stays off until its products are saved.
- In orders typed by the owner, ready pieces still count preparation days, and the suggested deposit uses
  the subtotal before the discount.
- An unknown review link answers 200 with a notice (noindex), not 404.
- `scripts/db-concurrency.mjs` passed on a throwaway local Postgres; it does not cover `admin_create_order`.
- Client: delivery fees (0 دج today, 5 wilayas), payment details, 30% deposit, photos, stock counts, review
  of the Arabic copy.
