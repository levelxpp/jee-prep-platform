-- Standings for any paper, including ones that are open any time (which have no ranked
-- attempts). Each student counts once: their ranked attempt if they have one, otherwise
-- their first finished attempt. Only scores and counts are returned, never answers.
create or replace function public.contest_standings(p_contest uuid)
returns table (rank bigint, username text, full_name text, score numeric, max_score numeric,
               correct int, partial int, incorrect int, unattempted int,
               time_spent_seconds int, is_me boolean)
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'sign in first' using errcode = '28000'; end if;
  if not exists (select 1 from public.contests where id = p_contest and is_published) then
    raise exception 'contest not found' using errcode = 'P0002';
  end if;
  perform public.finalize_overdue_attempts(p_contest);
  return query
    with firsts as (
      select distinct on (a.user_id) a.*
        from public.attempts a
       where a.contest_id = p_contest and a.status = 'submitted'
       order by a.user_id, a.is_ranked desc, a.started_at asc
    )
    select rank() over (order by f.score desc, f.time_spent_seconds asc),
           p.username, p.full_name, f.score, f.max_score,
           f.correct, f.partial, f.incorrect, f.unattempted, f.time_spent_seconds,
           f.user_id = (select auth.uid())
      from firsts f
      join public.profiles p on p.id = f.user_id
     order by f.score desc, f.time_spent_seconds asc
     limit 500;
end;
$$;
revoke execute on function public.contest_standings(uuid) from public;
grant execute on function public.contest_standings(uuid) to authenticated;
