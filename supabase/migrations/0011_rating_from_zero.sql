-- Shown ratings start from 0: a new student sees 0 and climbs from there.
-- Internally Glicko-2 still works around 1500 (question matching is unchanged); the number a
-- student sees is (internal rating - 1500), never below 0.
create or replace function public.display_rating(p double precision)
returns int language sql immutable set search_path = ''
as $$ select greatest(0, round(coalesce(p, 1500) - 1500))::int; $$;

create or replace function public.ultimate_overview(p_year int default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  yr int := coalesce(p_year, extract(year from now() at time zone 'Asia/Kolkata')::int);
  tot record;
  v_streak int := 0;
  day date := (now() at time zone 'Asia/Kolkata')::date;
  active date[];
  overall double precision;
  month_ago double precision;
  peak double precision;
  v_rank int;
  v_players int;
  history jsonb;
  v_subjects jsonb;
  heat jsonb;
  recent jsonb;
  weak text;
  strong text;
  best_acc numeric;
begin
  if uid is null then raise exception 'not signed in'; end if;

  -- each drill with its latest attempt
  create table if not exists pg_temp._ult (
    drill_id uuid, number int, title text, subjects text[], chapters text[], sources text[], question_count int,
    duration_min int, practice_test_id uuid, created_at timestamptz, attempt_id uuid, status text,
    started_at timestamptz, submitted_at timestamptz, score numeric, max_score numeric,
    correct int, partial int, incorrect int, unattempted int, rating_delta int) on commit drop;
  truncate pg_temp._ult;
  insert into pg_temp._ult
  select d.id, d.number, d.title, d.subjects, d.chapters, d.sources, d.question_count, d.duration_min,
         d.practice_test_id, d.created_at, a.id, a.status, a.started_at, a.submitted_at, a.score, a.max_score,
         a.correct, a.partial, a.incorrect, a.unattempted,
         (select round(sum(x.user_after - x.user_before))::int from public.adaptive_answers x where x.attempt_id = a.id)
  from public.drills d
  left join lateral (select * from public.attempts t where t.practice_test_id = d.practice_test_id
                     order by t.started_at desc limit 1) a on true
  where d.user_id = uid;

  select count(*) filter (where status = 'submitted') tests,
         coalesce(sum(correct) filter (where status = 'submitted'), 0) correct,
         coalesce(sum(incorrect + partial) filter (where status = 'submitted'), 0) incorrect,
         coalesce(sum(unattempted) filter (where status = 'submitted'), 0) skipped
    into tot from pg_temp._ult;

  -- streak: days in a row (India time) with a submitted drill or an adaptive answer
  select array_agg(distinct dd) into active from (
    select (submitted_at at time zone 'Asia/Kolkata')::date dd from pg_temp._ult where status = 'submitted'
    union select (created_at at time zone 'Asia/Kolkata')::date from public.adaptive_answers where user_id = uid) x;
  if not day = any (coalesce(active, '{}')) then day := day - 1; end if;
  while day = any (coalesce(active, '{}')) loop
    v_streak := v_streak + 1;
    day := day - 1;
  end loop;

  -- ratings
  overall := public.overall_rating_at(uid, now());
  month_ago := public.overall_rating_at(uid, now() - interval '30 days');
  with users as (select distinct user_id from public.chapter_ratings),
       o as (select u.user_id, sum(c.weight * coalesce(r.rating, 1500)) / sum(c.weight) r
             from users u cross join public.chapters c
             left join public.chapter_ratings r on r.user_id = u.user_id and r.chapter_id = c.id
             where c.subject = 'Chemistry' group by u.user_id)
  select count(*) filter (where r > overall) + 1, greatest(count(*), 1) into v_rank, v_players from o;
  if not exists (select 1 from public.chapter_ratings where user_id = uid) then
    v_players := v_players + 1;
  end if;

  with days as (
    select distinct date_trunc('day', created_at) + interval '1 day' - interval '1 second' as at
    from public.adaptive_answers where user_id = uid
  ), pts as (
    select at, public.display_rating(public.overall_rating_at(uid, at)) as r from days order by at desc limit 28
  )
  select coalesce(jsonb_agg(jsonb_build_object('date', to_char(at, 'DD Mon'), 'rating', r) order by at), '[]')
    into history from pts;
  select greatest(coalesce(max((x ->> 'rating')::double precision), 0), public.display_rating(overall)) into peak
    from jsonb_array_elements(history) x;

  -- per subject, from submitted drills
  with a as (
    select q.subject, q.chapter, r.is_correct from pg_temp._ult u
    join public.responses r on r.attempt_id = u.attempt_id
    join public.questions q on q.id = r.question_id
    where u.status = 'submitted'
  ), s as (
    select sub.subject,
           count(a.*) filter (where a.is_correct) c,
           count(a.*) filter (where a.is_correct = false) w,
           count(a.*) filter (where a.subject is not null and a.is_correct is null) k
    from (values ('Physics'), ('Chemistry'), ('Mathematics')) sub(subject)
    left join a on a.subject = sub.subject
    group by sub.subject
  )
  select jsonb_agg(jsonb_build_object(
           'subject', subject, 'correct', c, 'wrong', w, 'skipped', k,
           'accuracy', case when c + w > 0 then round(100.0 * c / (c + w), 1) end,
           'rating', case when subject = 'Chemistry' then public.display_rating(overall) end)
         order by array_position(array['Physics','Chemistry','Mathematics'], subject))
    into v_subjects from s;
  select x ->> 'subject' into strong from jsonb_array_elements(v_subjects) x
   where x ->> 'accuracy' is not null order by (x ->> 'accuracy')::numeric desc limit 1;

  select c.name into weak from public.chapter_ratings r join public.chapters c on c.id = r.chapter_id
   where r.user_id = uid and r.attempts > 0 order by r.rating asc limit 1;
  if weak is null then
    select q.chapter into weak from pg_temp._ult u
      join public.responses r on r.attempt_id = u.attempt_id
      join public.questions q on q.id = r.question_id
     where u.status = 'submitted' and r.is_correct is not null
     group by q.chapter having count(*) filter (where not r.is_correct) > 0
     order by count(*) filter (where r.is_correct)::numeric / count(*) asc limit 1;
  end if;
  select max(round(100.0 * correct / nullif(correct + incorrect + partial, 0))) into best_acc
    from pg_temp._ult where status = 'submitted';

  -- heatmap: answered questions per day in the chosen year
  select coalesce(jsonb_object_agg(dd, n), '{}') into heat from (
    select (u.submitted_at at time zone 'Asia/Kolkata')::date::text dd, count(*) n
    from pg_temp._ult u join public.responses r on r.attempt_id = u.attempt_id
    where u.status = 'submitted' and r.is_correct is not null
      and extract(year from u.submitted_at at time zone 'Asia/Kolkata') = yr
    group by 1) y;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', drill_id, 'number', number, 'title', title, 'subjects', subjects, 'chapters', chapters,
           'sources', sources, 'count', question_count, 'duration_min', duration_min,
           'practice_test_id', practice_test_id, 'attempt_id', attempt_id,
           'status', coalesce(status, 'not_started'),
           'started_at', coalesce(started_at, created_at), 'finished_at', case when status = 'submitted' then submitted_at end,
           'correct', coalesce(correct, 0), 'incorrect', coalesce(incorrect, 0), 'partial', coalesce(partial, 0),
           'skipped', coalesce(unattempted, 0), 'marks', coalesce(score, 0), 'max_marks', coalesce(max_score, 0),
           'rating_delta', rating_delta) order by created_at desc), '[]')
    into recent from (select * from pg_temp._ult order by created_at desc limit 60) z;

  return jsonb_build_object(
    'tests', tot.tests, 'streak', v_streak,
    'correct', tot.correct, 'incorrect', tot.incorrect, 'skipped', tot.skipped,
    'total', tot.correct + tot.incorrect + tot.skipped,
    'accuracy', case when tot.correct + tot.incorrect > 0
                     then round(100.0 * tot.correct / (tot.correct + tot.incorrect), 1) end,
    'rating', public.display_rating(overall),
    'rating_month_delta', public.display_rating(overall) - public.display_rating(month_ago),
    'peak', round(peak), 'rank', v_rank, 'players', v_players,
    'percentile', round(100.0 * (v_players - v_rank) / greatest(v_players, 1), 1),
    'history', history, 'subjects', v_subjects, 'weak', weak, 'strong', strong, 'best_accuracy', best_acc,
    'heatmap', heat, 'year', yr, 'recent', recent, 'last_drill', recent -> 0,
    'questions_available', (select count(*) from public.questions where visibility = 'public'));
end;
$$;

revoke execute on function public.ultimate_overview(int) from public, anon;
grant execute on function public.ultimate_overview(int) to authenticated;
