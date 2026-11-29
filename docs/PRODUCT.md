# Product

<!-- impeccable:product-schema 1 -->

> Written without an interview, as instructed. Facts come from `docs/BRIEF.md`, `CLAUDE.md` and
> `docs/tasks/`. Anything marked **(assumed)** was inferred and has not been confirmed by the client.

## Platform

web

## Stack

Decided in `CLAUDE.md`: Next.js (App Router, TypeScript strict), Supabase (Postgres, Auth, RLS,
Storage), Tailwind, shadcn/ui, React Hook Form, Zod, date-fns, Recharts via shadcn charts. Deployed on
Vercel. npm.

## Users

**Customers.** Algerian women ordering candles, scents, decor, gift sets and wedding favors
(توزيعات العروس). They arrive from the Instagram bio link, usually on a phone inside the Instagram
in-app browser, and have no account. Their job: pick products, say where to deliver, understand the
total, the deposit and the ready date, and send the order without a long DM exchange.

**Mery (owner and maker).** Non-technical, manages the shop from her phone. Her jobs: see what must be
made this week, confirm new orders, edit them freely, record payments and expenses, run workshops, and
know her money position.

**Backup agency admin.** A second admin from CodeIt Agency. There is no public sign-up.

**(assumed)** Customer-facing copy addresses a woman. Mery uses the admin in short sessions between
making and packing, often one-handed.

## Product Purpose

A management system for Mery's LotuS (متجر مريم), a handmade, made-to-order artisan business. It
succeeds when:

1. Mery knows at any time the money received, expenses, net profit, the percentage split of income and
   expenses, and the number of orders in each status.
2. Orders arrive through a public form instead of DMs, and she can manage and edit all of them.
3. She always knows what she has to make this week.

## Positioning

Built around how one maker actually sells: preparation takes 10–15 days, so every order carries a due
date; custom bouquets and wedding favors start as quote requests; a deposit (عربون) confirms the work;
paid candle-making workshops share the same books as product orders.

## Operating Context

- Products: handmade candles, scents (including "Brume de Linge"), concrete decor, gift bouquets and
  sets, seasonal collections, wedding favors. Plus paid candle-making workshops.
- Sales channel today: Instagram. Admin-entered orders also come from DMs, phone calls and expos.
- Delivery across Algerian wilayas, to the home or to a stop-desk office, through delivery companies.
- Payment: cash on delivery, CCP, BaridiMob, other. Deposits may be confirmed with a receipt photo.
- Customer follow-up happens on WhatsApp with message templates.
- Surfaces: `/order`, `/order/success`, optional `/atelier/[id]`, `/login`, `/admin` (installable PWA
  with a bottom tab bar: الرئيسية، الطلبيات، إضافة، المالية، المزيد).

## Capabilities and Constraints

- UI is Arabic only, right-to-left, in warm and polite Modern Standard Arabic. No Darija in the UI.
  Code, comments and commits are English.
- Western digits (0–9). Money is whole Algerian dinars (دج). Dates use the Africa/Algiers time zone.
- Prices and finance figures are computed in the database, never trusted from the browser.
- Mobile-first from 360px. Touch targets at least 44px.
- Order statuses: جديدة، بانتظار العربون، مؤكدة، قيد التحضير، جاهزة، عند شركة التوصيل، مُسلّمة،
  ملغاة، مرتجعة.
- Terminology: طلبية (order), عربون (deposit), الزبونات (customers), الورشات (workshops),
  المصاريف (expenses), المداخيل (income), الربح الصافي (net profit).
- Undecided until the client confirms (`TODO_CLIENT`): prices, delivery rates, delivery companies,
  deposit rules, CCP/BaridiMob details, phone and WhatsApp numbers, social links, verified wilaya and
  commune lists.

## Brand Commitments

Stated in `CLAUDE.md` and binding:

- Name: **Mery's LotuS** (capital S), also متجر مريم.
- Feel: handmade, calm, feminine-elegant, consistent with her packaging.
- Ivory/cream base, dusty rose accent, soft sage secondary, charcoal text.
- A thin lotus motif, used sparingly.
- Not a generic SaaS dashboard.
- Typeface: IBM Plex Sans Arabic, weights 400, 500, 600.

## Evidence on Hand

None in the repository yet. There is no logo file, no packaging photo, no product photography, no real
catalog or prices, no testimonials. Do not fabricate any of them. Use labelled placeholders marked
`TODO_CLIENT`.

## Product Principles

1. **Her phone is the workshop desk.** Every admin task finishes on a small screen.
2. **What is due comes first.** Making deadlines outrank statistics.
3. **Money is exact and explainable.** Every figure opens the records behind it.
4. **Ordering is easier than sending a DM.** No account, few fields, nothing lost if the page closes.
5. **Never invent business facts.** Unknown values stay visibly unknown until she supplies them.

## Accessibility & Inclusion

WCAG 2.1 AA contrast and labelled form controls (required by the brief). **(assumed)** Mixed digital
literacy: text labels accompany icons, errors say how to recover, status is never shown by color alone,
and reduced-motion preferences are respected.
