# 03 — Auth + admin shell
- `/login`: email + password (Supabase Auth), elegant Arabic page, errors in Arabic. No sign-up page.
- Admin layout: mobile bottom tab bar (الرئيسية، الطلبيات، +، المالية، المزيد), desktop sidebar. "+" opens a sheet: طلبية جديدة / مصروف جديد / ورشة جديدة.
- "المزيد" page links: المنتجات، المصاريف، الورشات، الزبونات، الإعدادات، تسجيل الخروج.
- Server-side guard: every admin server action/route re-checks `is_admin()`; non-admin signed-in users see an access-denied page.
- PWA: manifest (name "Mery's LotuS — الإدارة", RTL, theme colors from DESIGN.md, icons placeholder with lotus), service worker via Serwist (or next-pwa compatible with current Next), scope /admin.
- Empty states and skeletons for each tab (real screens come in later tasks). Build must pass.
