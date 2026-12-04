-- DKV Learning Lab: status aktif/nonaktif akun.
-- Jalankan sekali di Supabase Dashboard > SQL Editor.
alter table public.profiles
add column if not exists is_active boolean not null default true;

update public.profiles
set is_active = true
where is_active is null;
