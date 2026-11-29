# Fix: admin team (phase 2)

Date: 2026-11-29. Checks: `npx tsc --noEmit` clean (whole tree), `npx eslint` clean on every changed
folder, self-check `npx esbuild src/lib/schemas/fields.check.ts --bundle --platform=node | node`
passes. Nothing was built or run in a browser. No real Supabase calls. The A1 statement order was
tested in PGlite in the scratchpad.

## Per finding

- **M3 / L12 / L13: one amount parser.** `parseAmount` now lives in `src/lib/schemas/fields.ts`.
  It accepts digits, Arabic digits, grouping (`1.500`, `1,500`, `1 500`), a trailing `دج`/`DA`/`DZD`,
  pasted direction marks, and a trailing `.00`/`,00` only. So `"2500.00"` and `"2 500,00 دج"` give 2500,
  and `"2500.50"` is refused. The old `parseAmount` in `lib/orders/text.ts` (strip every non-digit) is
  deleted. Every money field uses the new parser: `amount()` (expenses, workshop payments, product and
  option prices, deposit minimum), the new `optionalAmount()` (booking amount due, which replaces a
  hand-written copy), `price_per_seat` (it was a `wholeNumber`), delivery fees (`feeProblem`, the rate
  rows, the rate editor, the bulk sheet) and `AmountInput` (order, payment, refund, discount, deposit,
  fee, line price). `AmountInput` keeps the typed text and sends `NaN` for refused text. The order
  schemas reject it with the expense form's message ("اكتبي المبلغ بالدينار، أرقاماً فقط."). The
  silent `Math.min(…, 999_999_999)` clamp is gone. There is now one `MAX_AMOUNT` (100,000,000, in
  `fields.ts`). Previews that do arithmetic on the value ignore `NaN` (item sheet line total, new order
  total). Self-check: `src/lib/schemas/fields.check.ts`.
- **L15 / L16: calendar dates in filters.** `isCalendarDate` and `calendarDate()` now exist once, in
  `fields.ts`; the copies in `schemas/expenses.ts` and `schemas/workshops.ts` are deleted. I added
  `src/lib/admin/search-params.ts` with `param`, `dayParam` (a real day in 2000–2099), `idParam`,
  `pageParam` and `SearchParams`. The orders, expenses, customers and finance parsers use it; finance's
  `validDay`, `param` and `parsePage` and the copied `one()`, `DATE` and `UUID` are deleted.
  `?from=2026-02-31` is now ignored. The order action schemas also check real calendar days, so the
  `Date.parse` test in `receivedAt` is gone.
- **M4: expense double submit.** The sheet picks `crypto.randomUUID()` once per opening and sends
  `is_new`. The action inserts with that id and treats 23505 as already saved. This is the
  `saveBooking` pattern.
- **M2 (app half).** `saveAmounts` refuses `deposit_required > subtotal + delivery_fee - discount` with
  the new `deposit_too_high` message.
- **A1: default delivery company.** The company is saved first without taking the default. Then
  `makeDefault` moves the default in one upsert: the old default goes to false first, then this
  company to true. The unique index is checked row by row in that order; PGlite confirmed it, and the
  reverse order fails. If either step fails, the old default stays.
- **A2: customer edits.** With the same phone and a new name, `saveCustomer` also renames the customer
  row, but only while its name still equals the old order name (`.eq("name", old)`). A name she set
  herself is kept. The customer list leaves out customers with no order, unless they are blacklisted
  (she must still be able to unblock them). The total count follows.
- **A6: database refusals.** `toErrorCode` maps 23503, 23505 and 23514 to a new `refused` code:
  "رُفض الحفظ لأن بعض البيانات تغيّرت أو لم تعد صالحة. حُدِّثت الصفحة، …". It counts as stale, so the
  page refreshes. It is logged like `unavailable`.
- **A7: order page reads.** The blacklist read now fails loudly (`check()`), and so does the
  deposit-percent read (`.throwOnError()`). Both show the retry screen.
- **L6: `addPayment`.** The repeated-id lookup and the refund pre-check are removed (2 round trips). A
  duplicate id still means done (23505). The `ML_REFUND_TOO_HIGH` raised by `order_payments_guard`
  maps to the same message as before.
- **L7: template variables.** `lib/orders/templates.ts` holds the only list (labels: اسم الزبونة،
  رقم الطلبية، المجموع، المبلغ المتبقي، موعد الجاهزية). Its pattern is built from that list. The
  settings buttons and the unknown-token check read it. `previewMessage` is now
  `fillTemplate(body, SAMPLE)`. The settings form type is renamed to `TemplateFormValues`.
- **L8: enums.** The order schemas use `Constants.public.Enums` (status, delivery type, payment kind
  and method), `STATUS_FLOW` and `CLOSING_STATUSES`. The workshop payment schema uses the same
  enums. `isClosingStatus` uses `CLOSING_STATUSES`.
- **L9: total and balance cells.** `OrderTotal` and `OrderBalance` are exported from `order-list.tsx`.
  The customer page's copies are deleted.
- **L11: payment instant.** `paymentInstant(date)` sits next to `shopInstant` in
  `lib/workshops/text.ts`, and both the order and workshop actions use it. The `+01:00` literal is no
  longer in the order actions.
- **L23: dead code.** Deleted `OrdersSkeleton`, `NO_EXPENSE_FILTERS` and `RefundInput`. The eight
  settings `loading.tsx` files use `BACK_TO_SETTINGS`. Before deleting, I grepped `src`, `scripts` and
  `supabase`.

Lines: about 90 removed (old parser, three date-check copies, four filter helper copies, two payment
checks, the hand-typed enum lists, the template list copy, the Balance copy, `OrdersSkeleton`). About
70 added (shared parser and search params, the A1/A2/M4 logic, the self-check file).

## Skipped, and why
- `workshops-page.tsx` still has its own `SearchParams` type. It reads no dates, so it is out of scope.
- Arabic decimal and thousands marks (`٫` `٬`) are not accepted. `toWesternDigits` belongs to the
  public team, and phones rarely type them in a numeric field.
- The shop-time helpers stay where they are (L27). `format-date.ts` is a shared file.
- A file uploaded again on a repeated expense submit becomes an orphan. The existing
  cleanup-uploads cron removes it.

## Needs from other teams
- **DB:** the `20261129170000_qa_hardening.sql` header still says addPayment checks the refund cap. If
  a later migration rewrites that comment, it should say the trigger is the only check (L6). Applied
  migration: do not edit it.
- **CTO / shared:** L27 asks to move `shopToday`, `shopInstant` and `paymentInstant` into
  `src/lib/format-date.ts`. L25 asks for `toWesternDigits` in `src/lib/format.ts`; it could also map
  `٫` and `٬`. Please add the `docs/PROGRESS.md` entry for this task (outside my files).
