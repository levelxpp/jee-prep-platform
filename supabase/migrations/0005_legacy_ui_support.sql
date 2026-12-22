-- Support for the original TestPrep-Platform screens.

-- 1. Username + password login.
-- The original UI lets students sign in with a username. Supabase Auth signs in by email,
-- so the browser needs the email behind a username. Returning it to anyone would leak
-- every student's email, so this function hands it back only when the password is right,
-- and refuses after too many wrong tries.
create table public.login_failures (
  username text not null,
  failed_at timestamptz not null default now()
);
create index on public.login_failures (username, failed_at desc);
alter table public.login_failures enable row level security;  -- no policies: definer only

create or replace function public.email_for_login(p_username text, p_password text)
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_user auth.users%rowtype;
  v_name text := lower(trim(coalesce(p_username, '')));
begin
  if v_name = '' or coalesce(p_password, '') = '' then
    return null;
  end if;

  delete from public.login_failures where failed_at < now() - interval '1 day';
  if (select count(*) from public.login_failures
      where username = v_name and failed_at > now() - interval '15 minutes') >= 8 then
    raise exception 'Too many failed attempts. Try again in 15 minutes.' using errcode = 'P0001';
  end if;

  select u.* into v_user
  from auth.users u join public.profiles p on p.id = u.id
  where lower(p.username) = v_name;

  if v_user.id is not null and v_user.encrypted_password is not null
     and extensions.crypt(p_password, v_user.encrypted_password) = v_user.encrypted_password then
    return v_user.email;
  end if;

  insert into public.login_failures (username) values (v_name);
  return null;
end;
$$;
revoke execute on function public.email_for_login(text, text) from public;
grant execute on function public.email_for_login(text, text) to anon, authenticated;

-- 2. Is a username free? (registration form)
create or replace function public.username_available(p_username text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(trim(p_username)));
$$;
revoke execute on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- 3. Participant counts per contest (the dashboard shows "N joined").
create or replace function public.contest_participants()
returns table (contest_id uuid, participants bigint)
language sql stable security definer set search_path = ''
as $$
  select a.contest_id, count(distinct a.user_id)
  from public.attempts a
  join public.contests c on c.id = a.contest_id and c.is_published
  where a.contest_id is not null
  group by a.contest_id;
$$;
revoke execute on function public.contest_participants() from public;
grant execute on function public.contest_participants() to authenticated;
