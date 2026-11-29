# Fix: cleanup pass (L25–L31)

Date: 2026-11-29. Checks, all passing at the end: `npm run lint`, `npx tsc --noEmit`, `npm run build`,
`npm run db:test` (343 assertions; the concurrency part skips without `DATABASE_URL`), and the
self-check `npx esbuild src/lib/schemas/fields.check.ts --bundle --platform=node --log-level=error | node`.
No real Supabase calls. Before/after check: every counter was run for n = 0…1105, and `relativeDay`
for -30…30, against a copy of the old `src/`. The only difference is `countPayments(0)` (see L26).

Lines: about 420 removed and 125 added (import rewrites included). 250 of the removed lines are shadcn code.

## Per finding
- **L25: one `toWesternDigits`.** It now lives in `src/lib/format.ts` and also maps `٫` → `.` and
  `٬` → `,`. `normalizePhoneDZ` calls it. The copy in `src/lib/order/text.ts` is deleted, and its
  7 importers now import from `@/lib/format`. In `customers/queries.ts`, the extra
  `toWesternDigits` call before `normalizePhoneDZ` was redundant, so it is dropped. `parseAmount`
  now accepts `"٢٬٥٠٠٫٠٠"` (2500) and still refuses `"٢٥٠٠٫٥٠"`. Both cases were added to
  `fields.check.ts`.
- **L26: one plural counter.** `counter()` is in `src/lib/format.ts`, which is client-safe and imports
  no server-only code. It has an optional `zero` form. Without one, 0 reads like 100 ("0 قطعة"), the
  same as before. `admin/count.ts`, `order/text.ts` (`countPieces`, `countDays`), `orders/text.ts`
  (`countOrders`), `finance/text.ts` (`countPayments`, `countSeats`) and `workshops/text.ts`
  (`countBookings`) all use it. The five `Intl.PluralRules` copies are now one.
  **Wording:** nothing visible changed. `countPayments` gained `zero: "لا دفعات"`, which every
  caller already showed for 0. So the `> 0 ? … : "لا دفعات"` ternaries in
  `finance/profit/page.tsx` and `finance/ledger-summary.tsx` are deleted. The income page keeps its
  own ternary, because it also hides the count on page 2 and later.
- **L27: shop-time helpers.** `shopToday`, `shopInstant`, `paymentInstant`, `shopDate` and `shopTime`
  moved into `src/lib/format-date.ts`. They were in `orders/text.ts` and `workshops/text.ts`, and
  their 18 importers are updated. `waiting-orders.tsx` used an inline
  `formatDate(created_at, "yyyy-MM-dd")`; it now calls `shopDate`. The date-fns boundary still
  holds. `format.ts`, `order/text.ts`, `order/pricing.ts` and `use-shop-today.ts` do not import
  `format-date`. The only `/order` files that do are `step-summary.tsx` and the success page, and
  both did before.
- **L28: headers fixed (comments only).** `src/components/order/ui.ts` and `src/lib/order/text.ts`
  now say the admin uses them too.
- **L29: one `isUuid`.** It is in `src/lib/utils.ts` and uses the same regex as `z.guid()`, case
  insensitive. It replaces 5 copies of the regex (`admin/orders/[id]`, `admin/workshops/[id]`,
  `order/last-order-summary.ts`, `workshops/public.ts`, `admin/search-params.ts`) and 4
  `z.guid().safeParse(x).success` checks (`customers/[id]`, `products/[id]`,
  `settings/delivery/[companyId]`, `expenses/receipt/[id]`). Their `zod` imports are dropped. Two
  checks in `admin/orders/actions.ts` are left as they are, because they are looser and not plain
  duplicates: the storage file-name pattern and `[0-9a-f-]{36}`.
- **L30: one `addDays`.** The date-fns-free one in `src/lib/order/pricing.ts` stays. The copy in
  `finance/period.ts` is deleted. `finance/period.ts`, `home/queries.ts` and `use-shop-today.ts`
  import it, and `use-shop-today.ts` no longer has its own `nextDay`/`DAY`.
- **L31: whole unused shadcn files.** Deleted `src/components/ui/dialog.tsx` (168 lines) and
  `src/components/ui/separator.tsx` (27 lines). Each had only one user, an export nobody imports,
  and those exports are removed too: `CommandDialog` from `command.tsx` and `FieldSeparator` from
  `field.tsx`. Nothing else in those files was trimmed (L31/L32 partial trimming stays in "Later").
  `radix-ui` is still used elsewhere. Every other file in `components/ui` has at least one importer.

## Not done / notes
- `docs/PROGRESS.md` is not updated, because this task's brief allowed only this summary. The CTO
  can copy it.
- The self-check was kept, and it passes with the two new `٫ ٬` cases.
