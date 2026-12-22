-- Start a running attempt over: clear every answer and restart its timer.
-- Ranked attempts (the one that counts on a live contest's leaderboard) cannot be reset.
create or replace function public.reset_attempt(p_attempt uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  a public.attempts;
  mins int;
begin
  if uid is null then raise exception 'sign in first' using errcode = '28000'; end if;
  select * into a from public.attempts where id = p_attempt and user_id = uid for update;
  if not found then raise exception 'attempt not found' using errcode = 'P0002'; end if;
  if a.status <> 'in_progress' then raise exception 'attempt already submitted' using errcode = 'P0001'; end if;
  if a.is_ranked then raise exception 'a ranked contest attempt cannot be reset' using errcode = 'P0001'; end if;

  if a.contest_id is not null then
    select duration_minutes into mins from public.contests where id = a.contest_id;
  else
    select duration_minutes into mins from public.practice_tests where id = a.practice_test_id;
  end if;

  delete from public.responses where attempt_id = a.id;
  update public.attempts
     set started_at = now(), deadline_at = now() + make_interval(mins => coalesce(mins, 180))
   where id = a.id;
end;
$$;
revoke execute on function public.reset_attempt(uuid) from public;
grant execute on function public.reset_attempt(uuid) to authenticated;
