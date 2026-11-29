# 12 — QA & security gate (Opus)
Review the whole codebase and DB as an adversary and as an accountant:
1. RLS: anon key cannot read/write any table or private bucket; non-admin authenticated user cannot either. No service key in client bundle (grep .next/static).
2. Every admin server action re-checks is_admin. No API route leaks data.
3. Price tampering impossible; idempotency and rate limits work; double-submit safe.
4. Money: integers only; finance RPCs match hand-calculated fixture to the dinar; cancellations/refunds/returns handled per BRIEF; percentages sum to 100.
5. Time zone boundaries (Africa/Algiers) for month filters.
6. Build, lint, type-check clean. Write `docs/QA_REPORT.md` (pass/fail per item, fixes made, remaining risks) and fix what you can.
Also write README.md: setup, env vars, Supabase migration/seed steps, Vercel deploy (Pro plan required for commercial use), keep-alive cron, backups, handover checklist for the client.

## Also decide and implement
- Expense audit trail: add an `expense_events` audit (or make order_events generic) so expense create/edit/delete is logged, per BRIEF money-audit rule.
- Orphaned receipts/uploads: add cleanup approach (documented scheduled job or delete-on-failure).
- Concurrent double-submit of create_order / create_workshop_booking: prove idempotency under concurrency (test).
- Read ALL "Follow-ups" in docs/NOTES.md and either fix or list them in QA_REPORT with a recommendation.
- /order performance: LCP is 3.7–4.0s simulated vs 2s target (see NOTES.md options from task 11). Pick the best option and implement it if low-risk; re-measure and report.
