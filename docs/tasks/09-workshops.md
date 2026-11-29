# 09 — Workshops (BRIEF §4.6)
- Workshops CRUD (title, datetime, place, seats, price/seat, notes, active), list upcoming/past, remaining seats.
- Bookings per workshop: add/edit, payments via payments table (workshop_booking_id), attendance checkbox.
- Optional public page `/atelier/[id]`: details + booking form using the same anti-abuse pipeline (add `create_workshop_booking` RPC in a new migration, same security rules as create_order).
- Workshop income appears in finance under source "الورشات" (verify with finance_breakdown).
