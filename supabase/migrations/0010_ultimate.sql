-- Ultimate Practice ("IIT Strike Zone" drills + growth dashboard).
--
--   * A drill is a test the student builds: number of questions, duration, sources, subjects,
--     chapters, topics. Questions are picked server-side to target weak areas: the drill is spread
--     over the chosen chapters with a bigger share for weaker ones, question ratings close to
--     (chapter rating + 50), already-solved questions last.
--   * The drill is stored as an ordinary practice test, so it runs in the same NTA-style exam
--     screen, scoring, analysis and solutions as every other test.
--   * When a drill attempt is submitted, a trigger feeds its answers to the Glicko-2 ratings (0009).

create table public.drills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  number int not null,
  title text not null,
  practice_test_id uuid not null unique references public.practice_tests (id) on delete cascade,
  subjects text[] not null default '{}',
  chapters text[] not null default '{}',
  sources text[] not null default '{}',
  question_count int not null,
  duration_min int not null default 0,          -- as chosen; 0 = untimed
  created_at timestamptz not null default now(),
  unique (user_id, number)
);
create index on public.drills (user_id, created_at desc);
alter table public.drills enable row level security;
create policy "own drills" on public.drills for select to authenticated using (user_id = (select auth.uid()));

-- Groups the free-text source column into the filters shown in the builder.
create or replace function public.source_group(p text)
returns text language sql immutable set search_path = ''
as $$
  select case
    when p ilike 'JEE Main PYQ%' then 'JEE Main PYQ'
    when p ilike 'JEE Advanced%' then 'JEE Advanced'
    when p ilike 'JEEGPT%' then 'JEEGPT Original'
    else 'Other' end;
$$;

-- Subjects -> chapters -> topics with question counts, plus source counts.
create or replace function public.ultimate_catalog()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with q as (
    select subject, chapter, nullif(topic, '') as topic, public.source_group(source) as src
    from public.questions where visibility = 'public'
  ),
  t as (select subject, chapter, topic, count(*) n from q where topic is not null group by 1, 2, 3),
  c as (
    select q.subject, q.chapter, count(*) n,
           (select jsonb_object_agg(src, k) from (select q2.src, count(*) k from q q2
              where q2.subject = q.subject and q2.chapter = q.chapter group by 1) z) sources,
           coalesce((select jsonb_agg(jsonb_build_object('name', t.topic, 'count', t.n) order by t.topic)
                     from t where t.subject = q.subject and t.chapter = q.chapter), '[]') topics
    from q group by 1, 2
  ),
  s as (
    select subject, sum(n) n,
           jsonb_agg(jsonb_build_object('name', chapter, 'count', n, 'sources', sources, 'topics', topics) order by chapter) chapters
    from c group by 1
  )
  select jsonb_build_object(
    'total', (select count(*) from q),
    'subjects', coalesce((select jsonb_agg(jsonb_build_object('name', subject, 'count', n, 'chapters', chapters)
                                           order by array_position(array['Physics','Chemistry','Mathematics'], subject), subject)
                          from s), '[]'),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('name', src, 'count', n) order by n desc)
                         from (select src, count(*) n from q group by 1) x), '[]'));
$$;

-- Builds a drill. Chapters are passed as 'Subject|Chapter', topics as 'Subject|Chapter|Topic';
-- an empty array means "all". Duration 0 means untimed (the exam screen gets 10 hours).
create or replace function public.drill_start(p_subjects text[], p_chapters text[], p_topics text[],
                                              p_sources text[], p_count int, p_duration int)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  ids uuid[];
  n_ch int;
  n_subj int;
  one_ch text;
  one_subj text;
  v_title text;
  v_num int;
  v_pt uuid;
begin
  if uid is null then raise exception 'not signed in'; end if;
  p_count := greatest(1, least(coalesce(p_count, 30), 200));
  p_duration := greatest(0, least(coalesce(p_duration, 0), 600));

  with cand as (
    select qq.id, qq.subject, qq.chapter,
           coalesce(cr.rating, 1500) as ur,
           coalesce(r.rating, public.initial_question_rating(qq.difficulty)) as qr,
           (exists (select 1 from public.adaptive_answers a
                    where a.user_id = uid and a.question_id = qq.id and a.outcome = 'correct')
            or exists (select 1 from public.responses rr join public.attempts aa on aa.id = rr.attempt_id
                       where aa.user_id = uid and rr.question_id = qq.id and rr.is_correct)) as solved
    from public.questions qq
    left join public.question_ratings r on r.question_id = qq.id
    left join public.chapters ch on ch.subject = qq.subject and ch.name = qq.chapter
    left join public.chapter_ratings cr on cr.user_id = uid and cr.chapter_id = ch.id
    where qq.visibility = 'public'
      and (coalesce(cardinality(p_subjects), 0) = 0 or qq.subject = any (p_subjects))
      and (coalesce(cardinality(p_chapters), 0) = 0 or qq.subject || '|' || qq.chapter = any (p_chapters))
      and (coalesce(cardinality(p_topics), 0) = 0 or qq.subject || '|' || qq.chapter || '|' || qq.topic = any (p_topics))
      and (coalesce(cardinality(p_sources), 0) = 0 or public.source_group(qq.source) = any (p_sources))
  ),
  scored as (
    select *,
           solved::int * 1000                 -- unsolved first
           + abs(qr - (ur + 50))              -- a bit above the student's level
           + random() * 120 as fit
    from cand
  ),
  ranked as (
    -- spread the drill over the chosen chapters; a weak chapter gets a bigger share
    -- (a chapter rated 1300 gets twice the questions of one rated 1500)
    select *, row_number() over (partition by subject, chapter order by fit)
              / (1 + greatest(0, 1500 - ur) / 200.0) as turn
    from scored
  ),
  picked as (
    select * from ranked order by turn, fit limit p_count
  )
  select array_agg(id order by subject, chapter), count(distinct subject || '|' || chapter), count(distinct subject),
         min(chapter), min(subject)
    into ids, n_ch, n_subj, one_ch, one_subj
  from picked;

  if ids is null then raise exception 'no questions match these filters'; end if;
  v_title := case when n_ch = 1 then one_ch when n_subj = 1 then one_subj || ' practice' else 'Mixed Practice' end;

  perform pg_advisory_xact_lock(hashtext(uid::text));
  if (select count(*) from public.practice_tests where user_id = uid and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many practice tests in the last hour';
  end if;
  select coalesce(max(number), 0) + 1 into v_num from public.drills where user_id = uid;
  -- the drill runs as an ordinary practice test, in the NTA exam screen
  insert into public.practice_tests (user_id, name, filters, question_ids, duration_minutes)
  values (uid, left('Strike Zone #' || v_num || ' · ' || v_title, 80),
          jsonb_build_object('kind', 'strike_zone', 'subjects', p_subjects, 'chapters', p_chapters,
                             'topics', p_topics, 'sources', p_sources),
          ids, case when p_duration = 0 then 600 else p_duration end)
  returning id into v_pt;
  insert into public.drills (user_id, number, title, practice_test_id, subjects, chapters, sources, question_count, duration_min)
  values (uid, v_num, v_title, v_pt,
          (select array_agg(distinct q.subject) from public.questions q where q.id = any (ids)),
          (select array_agg(distinct q.chapter) from public.questions q where q.id = any (ids)),
          coalesce(p_sources, '{}'), cardinality(ids), p_duration);
  return jsonb_build_object('practice_test_id', v_pt, 'number', v_num, 'count', cardinality(ids));
end;
$$;

-- Ratings: when a drill attempt is submitted, every answered question from an adaptive chapter
-- counts as one Glicko-2 game, in paper order, with the time the student spent on it.
create or replace function public.drill_attempt_submitted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
begin
  if new.status <> 'submitted' or old.status = 'submitted' or new.practice_test_id is null then return new; end if;
  if not exists (select 1 from public.drills d where d.practice_test_id = new.practice_test_id) then return new; end if;
  for r in
    select resp.question_id, resp.selected_labels, resp.numerical_value, resp.time_spent_seconds
    from public.practice_tests pt
    cross join unnest(pt.question_ids) with ordinality u(qid, ord)
    join public.responses resp on resp.attempt_id = new.id and resp.question_id = u.qid
    join public.questions q on q.id = u.qid
    join public.chapters c on c.subject = q.subject and c.name = q.chapter
    where pt.id = new.practice_test_id
      and (cardinality(resp.selected_labels) > 0 or nullif(btrim(coalesce(resp.numerical_value, '')), '') is not null)
    order by u.ord
  loop
    begin
      perform public.adaptive_apply(new.user_id, r.question_id, r.selected_labels, r.numerical_value,
                                    greatest(1, r.time_spent_seconds) * 1000, new.id);
    exception when others then
      raise warning 'rating update skipped for question %: %', r.question_id, sqlerrm;  -- never block a submit
    end;
  end loop;
  return new;
end;
$$;
create trigger drill_attempt_submitted after update of status on public.attempts
  for each row execute function public.drill_attempt_submitted();
revoke execute on function public.drill_attempt_submitted() from public, anon, authenticated;

-- The overall (weightage-weighted chemistry) rating of a user on a given day, from their answers.
create or replace function public.overall_rating_at(p_user uuid, p_at timestamptz)
returns double precision
language sql stable set search_path = ''
as $$
  select sum(c.weight * coalesce(
           (select a.user_after from public.adaptive_answers a
             where a.user_id = p_user and a.chapter_id = c.id and a.created_at <= p_at
             order by a.created_at desc, a.id desc limit 1), 1500)) / sum(c.weight)
  from public.chapters c where c.subject = 'Chemistry';
$$;

-- Everything the two Ultimate Practice screens show.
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
    select at, round(public.overall_rating_at(uid, at)) as r from days order by at desc limit 28
  )
  select coalesce(jsonb_agg(jsonb_build_object('date', to_char(at, 'DD Mon'), 'rating', r) order by at), '[]')
    into history from pts;
  select greatest(coalesce(max((x ->> 'rating')::double precision), 1500), overall) into peak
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
           'rating', case when subject = 'Chemistry' then round(overall) end)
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
    'rating', round(overall), 'rating_month_delta', round(overall - month_ago),
    'peak', round(peak), 'rank', v_rank, 'players', v_players,
    'percentile', round(100.0 * (v_players - v_rank) / greatest(v_players, 1), 1),
    'history', history, 'subjects', v_subjects, 'weak', weak, 'strong', strong, 'best_accuracy', best_acc,
    'heatmap', heat, 'year', yr, 'recent', recent, 'last_drill', recent -> 0,
    'questions_available', (select count(*) from public.questions where visibility = 'public'));
end;
$$;

revoke execute on function public.overall_rating_at(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.ultimate_catalog() from public, anon;
revoke execute on function public.drill_start(text[], text[], text[], text[], int, int) from public, anon;
revoke execute on function public.ultimate_overview(int) from public, anon;
grant execute on function public.ultimate_catalog() to authenticated;
grant execute on function public.drill_start(text[], text[], text[], text[], int, int) to authenticated;
grant execute on function public.ultimate_overview(int) to authenticated;
