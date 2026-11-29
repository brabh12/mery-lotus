# 13 — Full audit and fix, split across a team (CTO plan)

Why: the owner hit real errors on the first real Supabase setup. Everything before was tested on
PGlite and a fake Supabase only. Goal: find what breaks on the real stack and fix it, then leave the
code lean (ponytail skill: smallest complete change, delete before adding).

Restore point: a full copy of the code (without node_modules, .next, .env.local) was taken before
this task: `snapshot-before-audit.tar.gz` in the session scratchpad.

## Phase 1 — audit (parallel, read-only, one report each, `docs/audit/`)

| # | Area | Report | May touch the real project |
|---|------|--------|----------------------------|
| 1 | Security and access (RLS, grants, actions, routes, uploads, auth) | `1-security.md` | anon key only, read-only probes |
| 2 | Money and database logic (totals, deposits, refunds, finance, time zone) | `2-money.md` | no |
| 3 | Public flows (/order, /atelier) and first-run setup | `3-public-and-setup.md` | anon key, public RPCs only |
| 4 | Admin app, every query checked against real PostgREST | `4-admin.md` | service key, GET and read-only RPCs only |
| 5 | Clean code (ponytail lean: dead code, duplicates, yagni) | `5-clean-code.md` | no |

Rules: no edits outside the own report; no `npm run build` / `npm run dev` (shared folder);
every finding has a concrete failing case, file:line, the smallest fix; at most 20 (lean: 40).

## Phase 2 — fix (parallel by file ownership, then verification)

The CTO triages the five reports into `docs/audit/0-triage.md` (fix now / later / rejected, with the
reason) and hands each fix team a set of files nobody else edits:

| Team | Owns |
|------|------|
| DB | `supabase/**`, `scripts/**`, `src/lib/database.types.ts`, `src/lib/rpc-types.ts` |
| Public | `src/app/order/**`, `src/app/atelier/**`, `src/components/order/**`, `src/components/atelier/**`, `src/lib/order/**`, `src/lib/schemas/{order,workshop-booking}.ts`, `src/lib/catalog.ts`, `src/lib/uploads.ts` |
| Admin | `src/app/admin/**`, `src/components/admin/**`, `src/lib/{admin,orders,finance,home,customers,expenses,workshops}/**`, other `src/lib/schemas/*` |
| Shared and docs (CTO) | everything else: `src/lib/*.ts`, `src/components/*.tsx`, `src/components/ui/**`, config, `package.json`, README and docs |

A fix that needs a file another team owns is written to the triage file for that team instead.
Fixes follow ponytail: root cause once in the shared code, no new abstractions, a test for every
money or security fix (pgTAP for the database), applied migrations never edited.

## Phase 3 — verification (CTO)

`npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run db:test`; real-project read-only
re-check of the queries that failed; `docs/PROGRESS.md` and `docs/NOTES.md` updated.
