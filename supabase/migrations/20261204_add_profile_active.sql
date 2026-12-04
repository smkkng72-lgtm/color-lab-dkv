-- DKV Learning Lab: status aktif/nonaktif akun.
-- Jalankan sekali di Supabase Dashboard > SQL Editor.
alter table public.profiles
add column if not exists is_active boolean not null default true;

update public.profiles
set is_active = true
where is_active is null;

-- Beri hak minimum kepada Edge Function yang memakai service_role.
-- RLS tetap dilewati oleh service_role; GRANT ini memberi hak akses tabel.
grant usage on schema public to service_role;
grant select, update on table public.profiles to service_role;
