# Fix pass: Public team

Checks: `npx eslint` on all owned folders and `npx tsc --noEmit` both pass with no errors. No build,
no dev server, no Supabase calls.

## Per finding
- **S3 + L4**: `src/lib/anti-abuse.ts` now has one guard, `allowAll(limits)`. Each limit is
  `{ key, max, window: "1 hour" | "24 hours" }` and goes to the existing `check_rate_limit`. Limits
  are checked in order and the first refusal stops the rest, so the IP limits come before the phone
  limit. Each window has its own key, because a key holds only one fixed window. Both actions call
  this guard. `allowHourly` stays as a one-line wrapper because other teams may use it (S2 login).
- **S4**: bookings are also capped per IP per workshop per day. The key is
  `ipRateKey("booking:<workshop_id>", ip)`.
- **P8**: the per-phone limit goes from 3 to 5 per hour, for orders and bookings.
- **S7**: both actions turn `ML_BLACKLISTED` into `"rejected"` on the server.
  `SubmitFailure`/`BookingFailure` now leave out `ML_BLACKLISTED`, so the browser types cannot
  receive it. The dead `ML_BLACKLISTED` entries were removed from the two message tables.
- **P4**: the load-error notices on `/order` and `/atelier/[id]` now say "نعتذر منكِ، أعيدي المحاولة
  بعد قليل." "تحققي من اتصال الإنترنت" now appears only for `network`, which means the browser's
  call threw. The form messages for `unavailable` were already neutral.
- **P5**: a message that invites the customer to write now has a `withoutContact` version. It is
  used when `whatsappUrl` returns null. This covers `problems.ts` (`problemFor(reason, hasContact)`)
  and the booking-flow table. Plain ternaries cover the success page (failed upload, how to send the
  receipt), the step-3 receipt help text, and the "no products" notice.
- **P6**: `/order` shows a `ShopNotice` "التوصيل غير متاح حالياً" (with the WhatsApp button when it
  is set) when no wilaya has `home_fee` or `office_fee`. This also covers an empty list.
- **L5**: `LAST_ORDER_COOKIE` moved into `src/lib/order/last-order-summary.ts`, and
  `src/lib/order/last-order.ts` was deleted. Only two server files used it (the server action and
  this server-only file), so nothing crosses the client/server boundary.

## New limits
| Form | Per IP / hour | Per IP / 24 h | Per IP / workshop / 24 h | Per phone / hour |
|---|---|---|---|---|
| Order | 10 (unchanged) | **30** | n/a | **5** (was 3) |
| Booking | 10 (unchanged) | **30** | **2** | **5** (was 3) |

The workshop cap is 2, not 1, so a resend after a lost reply still gets through. The idempotency
key then returns the same booking.

## New or changed Arabic strings
- Load error (/order, /atelier): "نعتذر منكِ، أعيدي المحاولة بعد قليل."
- Rate limit (both forms): "وصلتنا عدة محاولات خلال وقت قصير. أعيدي المحاولة لاحقاً، أو راسلينا مباشرة."
  The old text said "بعد ساعة", which was wrong for the 24-hour caps. Without WhatsApp: "… أعيدي المحاولة لاحقاً."
- Refused, without WhatsApp: "تعذّر إرسال الطلبية. أعيدي المحاولة لاحقاً." / "تعذّر إرسال الحجز. أعيدي المحاولة لاحقاً."
- Seat limit, without WhatsApp: "تعذّر حجز هذا العدد من المقاعد بهذا الرقم. اختاري عدداً أقل."
- Success page, without WhatsApp: "سُجّلت طلبيتكِ، لكن تعذّر رفع الملف المرفق. سنتواصل معكِ على رقمكِ لاستلامه."
  and "بعد الدفع، سنتواصل معكِ على رقمكِ لاستلام صورة الوصل. نبدأ التحضير بعد استلام العربون."
- Step 3 receipt help, without WhatsApp: "إن لم يكن الوصل معكِ الآن، سنتواصل معكِ لاستلامه."
- No products, without WhatsApp: "يسعدنا عودتكِ لاحقاً."
- No delivery: title "التوصيل غير متاح حالياً", message the same as the no-products notice.

## Left out
- P4 developer log hints in `getCachedCatalog` (PGRST202, missing env vars) were not added: not
  asked for. The settings case already logs "returned no settings row".
- There is no JS test runner, so `allowAll` and the blacklist mapping have no automated test. The
  database counter is already covered by pgTAP (`02_create_order.test.sql`).
- "نرسل لكِ معلومات الدفع عبر واتساب" was kept. It describes the shop messaging her, not something
  she has to do.
- `docs/PROGRESS.md` was not changed because it is shared. The CTO can add this summary.

## Needs from other teams
- **CTO, `src/components/page-error.tsx`** (used by `src/app/order/error.tsx` and
  `src/app/atelier/[id]/error.tsx`): it still says "تحققي من اتصال الإنترنت ثم أعيدي المحاولة."
  It should be neutral, for example "نعتذر منكِ، أعيدي المحاولة بعد قليل.".
- **CTO, README (P9 testing note)**: each phone now gets 5 attempts an hour, and each IP gets
  30 orders and 30 bookings a day, plus 2 bookings per workshop a day. Clear these limits with
  `delete from public.rate_limits;`.
