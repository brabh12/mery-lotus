# 05 — Orders management (BRIEF §4.2)
- List: status tabs with counts, search, filters, cards on mobile / table on desktop, infinite or paged loading, due-date and overdue badges.
- Detail page: header (ref, status chip, due date, balance), customer block (call / WhatsApp buttons), items editor (add/remove/edit qty, price, options),
  discount, delivery fee/company/tracking, notes, photos, payments list + add payment sheet (kind, method, amount, date), status stepper,
  audit history (order_events) in readable Arabic.
- Edits after `delivered` require a confirmation dialog. Cancel/return dialogs ask what happened to the deposit (kept / refunded → creates refund payment).
- Manual "طلبية جديدة" form for admin (same items editor, source='admin', prices editable by admin).
- WhatsApp templates: pick template → fill variables → open wa.me link.
- All mutations are server actions with is_admin re-check and revalidatePath. Optimistic status change with rollback on error.
