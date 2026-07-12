-- Run this in the Supabase SQL Editor. Replace the UUID below with the user ID
-- from Authentication > Users before executing. Database RLS cannot read Vercel
-- environment variables, so this UUID must be set in the policy as well as ADMIN_USER_ID.

create table if not exists public.entries (
  day integer primary key check (day between 1 and 75),
  date timestamptz not null default now(),
  workout1 text,
  workout2 text,
  diet text,
  reading text,
  water_litres numeric,
  notes text,
  rules jsonb not null default '{"diet": false, "workouts": false, "water": false, "read": false, "photo": false}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  entry_day integer not null references public.entries(day) on delete cascade,
  type text not null check (type in ('image', 'video')),
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists entries_updated_at on public.entries;
create trigger entries_updated_at before update on public.entries for each row execute procedure public.set_updated_at();

alter table public.entries enable row level security;
alter table public.media enable row level security;

create policy "public can view entries" on public.entries for select using (true);
create policy "public can view media rows" on public.media for select using (true);

-- Replace this exactly once in the four policies below.
create policy "admin writes entries" on public.entries for all to authenticated
  using (auth.uid() = 'REPLACE_WITH_ADMIN_USER_UUID'::uuid)
  with check (auth.uid() = 'REPLACE_WITH_ADMIN_USER_UUID'::uuid);
create policy "admin writes media rows" on public.media for all to authenticated
  using (auth.uid() = 'REPLACE_WITH_ADMIN_USER_UUID'::uuid)
  with check (auth.uid() = 'REPLACE_WITH_ADMIN_USER_UUID'::uuid);

-- The bucket is public for display, but only the owner may create, update, or delete objects.
insert into storage.buckets (id, name, public) values ('media', 'media', true)
on conflict (id) do update set public = true;
create policy "public reads media files" on storage.objects for select using (bucket_id = 'media');
create policy "admin uploads media files" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and auth.uid() = 'REPLACE_WITH_ADMIN_USER_UUID'::uuid);
create policy "admin updates media files" on storage.objects for update to authenticated
  using (bucket_id = 'media' and auth.uid() = 'REPLACE_WITH_ADMIN_USER_UUID'::uuid)
  with check (bucket_id = 'media' and auth.uid() = 'REPLACE_WITH_ADMIN_USER_UUID'::uuid);
create policy "admin deletes media files" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and auth.uid() = 'REPLACE_WITH_ADMIN_USER_UUID'::uuid);
