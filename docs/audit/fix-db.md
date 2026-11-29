# Fix: DB team

`npm run db:test`: all 343 assertions pass (325 before + 18 new). I also checked that 13 of the 18
new assertions fail when the new migration is left out. The other 5 test things that were already
true: the seed values, `security_invoker`, the plain deposit case, the bracket/dot stripping, and
that the settings row exists.

## What changed

One new migration, `supabase/migrations/20261130090000_audit_fixes.sql`. No applied migration was edited.

- **M1**: `create or replace view public.order_balances`, with
  `is_open = status not in ('cancelled','returned') and not is_quote`. It keeps `security_invoker`,
  and the privileges are restated (revoke all from anon, select only for authenticated).
  Who reads `is_open`: `finance_summary` (SQL) and `loadOutstanding` (`src/lib/finance/queries.ts`).
  Both now leave quotes out. The other readers use only `balance` / `paid_net`, which did not change:
  `admin_list_orders`, `admin_close_order`, home, customers, the order page, and `addPayment`.
- **M2**: `admin_create_order` is copied as is, plus one line after the deposit rule:
  `v_deposit := least(v_deposit, v_subtotal + v_fee - v_discount)`. This applies to the rule and to a
  deposit the admin typed. The value is never negative because the discount check runs before it.
  `_admin_refresh_order_flags` (called only at the end of `admin_save_order_item` and
  `admin_delete_order_item`, after the trigger has recomputed the total) now also sets
  `deposit_required = least(deposit_required, total)`. The orders trigger logs this as `money_changed`.
  The deposit only goes down, never up. The orders trigger was not touched. Signatures are unchanged,
  and the revoke/grant lines are restated exactly as in the migration that created them.
- **M5**: `_item_audit` now includes `'category_id'`.
- **S6**: `revoke delete on public.orders from authenticated`. I grepped `src/`: no code deletes
  orders. The RLS delete policy stays but no longer does anything. `scripts/db-concurrency.mjs`
  deletes as postgres, so it is not affected.
- **P3**: the migration runs `insert into public.settings (id) values (true) on conflict (id) do nothing`,
  so the row gets the safe table defaults (no deposit, orders open).
  - Seed: its insert is now `on conflict (id) do update` on the 3 columns where it differs from the
    defaults (`closed_message`, `deposit_percent`, `payment_info`). It only does this while the row is
    untouched: all three still at their defaults (null, 0, null).
  - The other seed columns equal the table defaults, so they are not touched.
  - Result: a fresh project still gets the `TODO_CLIENT` placeholders, and re-running the seed after the
    owner saved her settings changes nothing. Checked in PGlite: no seed gives 0/null; seed gives 30 and
    the placeholder; owner edit then seed again keeps the edit.
  - Why not put the 30% placeholder in the migration: it is a guess about the business, so it stays
    out of migrations.
- **P7**: `normalize_phone_dz` strip class is now `[[:space:].()‎‏‪-‮⁦-⁩-]`.
  The characters are U+200E, U+200F (as before), U+202A, U+202B, U+202C, U+202D, U+202E, U+2066,
  U+2067, U+2068 and U+2069. Everything else is identical. This matches `src/lib/format.ts:32`
  (`[\s.\-()‎‏‪-‮⁦-⁩]`).
- **P2**: comment-only change in the `supabase/seed.sql` header. The import now goes through temp
  tables `w` / `c`, then `insert … on conflict (code) do update` (wilayas) /
  `on conflict (wilaya_code, name_ar) do nothing` (communes). The header also says a wilaya appears
  on /order only once it has a delivery rate, and that sample communes spelled differently must be
  switched off by hand.

## Tests

- New file `supabase/tests/database/13_audit_fixes.test.sql` (18 assertions) covers:
  - the settings row exists and the seed values are present;
  - U+202B/U+202C, U+2066/U+2069, and all 11 marks are stripped;
  - a quote is not open, and `finance_summary.outstanding` and its count leave it out;
  - the view stays security invoker and read-only;
  - an admin delete on orders fails with 42501;
  - the deposit is capped on create (by the rule, and when typed), and a lower deposit is unchanged;
  - the deposit is capped after a line removal and after a line edit, with its `money_changed` event,
    and is never raised;
  - a category move writes `item_updated` with the old and new `category_id`.
- `02_create_order`: the order-delete assertions now run as the owner (`reset role` moved up). An admin
  can no longer delete orders; that is now tested in 13. The cascade and payments-FK checks still hold.
- `03_finance`: O09 (quote) `is_open` changes from true to false. This is the meaning M1 asks for. The
  outstanding total of 15600 is unchanged, because O09's balance was already 0.

## Left / not checked

- Types: `is_open` is still `boolean`. `database.types.ts` and `rpc-types.ts` are unchanged.
- PGlite only. Run it once against a real local stack (`supabase db reset && supabase test db`).
- The "settings row exists without the seed" case was checked in a scratch PGlite run, not in pgTAP:
  the test runner always applies the seed.
- Seed edge case: if the owner sets all three columns back to their defaults (deposit 0, no closed
  message, no payment info), re-running the seed puts the placeholders back.
- A direct table update can still set `deposit_required` above the total. The app half of M2 is the
  admin team's.

## Needs from other teams

- **Admin team (M2 app half)**: `saveAmounts` must refuse `deposit_required > subtotal + delivery_fee - discount`.
  The DB only caps it in the RPCs.
- **CTO**:
  - The README needs a line pointing the wilaya import to the seed header, and saying that a wilaya
    shows on /order only with a delivery rate (P2's README half).
  - `/api/health` should use `.single()` (P3 app half).
  - The P7 JS twin already matches. Its `\s` covers a few more Unicode spaces than `[[:space:]]`; that
    difference existed before and is harmless for valid numbers.
- **CTO / docs**: add the `docs/PROGRESS.md` summary. That file is outside the DB team's files.
