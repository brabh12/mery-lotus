# 11 — Design polish
- Run the impeccable audit/critique over every page (/order, /order/success, /login, all /admin pages) at 360px and desktop; fix issues.
- Run unslop over all UI copy and visuals: remove generic AI patterns, keep warm refined Arabic.
- Check RTL everywhere (icons direction, chevrons, number alignment), focus states, contrast AA, loading/empty/error states, tap targets.
- Verify /order Lighthouse mobile performance; reduce JS if needed.

## Integration fixes (from tasks 07-10 follow-ups)
- Home "today's workshops" and finance workshop income lines must link to the specific workshop.
- Customers detail: also show workshop bookings and their payments (by phone match), clearly separated from orders.
- Walk every admin route end-to-end for consistency between screens built by different sessions (headers, sheets, empty states, toasts, number/date formatting). Unify duplicated components.
- Review all Arabic copy across the app for one consistent voice (polite MSA, feminine-friendly, short).
