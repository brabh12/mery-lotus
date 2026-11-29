# Task plan & model allocation
| # | Task | Model | Why |
|---|------|-------|-----|
| 00 | Design context (impeccable init + ui-ux-pro-max design system) | Sonnet | design reasoning, medium cost |
| 01 | Scaffold Next.js + Tailwind + shadcn + RTL + Supabase clients | Haiku | mechanical setup |
| 02 | Database: schema, RLS, RPCs, finance views, seeds | Opus | security + money correctness |
| 03 | Auth + admin shell + PWA + navigation | Sonnet | UI + auth |
| 04 | Public order form + create_order server action | Sonnet | UI-heavy, logic in RPC |
| 05 | Orders management (list, detail, edit, payments, audit, WhatsApp) | Sonnet | |
| 06 | Products, categories, settings, delivery rates | Sonnet | CRUD |
| 07 | Expenses | Haiku | simple CRUD following patterns of 06 |
| 08 | Finance dashboard + home KPIs | Sonnet | charts on top of Opus views |
| 09 | Workshops + bookings | Sonnet | |
| 10 | Customers + blacklist | Haiku | derived views + list |
| 11 | Design polish pass (impeccable audit + unslop) | Sonnet | |
| 12 | Security & money QA review + fixes | Opus | final gate |
