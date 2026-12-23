-- Edit Profile (from the dashboard design): extra preferences, profile photo and rank screenshot.

create table if not exists public.profile_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb check (pg_column_size(prefs) < 8192),
  updated_at timestamptz not null default now()
);

alter table public.profile_preferences enable row level security;

drop policy if exists "own preferences read" on public.profile_preferences;
create policy "own preferences read" on public.profile_preferences
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own preferences insert" on public.profile_preferences;
create policy "own preferences insert" on public.profile_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own preferences update" on public.profile_preferences;
create policy "own preferences update" on public.profile_preferences
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.touch_profile_preferences()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists profile_preferences_touch on public.profile_preferences;
create trigger profile_preferences_touch before update on public.profile_preferences
  for each row execute function public.touch_profile_preferences();

-- Profile photos are public (shown in the sidebar); rank screenshots are private to the owner.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/png', 'image/jpeg']),
       ('rank-proofs', 'rank-proofs', false, 5242880, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "users upload own avatar" on storage.objects;
create policy "users upload own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "users upload own rank proof" on storage.objects;
create policy "users upload own rank proof" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'rank-proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "users read own rank proof" on storage.objects;
create policy "users read own rank proof" on storage.objects
  for select to authenticated
  using (bucket_id = 'rank-proofs' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
