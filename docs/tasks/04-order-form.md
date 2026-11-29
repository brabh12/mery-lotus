# 04 — Public order form `/order` (Sonnet). Follow BRIEF §3 exactly.
- Server component loads `get_public_catalog()`; client wizard with RHF + Zod (shared schema in `src/lib/schemas/order.ts`).
- Must load fast inside Instagram in-app browser: no heavy libs, next/image, minimal client JS, no animation libs.
- Wilaya/commune: searchable comboboxes from DB data. Phone normalization + validation with Arabic inline errors.
- Live price preview uses catalog prices for display ONLY; the server action sends only ids/qty/options and shows server-returned totals.
- Server action `submitOrder`: Zod → honeypot → Turnstile verify (skip gracefully if keys missing in dev) → `check_rate_limit` (ip 5/h, phone 3/h)
  → `create_order` via service-role client → optional receipt upload via signed URL → redirect `/order/success?ref=...`.
- Success page: reference, summary, deposit instructions, WhatsApp button (wa.me/<settings number>?text=...).
- Closed shop message, blacklisted message (polite, generic).
- Use ui-ux-pro-max + impeccable guidance; product cards must feel like her brand. Run unslop on UI copy.
