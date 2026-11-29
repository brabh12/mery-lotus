# Mery's LotuS — Management System (CodeIt Agency)

Client: Mery's LotuS / متجر مريم — Algerian handmade artisan (candles, scents incl. "Brume de Linge",
concrete decor, gift bouquets/sets, seasonal collections, wedding favors توزيعات العروس), made-to-order
(10–15 days prep), plus paid candle-making workshops. Sells via Instagram. Owner is non-technical and
uses her PHONE. Full spec: `docs/BRIEF.md`. Tasks: `docs/tasks/` (do ONLY the task you are given).

## Non-negotiables
- UI language: **Arabic only, RTL**. `<html lang="ar" dir="rtl">`. Warm, refined, polite Modern Standard
  Arabic (no Darija in UI). Code, identifiers, comments, commits: English.
- Stack: Next.js (latest stable, App Router, TypeScript strict) + Supabase (Postgres, Auth, RLS, Storage)
  + Tailwind + shadcn/ui + React Hook Form + Zod + date-fns (`ar` locale) + Recharts (via shadcn charts).
  Deployed on Vercel. Package manager: npm.
- Tailwind **logical classes only** (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`). Never `ml-/mr-/left-/right-`.
- Numbers: Western digits (0-9). Wrap phone numbers / amounts in `<bdi dir="ltr">` or `dir="ltr"` spans.
- **Money = integer DZD** (`bigint`), never float. Format with `Intl.NumberFormat('ar-DZ')` + " دج", Western digits (`numberingSystem: 'latn'`).
- Dates/time zone: **Africa/Algiers**. "This month" filters computed in that zone.
- Security:
  - Never ship the service-role key to the client. Server-only code in `src/lib/supabase/server.ts` / admin.ts with `import 'server-only'`.
  - RLS enabled on EVERY table. Admin access via `public.is_admin()` (row in `admins` table). `anon` gets NO direct table privileges.
  - Public order form → Server Action → Zod validation → honeypot + rate limit (per IP + phone) → `create_order` SECURITY DEFINER RPC.
    No captcha: Cloudflare Turnstile was removed at the owner's request (task 12, docs/NOTES.md). Do not add it back unless asked.
  - **Prices are always computed in the database**, never trusted from the browser.
- Mobile-first (360px), touch targets ≥ 44px, admin is an installable PWA.
- Every money-affecting edit writes to `order_events` (audit log).
- Don't invent business facts (prices, delivery rates, phone, social links). Use seed placeholders marked `TODO_CLIENT`.

## Design
- Use the project skills: **ui-ux-pro-max**, **impeccable** (and its design context in `.impeccable/`), design-system / ui-styling.
- Use the **unslop** plugin to remove generic AI-looking UI/copy before finishing a UI task.
- Brand feel: handmade, calm, feminine-elegant, like her packaging — ivory/cream base, dusty rose accent,
  soft sage secondary, charcoal text, a thin lotus motif used sparingly. NOT a generic SaaS dashboard.
- Font: IBM Plex Sans Arabic (next/font), weights 400/500/600.

## Workflow rules
- Stay inside the task's scope. If something outside it is needed, write it to `docs/NOTES.md` under "Follow-ups".
- At the end of each task: run `npm run lint` and `npm run build` (when the app exists) and fix errors.
- Append a 3–6 line summary to `docs/PROGRESS.md` (task id, what was done, open issues).
