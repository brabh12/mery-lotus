# Audit 5: clean code (the "Lean" part)

Date: 2026-11-29. Audit only: no project file was changed except this report.

**What this repo does:** an Arabic, phone-first shop system for Mery's LotuS. Customers order on
`/order` and book workshops on `/atelier/[id]`. The owner runs orders, payments, expenses, workshops,
customers and finance from an installable admin under `/admin`. Next.js 16 + Supabase (prices, totals
and money rules live in Postgres).

**Load assumed:** one shop owner (maybe one helper) in the admin, tens to a few hundred customer
visits a day. So this report is about code a new developer must read and keep in step, not about speed.

**How it was checked:** `npx knip@5` (no config, no install scripts, read only) for unused files,
exports and dependencies, then every hit checked by hand with `grep` over `src/`, `scripts/`,
`supabase/`, `next.config.ts`, `globals.css`, `components.json` and `package.json`. Duplicates were
found by grepping for the same regexes, constants and function bodies, and by reading the helper
folders (`src/lib/**`, `src/components/{order,admin/forms,ui}`) and the action files. Nothing was
built or run. Knip false positives that were ruled out: `src/sw/admin-sw.ts` (bundled by
`scripts/build-sw.mjs`), `serwist` (imported by that worker), `@tailwindcss/turbopack`
(`next.config.ts` loader), `shadcn` (`@import` in `globals.css`), `tw-animate-css` (CSS import).

Labels: **Should fix** = duplication that must change together, dead code, or a name or comment that
misleads. **Nice to have** = shorter or tidier, low risk either way. Lines saved are estimates.
The non-negotiables in `CLAUDE.md` (RTL, logical classes, integer DZD, Africa/Algiers, security
pipeline) are not touched by any finding.

---

## (a) `supabase/` and `scripts/`

This part is in good shape. Every SQL function is called (from SQL, tests or `src/`), no migration
redefines an earlier function (no `create or replace` anywhere), and every table and view is used.
The scripts have no dead code.

**L1. Comment still lists Turnstile** — Should fix
- Where: `supabase/migrations/20261129120300_public_rpcs.sql:279-281`
  ("the /order server action calls it after Zod, honeypot, Turnstile and rate limits").
- Proof: Turnstile was removed on purpose (NOTES, task 12; `src/lib/anti-abuse.ts:1-3` says "no
  captcha"). `grep -ri turnstile src scripts supabase` finds only this comment.
- Fix: drop the word "Turnstile," from the comment. A comment-only edit does not change the schema.
- Saved: 0 lines (one wrong statement gone).

**L2. Arabic search folding written twice, and the two already differ** — Nice to have
- Where: SQL `admin_list_orders` (`20261129130000_admin_orders.sql:227-240`: `v_from_chars`,
  `v_marks`) and JS `searchKey()` (`src/lib/order/text.ts:40-49`, used by the customer list).
- Problem: JS also drops a leading "ال" and the small alef (U+0670); SQL does not. Case: searching
  "زهراء" finds "الزهراء" on the customer list but not on the order list.
- Fix: when `admin_list_orders` is next replaced by a migration, copy the two missing rules into it
  and add a one-line comment in both places pointing at the other. Do not add a migration only for this.
- Saved: 0 lines; stops the drift.

**L3. Two admin-guard functions with near-identical names** — Nice to have
- Where: `_require_admin()` (`20261129120400_finance.sql:25-36`, lets `service_role`/`postgres` in,
  used by invoker functions) and `_assert_is_admin()` (`20261129130000_admin_orders.sql:19-31`,
  admins only, security definer).
- Problem: a new developer cannot tell from the names which one to call; picking `_require_admin` in
  a security definer function would let the service role through where it was not intended.
- Fix: no code change now. In the next migration that touches either, add one comment line above
  each saying when to use it. (Merging them needs a migration and changes behaviour: not worth it.)
- Saved: 0 lines.

Left out in (a): `admin_list_orders` computes day bounds inline instead of `shop_period_bounds`
(`admin_orders.sql:267-273`, same result); `_assert_order_refunds` and `_assert_booking_refunds` are
twins (fine: separate tables, both needed); `scripts/db-test.mjs:60` and `:68` repeat one regex.

---

## (b) Public side: `src/app/order`, `src/app/atelier`, `src/components/order`, `src/components/atelier`, `src/lib/order`

**L4. `submitOrder` and `submitBooking` repeat the abuse pipeline** — Nice to have
- Where: `src/app/order/actions.ts:30-35, 53-63` and `src/app/atelier/actions.ts:14-19, 36-46`.
- Proof: same failure union (`invalid | rejected | rate_limited | unavailable | DbErrorCode`), same
  honeypot check, same "IP first, then phone" `allowHourly` pair; only the scope word and the limits
  differ. The comment at `atelier/actions.ts:29` already says "Same pipeline as submitOrder".
- Fix: one `allowSubmit(scope, phone, perIp, perPhone)` in `src/lib/anti-abuse.ts` and one exported
  `PublicFailure` type; both actions call it. Keep the limits where they are.
- Saved: about 10 lines; a future limit change happens once.

**L5. A file holding one constant** — Nice to have
- Where: `src/lib/order/last-order.ts` (3 lines: `LAST_ORDER_COOKIE`).
- Proof: imported only by `src/app/order/actions.ts:8` and `src/lib/order/last-order-summary.ts:5`,
  both server code.
- Fix: move the constant (and its comment) into `last-order-summary.ts`, import it from there, delete
  the file.
- Saved: 1 file, 3 lines.

Public-side items that belong to a shared fix are listed in (d): UUID regex copies
(`last-order-summary.ts:8`, `src/lib/workshops/public.ts:8`), the digit converter, the plural
counters, `addDays`, and the drop-`export` list (`PriceLabel`, `STEP_NAMES`, `weddingSchema`).

---

## (c) Admin side: `src/app/admin`, `src/components/admin`, `src/lib/{admin,orders,finance,home,customers,expenses,workshops}`

**L6. `addPayment` does two checks the database now does** — Should fix
- Where: `src/app/admin/orders/actions.ts:278-296`.
- Proof: (1) the "repeated submit" lookup (278-286) duplicates the `23505` handling at 316-317: an
  insert with an id that exists fails with `23505` before any trigger, and that is already treated as
  done. (2) The refund pre-check (288-296) is a read-then-write copy of `order_payments_guard`
  (`20261129170000_qa_hardening.sql:23-70`), whose header says it was added because this app check
  was not safe. The trigger raises `ML_REFUND_TOO_HIGH`, which `toErrorCode` already maps
  (`src/lib/orders/errors.ts:8`), so the owner sees the same message.
- Fix: delete both blocks. Also update the qa_hardening header comment if it is ever rewritten.
- Saved: about 19 lines and 2 database round trips per payment.

**L7. Template variables are defined twice, with different labels, plus a third pattern** — Should fix
- Where: `src/lib/orders/templates.ts:3-14` (object, regex `\{(name|ref|total|balance|date)\}`),
  `src/lib/schemas/settings.ts:161-167, 181-184` (array, regex `\{[^{}\n]*\}`) and
  `src/lib/admin/message-preview.ts:5-15` (regex `\{[a-z]+\}`).
- Proof: the owner sees "اسم الزبونة / المتبقي / تاريخ الجاهزية" in the template editor and
  "الاسم / المبلغ المتبقي / موعد الجاهزية" when sending. Adding a variable means editing three files.
  Both files also export a type named `TemplateValues` with different meanings.
- Fix: keep `lib/orders/templates.ts` as the only list. Settings builds its buttons from
  `Object.entries(TEMPLATE_VARIABLES)` and checks unknown tokens there; `previewMessage(body)` becomes
  `fillTemplate(body, SAMPLE_VALUES)`. Rename the settings form type to `TemplateFormValues`.
- Saved: about 15 lines and one file (`message-preview.ts` can hold only the sample values, or move them).

**L8. Status and payment enums are typed out again by hand** — Should fix
- Where: `src/lib/orders/schemas.ts:97-98, 110-129` and `src/lib/schemas/workshops.ts:82-83`.
- Proof: the same lists already exist as `STATUS_FLOW`, `CLOSING_STATUSES`, `ALL_STATUSES`
  (`src/lib/orders/status.ts:78-92`) and as the generated `Constants.public.Enums`
  (`src/lib/database.types.ts`, currently unused per knip). A new status added to the database and
  to `status.ts` would still be refused by the schema.
- Fix: `z.enum(ALL_STATUSES)`, `z.enum(STATUS_FLOW)`, and
  `z.enum(Constants.public.Enums.payment_kind / payment_method)`. `isClosingStatus`
  (`status.ts:94-96`) can use `CLOSING_STATUSES.includes`.
- Saved: about 20 lines.

**L9. The total and balance cells are copied between the order list and the customer page** — Should fix
- Where: `src/components/admin/orders/order-list.tsx:64-77` (`Total`, `Balance`) and
  `src/components/admin/customers/customer-orders.tsx:72-76, 84-89`.
- Proof: same four rules ("—" for closed, "بعد التسعير" for quotes, "مدفوعة" at 0, else money); the
  copy's comment says "Same rules as the order list".
- Fix: export `OrderTotal` and `OrderBalance` from `order-list.tsx` taking
  `{ status, isQuote, total, balance }`, use them in both places.
- Saved: about 10 lines.

**L10. "Today's workshops" counts seats in the app and asks the database for a day's bounds** — Should fix
- Where: `src/lib/home/queries.ts:91-105`.
- Proof: the workshop screens read `workshop_stats.booked_seats` and use `shopInstant(today)` for
  "start of today" (`src/lib/workshops/queries.ts:34-77`). Home instead calls the
  `shop_period_bounds` RPC (one extra round trip just to get two instants) and re-implements the
  "not cancelled" seat sum. Two seat rules must now change together.
- Fix: bounds = `shopInstant(today)` and `shopInstant(addDays(today, 1))`; read `booked_seats`
  from `workshop_stats` like `loadWorkshops`. (Finance lists keep `shop_period_bounds`: that one was a
  deliberate decision.)
- Saved: about 6 lines and 1 database call per home load.

**L11. "Payment dated today keeps the time, earlier day is noon" is written twice** — Should fix
- Where: `src/app/admin/orders/actions.ts:98-103` (`receivedAt`, hardcodes `T12:00:00+01:00`) and
  `src/app/admin/workshops/actions.ts:163-164` (inline, uses `shopInstant`).
- Fix: one `paymentInstant(date)` next to `shopInstant` (see L27 for where), used by both.
- Saved: about 3 lines; the "+01:00" literal leaves the order actions.

**L12. Two amount parsers that disagree** — Should fix
- Where: `parseAmount` (`src/lib/orders/text.ts:39-43`, used only by `AmountInput` in
  `src/components/admin/forms/controls.tsx:136`) and `parseWholeNumber`
  (`src/lib/schemas/fields.ts:29-35`, used by every other admin form).
- Proof: `parseAmount` deletes every non-digit. Typing "1500.50" in an order amount field becomes
  150050 dinars; the product and settings forms refuse it with a message.
- Fix: use `parseWholeNumber` in `AmountInput` (keep the field's value as `null` when it returns
  null), delete `parseAmount`.
- Saved: about 5 lines.

**L13. Two `MAX_AMOUNT` values** — Should fix
- Where: `src/lib/schemas/fields.ts:16` (100,000,000), `src/lib/orders/schemas.ts:8` (999,999,999),
  and the literal `999_999_999` in `src/components/admin/forms/controls.tsx:137`.
- Proof: a delivery fee of 150,000,000 is accepted on the order page (`deliverySchema`) and refused
  in the rates editor (`rate-editor.tsx:24` uses the fields value).
- Fix: keep the one in `fields.ts`; `orders/schemas.ts` and `controls.tsx` import it.
- Saved: 2 lines.

**L14. Name clashes a new developer will trip on** — Should fix
- Where and proof:
  - two `ActionResult` types: `src/lib/admin/result.ts:2` (error is a message) and
    `src/lib/orders/errors.ts:32` (error is a code). Same name, different shape.
  - two `ADMIN_MESSAGES`: `src/lib/admin/messages.ts:2` and `src/lib/orders/schemas.ts:11`, both
    with `required`-style keys; `payments-section.tsx:20` imports the second one.
  - two `customerSchema`: `src/lib/schemas/order.ts` (public, zod/mini) and `src/lib/orders/schemas.ts:44` (admin).
  - two error-code registries: `DB_ERROR_CODES` + `dbErrorCode()` (`src/lib/rpc-types.ts:178-211`) and
    the keys of `MESSAGES` + `toErrorCode()` (`src/lib/orders/errors.ts:3-41`).
- Fix: rename only, no logic change: `OrderActionResult`, `ORDER_FORM_MESSAGES`,
  `adminCustomerSchema`. Note in `errors.ts` that `toErrorCode` covers the order RPCs and
  `dbErrorCode` the public ones.
- Saved: 0 lines; removes four "which one is this?" moments.

**L15. URL filter parsing is copied in four files, and one copy lets a bad date crash the page** — Should fix
- Where: `one()` in `src/lib/orders/filters.ts:38-45`, `src/lib/customers/filters.ts:19-22`,
  `src/lib/expenses/filters.ts:20-27`; `param()` and `validDay()` in `src/lib/finance/period.ts:40-50`;
  the `Params` / `SearchParams` type in all four plus `components/admin/expenses/expenses-page.tsx:11`;
  page parsing three ways (`orders/filters.ts:50,61`, `customers/filters.ts:24,29` with no upper bound,
  `finance/period.ts:103-106`).
- Proof of the bug: the orders and expenses copies check a date with `DATE.test(v) && !isNaN(Date.parse(v))`.
  `Date.parse("2026-02-31")` is a valid number in V8 (checked with node), so
  `/admin/orders?from=2026-02-31` passes "2026-02-31" to Postgres, which refuses it, and the admin
  sees the error screen. The comment above says broken values are ignored. The finance copy
  (`validDay`, round-trip check) gets it right.
- Fix: one small module (for example `src/lib/search-params.ts`) with `param`, `dayParam`
  (the `validDay` logic), `uuidParam`, `pageParam` and the `SearchParams` type; the four parsers use it.
- Saved: about 25 lines and the bug.

**L16. `isCalendarDate` is copied** — Should fix
- Where: `src/lib/schemas/expenses.ts:9-13` and `src/lib/schemas/workshops.ts:18-28` (identical, plus
  the same regex + refine around it).
- Fix: move `calendarDate(missingMessage)` into `src/lib/schemas/fields.ts`; both schemas import it.
  (`dayParam` in L15 can reuse the same check.)
- Saved: about 8 lines.

**L17. Order photo actions re-implement the shared storage helpers** — Nice to have
- Where: `src/app/admin/orders/actions.ts:332-387` vs `src/lib/admin/storage.ts:17-54`
  (`createSignedUpload`, `assertUploaded`, `removeFiles`).
- Proof: same steps (extension from type, random path, signed URL; list the folder to prove the file
  arrived; remove files and only log a failure). `requestPhotoUpload` also uses
  `isAllowedUploadType("deposit_receipt", …)` to mean "pictures and PDF" (line 338), which reads as if
  every photo were a receipt.
- Fix: call the storage helpers with folder `orders/<id>` and bucket `order-uploads`. They throw
  `ActionError`; `orderAction` needs one `catch` line to turn that into `fail("upload")` or
  `fail("invalid")`. Replace the `deposit_receipt` trick with a named list in `src/lib/uploads.ts`.
- Saved: about 15 lines.

**L18. `check()` helper used in one query file only** — Nice to have
- Where: `src/lib/orders/queries.ts:22-28` (and its 11 call sites).
- Proof: every other query module and page uses `.throwOnError()` (16 files). Same effect: the admin
  error screen.
- Fix: replace `check(await q, "x")` with `(await q.throwOnError()).data`; delete `check`.
- Saved: about 10 lines.

**L19. The browser upload helpers are near copies** — Nice to have
- Where: `src/lib/admin/upload-image.ts:62-81` and `src/lib/admin/upload-receipt.ts:9-33`.
- Proof: both compress, ask for a signed URL, send with `uploadFile`, and throw the same two Arabic
  errors (only "الصورة" vs "الوصل" differs).
- Fix: `uploadReceipt` = skip compression for PDF, then the same send step as `uploadImage`
  (extract one `sendSigned(blob, name, sign, onProgress, noun)`).
- Saved: about 10 lines.

**L20. The deposit formula is written three times** — Nice to have
- Where: `src/lib/order/pricing.ts:96-99` (integer arithmetic), `src/app/admin/orders/[id]/page.tsx:48`
  and `src/components/admin/settings/settings-forms.tsx:81` (`Math.ceil(x * p / 100)`).
- Proof: same "round up to the dinar" rule; all three are display-only (the database decides), but a
  rule change in SQL needs three app edits.
- Fix: export `depositFor(subtotal, percent)` from `pricing.ts`, use it in the two admin places.
- Saved: about 2 lines; one place to change.

**L21. The admin item sheet re-implements two order-form helpers** — Nice to have
- Where: `catalogPrice` (`src/lib/orders/lines.ts:14-19`) copies `unitPrice`
  (`src/lib/order/pricing.ts:31-36`); the option grouping in
  `src/components/admin/orders/item-sheet.tsx:86-91` copies `optionGroups` (`pricing.ts:38-44`).
- Fix: `catalogPrice = unitPrice(...) ?? 0`; group with a version of `optionGroups` that takes the
  option list (filter inactive options first).
- Saved: about 8 lines.

**L22. Two chart tooltips are the same component** — Nice to have
- Where: `BarTooltip` (`src/components/admin/finance/expense-bars.tsx:66-86`) and `SliceTooltip`
  (`income-donut.tsx:56-77`).
- Fix: one `AmountTooltip` with an optional color swatch, in one of the two files or `chart-card.tsx`.
- Saved: about 12 lines.

**L23. Dead code** — Should fix
- `OrdersSkeleton` (`src/components/admin/skeletons.tsx:76-91`): 0 references anywhere (the orders
  route uses `OrderListSkeleton`). Delete. 16 lines.
- `NO_EXPENSE_FILTERS` (`src/lib/expenses/filters.ts:11`): 0 references. Delete. 1 line.
- `RefundInput` (`src/lib/orders/schemas.ts:190`): 0 references. Delete. 1 line.
- `BACK_TO_SETTINGS` (`src/components/admin/settings/page-frame.tsx:5`) is exported but nine
  `loading.tsx` files under `src/app/admin/settings/` type the same object by hand. Use it there.
- Saved: about 18 lines.

Left out in (c), smaller: `type Client = …["supabase"]` is declared in six files
(export one `AdminClient` from `lib/admin/action.ts`); `expenses-page.tsx:25-28` recomputes the
month bounds that `monthRange()` in `lib/finance/period.ts` gives; `Math.max(1, Math.ceil(total /
size))` is repeated in three list screens (could live in `Pagination`); `RECEIPT_TYPES` /
`MAX_RECEIPT_BYTES` (`lib/schemas/expenses.ts:6-7`) repeat values from `lib/uploads.ts`.

---

## (d) Shared: `src/lib/*.ts`, `src/components/*.tsx`, `src/components/ui`, `package.json`

**L24. `react-day-picker` is an unused dependency** — Should fix
- Where: `package.json` dependencies.
- Proof: 0 imports in `src/`, `scripts/`, config or CSS. It came with the shadcn `calendar`
  component, removed in task 12 (NOTES: "Their npm packages … were left in package.json").
- Fix: `npm uninstall react-day-picker`.
- Saved: 1 dependency.

**L25. Arabic-digit conversion is written twice** — Should fix
- Where: `src/lib/format.ts:22-30` (inside `normalizePhoneDZ`) and `toWesternDigits` in
  `src/lib/order/text.ts:33-37`.
- Fix: move `toWesternDigits` into `src/lib/format.ts`, call it from `normalizePhoneDZ`, update the
  12 importers (or re-export from `order/text.ts` for one release).
- Saved: about 5 lines.

**L26. Five Arabic plural counters** — Should fix
- Where: `count()` in `src/lib/order/text.ts:4-14`, `countOrders` in `src/lib/orders/text.ts:6-15`,
  `counter()` in `src/lib/finance/text.ts:14-24`, `countBookings` in `src/lib/workshops/text.ts:5-14`,
  `counter()` in `src/lib/admin/count.ts:4-24`.
- Proof: five `new Intl.PluralRules("ar")` and five copies of the same switch. They already differ
  on zero: `countProducts(0)` says "لا منتجات", `countPayments(0)` would say "0 دفعة" (checked:
  `PluralRules("ar").select(0)` is `"zero"`, which the finance copy does not handle).
- Fix: keep the `admin/count.ts` `counter()` (it has `zero` and `other`), move it to a client-safe
  `src/lib/plural.ts`, and define all counters with it (`countPieces`, `countDays`, `countOrders`,
  `countPayments`, `countSeats`, `countBookings`, …). The `count.ts` header already claims to be "the"
  plural file.
- Saved: about 30 lines.

**L27. "Shop time" helpers are spread over feature files** — Should fix
- Where: `shopToday()` lives in `src/lib/orders/text.ts:45-48` but is imported by workshops,
  expenses, finance pages, customers and `lib/schemas/workshops.ts` (13 files); `shopInstant`,
  `shopDate`, `shopTime` live in `src/lib/workshops/text.ts:16-22`; the "+01:00" literal is also in
  `src/app/admin/orders/actions.ts:102`.
- Problem: a developer looking for "today in Africa/Algiers" opens `format-date.ts` (which owns
  `SHOP_TIME_ZONE`) and does not find it.
- Fix: move `shopToday`, `shopInstant`, `shopDate`, `shopTime` (and `paymentInstant` from L11) into
  `src/lib/format-date.ts`. Keep `useShopToday` (`src/lib/order/use-shop-today.ts`) as it is: it
  avoids date-fns on purpose for the `/order` bundle, and its comment says so.
- Saved: 0-3 lines; one home for zone logic.

**L28. Shared helpers live under "order" names, and their headers say so** — Nice to have
- Where: `src/components/order/ui.ts` (header: "Public-form overrides") is imported 58 times by admin
  files; `src/lib/order/text.ts` (header: "for the order form") 12 times by admin files;
  `countSeats` in `src/lib/finance/text.ts` is used by the public booking page
  (`components/atelier/booking-flow.tsx:20`).
- Fix: either fix the header comments (one line each), or move `ui.ts` to `src/components/ui-tokens.ts`
  and the text helpers per L25-L27. The move is mechanical (import paths only).
- Saved: 0 lines.

**L29. UUID check written eight ways** — Nice to have
- Where: the same regex in `src/app/admin/workshops/[id]/page.tsx:10`, `src/app/admin/orders/[id]/page.tsx:29`,
  `src/lib/order/last-order-summary.ts:8`, `src/lib/workshops/public.ts:8`,
  `src/lib/expenses/filters.ts:16`, `src/lib/orders/filters.ts:34`; a looser `[0-9a-f-]{36}` in
  `src/app/admin/orders/actions.ts:353, 443`; and `z.guid().safeParse(id)` in five other pages/routes.
- Fix: one `isUuid(value)` (for example `z.guid().safeParse(v).success`, or the regex) in `src/lib/utils.ts`.
- Saved: about 8 lines.

**L30. `addDays` exists twice, plus a third "next day"** — Nice to have
- Where: `src/lib/order/pricing.ts:103-107`, `src/lib/finance/period.ts:35-37`, and `nextDay` in
  `src/lib/order/use-shop-today.ts:11-12`.
- Fix: one dependency-free `addDays` (keep the `pricing.ts` one: no date-fns, safe for `/order`), used
  by finance, home (`lib/home/queries.ts:5`) and `useShopToday`.
- Saved: about 6 lines.

**L31. Unused shadcn files and parts** — Nice to have
- `src/components/ui/dialog.tsx` (168 lines): only used by `CommandDialog` in `command.tsx:36-66`,
  which nothing imports (the only `command` user, `components/order/search-picker.tsx:8`, imports
  `Command, CommandEmpty, CommandInput, CommandItem, CommandList`). Delete `CommandDialog`,
  `CommandGroup`, `CommandSeparator`, `CommandShortcut` and the whole `dialog.tsx`.
- `src/components/ui/separator.tsx` (27 lines): only used by `FieldSeparator` in `field.tsx`, which
  nothing imports. Delete both, plus `FieldSet`, `FieldLegend`, `FieldContent`, `FieldTitle` (0 imports).
- `input-group.tsx`: `InputGroupButton`, `InputGroupText`, `InputGroupInput`, `InputGroupTextarea`
  and `inputGroupButtonVariants` have 0 imports (`CommandInput` uses only `InputGroup` and
  `InputGroupAddon`).
- `table.tsx`: `TableFooter`, `TableCaption`; `sheet.tsx`: `SheetHeader`, `SheetFooter` (0 imports).
- This follows the task 12 decision (remove unused shadcn code; `npx shadcn add` brings it back).
- Saved: about 400 lines.

**L32. `chart.tsx` ships a tooltip and legend nobody uses** — Nice to have
- Where: `src/components/ui/chart.tsx:118-364` (`ChartTooltipContent`, `ChartLegend`,
  `ChartLegendContent`, `getPayloadConfigFromPayload`) and the `useChart` context (25-39) that only
  they read.
- Proof: the three finance charts import only `ChartContainer` and `ChartTooltip` and pass their own
  tooltip content.
- Fix: delete those parts; keep `ChartContainer`, `ChartStyle`, `ChartTooltip`, `ChartConfig`.
- Saved: about 250 lines.

**L33. Exports used only inside their own file** — Nice to have
- Proof (knip, then grep: every name below appears only in its own file):
  `FieldFrame`, `FieldProps`, `TextInputProps` (`admin/forms/controls.tsx`); `PriceLabel`
  (`order/product-grid.tsx`); `STEP_NAMES` (`order/step-progress.tsx`); `buttonVariants`
  (`ui/button.tsx`); `NO_CUSTOMER_FILTERS`; `periodQuery`, `SearchParams` (`finance/period.ts`);
  `SHOP_TIME_ZONE`; `WEEK_DAYS`, `DUE_LIMIT`, `WAITING_LIMIT`; `describeEvent`, `HistoryNames`;
  `refundSchema`; `DUE_SOON_DAYS`, `DueState`; `weddingSchema`; `unknownVariables`; `Bucket`;
  `AdminSession`; `AuthActionResult`; `PaymentRecord`, `OutstandingRecord`; and about 20 form-value
  types in `src/lib/schemas/*.ts`.
- Fix: drop the `export` keyword (or leave the form-value types, which are a pattern). Do not touch
  `database.types.ts` (generated); use its `Constants` instead (L8).
- Saved: 0 lines; the public surface of each module gets honest.

**L34. Repo-root leftovers** — Nice to have
- `v-invite.png` and `v-invite-full.png` at the project root: not referenced anywhere (grep of the
  whole tree outside `node_modules`). They look like browser-run screenshots of `/invite`. Created
  today, so check with the team first, then delete.
- `.gitignore` has `!.env.example` twice (in "env files" and again at the end). Keep one.
- Saved: 2 files, 2 lines.

Left out in (d), smaller: `formatDZD`'s comment is right but `money.tsx` repeats the `دج` suffix
(intended: one is text, one is JSX); `clientText` and `needsEditing` / `shownName` both handle
`TODO_CLIENT` (intended: customer vs admin, cross-referenced in comments).

---

## Summary

34 findings (17 Should fix, 17 Nice to have). About 12 smaller items were left out (listed under
"Left out" in each group).

Biggest wins for the fewest edits: L6 (two redundant database round trips per payment), L15 (a
real crash on a bad date in the address bar), L7 / L8 / L26 (lists that must change together and
already drifted), L24 (unused dependency), L31-L32 (dead vendor code).

Lean: -900 lines, -1 dependencies possible. (About 650 of those lines are unused shadcn code in
`src/components/ui`; about 250 are hand-written duplicates and dead code.)

Not checked:
- Nothing was built, run or type-checked (no `npm run build`, no `tsc`); line savings are estimates
  from reading.
- Unused database columns and seed rows (only functions, tables and views were checked).
- Props and options nobody passes were sampled (shared state components, form hooks, filters), not
  checked for every component; knip does not report them.
- `globals.css` tokens and classes (left to the design audit).
- `docs/`, `.claude/`, `.impeccable/` and `public/` assets (except the two root PNGs).
- Bugs, security and speed beyond the lean findings (other audit reports cover them); L6 and L15 are
  noted because the fix is a deletion or a merge.
