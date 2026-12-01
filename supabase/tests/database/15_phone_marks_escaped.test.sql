-- normalize_phone_dz is written without invisible characters (20261201120000) and still strips
-- every direction mark, so a copy / paste into the SQL Editor cannot break it.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

select ok(
  (select prosrc !~ '[\u200e\u200f\u202a-\u202e\u2066-\u2069]'
   from pg_proc where oid = 'public.normalize_phone_dz(text)'::regprocedure),
  'the function source holds no invisible direction mark'
);
select is(public.normalize_phone_dz(chr(8296) || '0550 12 34 56' || chr(8297)), '0550123456', 'isolates U+2068 / U+2069 stripped');
select is(public.normalize_phone_dz(chr(8234) || '+213 550-12-34-56' || chr(8236)), '0550123456', 'embeddings U+202A / U+202C stripped');
select is(public.normalize_phone_dz(chr(8206) || '(0550) 12.34.56' || chr(8207)), '0550123456', 'marks U+200E / U+200F stripped');
select is(public.normalize_phone_dz(chr(8238) || '00213550123456'), '0550123456', 'U+202E stripped, 00213 prefix');
select is(public.normalize_phone_dz('٠٥٥٠١٢٣٤٥٦'), '0550123456', 'Arabic-Indic digits');
select lives_ok($$select public.normalize_phone_dz('')$$, 'empty input works (admin_list_orders calls it with no search)');

select * from finish();
rollback;
