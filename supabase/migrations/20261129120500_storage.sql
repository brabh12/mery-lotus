-- Storage buckets and policies.
--
--   product-images  public bucket: anyone can read files through the public URL
--                   (/storage/v1/object/public/...). No select policy is needed for that,
--                   and none is given, so anon cannot list the bucket through the API.
--   order-uploads   private: customer deposit receipts, wedding reference photos, admin photos.
--   receipts        private: expense receipts.
--
-- Admins can read, upload, replace and delete in all three. Customers never get a policy:
-- the server creates a signed upload URL with the service role (createSignedUploadUrl), and the
-- browser uploads with that token. Admins view private files through short-lived signed URLs.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('order-uploads', 'order-uploads', false, 10485760,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']),
  ('receipts', 'receipts', false, 10485760,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "mery admins read files" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('product-images', 'order-uploads', 'receipts')
    and (select public.is_admin())
  );

create policy "mery admins upload files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('product-images', 'order-uploads', 'receipts')
    and (select public.is_admin())
  );

create policy "mery admins update files" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('product-images', 'order-uploads', 'receipts')
    and (select public.is_admin())
  )
  with check (
    bucket_id in ('product-images', 'order-uploads', 'receipts')
    and (select public.is_admin())
  );

create policy "mery admins delete files" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('product-images', 'order-uploads', 'receipts')
    and (select public.is_admin())
  );
