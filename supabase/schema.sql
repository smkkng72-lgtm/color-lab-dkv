-- DKV LEARNING LAB · Supabase schema (jalankan di SQL Editor)
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student','teacher','admin')),
  class_level text check (class_level in ('X','XI','XII')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_dkv_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(user_id, username, full_name, role, class_level)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1))),
    coalesce(new.raw_user_meta_data->>'full_name',''),
    coalesce(new.raw_app_meta_data->>'role','student'),
    nullif(new.raw_user_meta_data->>'class_level','')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_dkv_auth_user_created on auth.users;
create trigger on_dkv_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_dkv_user();

create or replace function public.dkv_is_staff()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and role in ('teacher','admin')
  );
$$;

create or replace function public.dkv_is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
drop policy if exists "profile read self or staff" on public.profiles;
create policy "profile read self or staff" on public.profiles
for select to authenticated using (user_id = auth.uid() or public.dkv_is_staff());
drop policy if exists "admin manages profiles" on public.profiles;
create policy "admin manages profiles" on public.profiles
for all to authenticated using (
  public.dkv_is_admin()
) with check (
  public.dkv_is_admin()
);

create table if not exists public.module_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  module_key text not null,
  completed boolean not null default false,
  note text,
  updated_at timestamptz not null default now(),
  primary key(user_id,module_key)
);
alter table public.module_progress enable row level security;
drop policy if exists "students manage own progress" on public.module_progress;
create policy "students manage own progress" on public.module_progress
for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
drop policy if exists "staff read progress" on public.module_progress;
create policy "staff read progress" on public.module_progress
for select to authenticated using (public.dkv_is_staff());

create table if not exists public.learning_modules (
  id text primary key,
  grade_level text not null check (grade_level in ('X','XI','XII')),
  title text not null,
  content jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table public.learning_modules enable row level security;
drop policy if exists "read published modules or staff" on public.learning_modules;
create policy "read published modules or staff" on public.learning_modules
for select to authenticated using (published or public.dkv_is_staff());
drop policy if exists "staff manage modules" on public.learning_modules;
create policy "staff manage modules" on public.learning_modules
for all to authenticated using (public.dkv_is_staff()) with check (public.dkv_is_staff());

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  instructions text not null default '',
  grade_level text not null check (grade_level in ('X','XI','XII')),
  due_at timestamptz,
  published boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.assignments enable row level security;
drop policy if exists "students read published assignments for grade" on public.assignments;
create policy "students read published assignments for grade" on public.assignments
for select to authenticated using (
  (published and grade_level=(select class_level from public.profiles where user_id=auth.uid()))
  or public.dkv_is_staff()
);
drop policy if exists "staff manage assignments" on public.assignments;
create policy "staff manage assignments" on public.assignments
for all to authenticated using (public.dkv_is_staff()) with check (public.dkv_is_staff());

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  text_response text not null default '',
  file_path text,
  submitted_at timestamptz not null default now(),
  unique(assignment_id,student_id)
);
alter table public.submissions enable row level security;
drop policy if exists "students manage own submissions" on public.submissions;
create policy "students manage own submissions" on public.submissions
for all to authenticated using (student_id=auth.uid()) with check (student_id=auth.uid());
drop policy if exists "staff read submissions" on public.submissions;
create policy "staff read submissions" on public.submissions
for select to authenticated using (public.dkv_is_staff());

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  teacher_id uuid not null references auth.users(id),
  score numeric(5,2) check (score between 0 and 100),
  feedback text not null default '',
  graded_at timestamptz not null default now()
);
alter table public.grades enable row level security;
drop policy if exists "students read own grades" on public.grades;
create policy "students read own grades" on public.grades
for select to authenticated using (student_id=auth.uid());
drop policy if exists "staff manage grades" on public.grades;
create policy "staff manage grades" on public.grades
for all to authenticated using (public.dkv_is_staff()) with check (public.dkv_is_staff());

create table if not exists public.class_menu_settings (
  class_level text not null check (class_level in ('X','XI','XII')),
  menu_key text not null,
  enabled boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key(class_level,menu_key)
);
alter table public.class_menu_settings enable row level security;
drop policy if exists "students read own class menu settings" on public.class_menu_settings;
create policy "students read own class menu settings" on public.class_menu_settings
for select to authenticated using (
  public.dkv_is_staff() or class_level=(select class_level from public.profiles where user_id=auth.uid())
);
drop policy if exists "staff manage class menu settings" on public.class_menu_settings;
create policy "staff manage class menu settings" on public.class_menu_settings
for all to authenticated using (public.dkv_is_staff()) with check (public.dkv_is_staff());

create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  asset_path text,
  visibility text not null default 'private' check (visibility in ('private','class','public')),
  created_at timestamptz not null default now()
);
alter table public.portfolio_items enable row level security;
drop policy if exists "portfolio owner and staff read" on public.portfolio_items;
create policy "portfolio owner and staff read" on public.portfolio_items
for select to authenticated using (student_id=auth.uid() or public.dkv_is_staff());
drop policy if exists "portfolio owner manage" on public.portfolio_items;
create policy "portfolio owner manage" on public.portfolio_items
for all to authenticated using (student_id=auth.uid()) with check (student_id=auth.uid());

grant select on public.profiles to authenticated;
grant select,insert,update,delete on public.module_progress to authenticated;
grant select,insert,update,delete on public.learning_modules to authenticated;
grant select,insert,update,delete on public.assignments to authenticated;
grant select,insert,update,delete on public.submissions to authenticated;
grant select,insert,update,delete on public.grades to authenticated;
grant select,insert,update,delete on public.class_menu_settings to authenticated;
grant select,insert,update,delete on public.portfolio_items to authenticated;
