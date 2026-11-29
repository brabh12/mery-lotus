# 01 — Scaffold
1. In the current folder (keep .claude, .impeccable, docs, CLAUDE.md), create a Next.js app (latest stable, App Router, TS, ESLint, Tailwind, `src/` dir, alias `@/*`).
   If create-next-app refuses a non-empty folder, scaffold in a temp subfolder and move files up.
2. shadcn/ui init; add: button, input, textarea, label, select, card, badge, dialog, sheet, tabs, dropdown-menu, form, sonner, skeleton, separator, switch, popover, command, calendar, table, avatar, chart.
3. Install: @supabase/supabase-js @supabase/ssr zod react-hook-form @hookform/resolvers date-fns server-only.
4. Root layout: `lang="ar" dir="rtl"`, IBM Plex Sans Arabic via next/font (400/500/600), Radix DirectionProvider rtl, Toaster.
5. Apply tokens from docs/DESIGN.md to globals.css / shadcn theme variables.
6. Supabase helpers: `src/lib/supabase/{client.ts,server.ts,middleware.ts}` (@supabase/ssr), `src/lib/supabase/admin.ts` (service role, server-only).
   middleware.ts refreshing session and protecting `/admin` (redirect to `/login`).
7. `src/lib/format.ts`: formatDZD(int), formatDate (ar, Africa/Algiers, latn digits), normalizePhoneDZ, isValidPhoneDZ.
8. `.env.example` with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY, CRON_SECRET.
9. Placeholder pages: `/` (redirect to /order), `/order`, `/login`, `/admin`. `npm run build` must pass. Update docs/PROGRESS.md.
