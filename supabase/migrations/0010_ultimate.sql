-- Ultimate Practice ("IIT Strike Zone" drills + growth dashboard).
--
--   * A drill is a timed test the student builds: number of questions, duration, sources,
--     subjects, chapters, topics. Questions are picked server-side to target weak areas:
--     weaker chapters first, question ratings close to (chapter rating + 50), already-solved
--     questions last.
--   * Answers are saved as the student goes and graded only when the drill is submitted.
--     Chemistry questions in an adaptive chapter also update Glicko-2 ratings (0009).
--   * Answer keys and solutions are returned only for submitted drills.

create table public.drills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  number int not null,
  title text not null,
  subjects text[] not null default '{}',
  chapters text[] not null default '{}',
  sources text[] not null default '{}',
  question_ids uuid[] not null,
  duration_min int not null default 0 check (duration_min between 0 and 600),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  correct int not null default 0,
  incorrect int not null default 0,
  partial int not null default 0,
  skipped int not null default 0,
  marks numeric not null default 0,
  max_marks numeric not null default 0,
  unique (user_id, number)
);
create index on public.drills (user_id, started_at desc);

create table public.drill_answers (
  drill_id uuid not null references public.drills (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  selected text[] not null default '{}',
  numerical text,
  time_ms int not null default 0,
  outcome text,                        -- set on submit
  marks numeric,
  rating_delta int,
  updated_at timestamptz not null default now(),
  primary key (drill_id, question_id)
);
create index on public.drill_answers (user_id, updated_at desc);

alter table public.drills enable row level security;
alter table public.drill_answers enable row level security;
create policy "own drills" on public.drills for select to authenticated using (user_id = (select auth.uid()));
create policy "own drill answers" on public.drill_answers for select to authenticated
  using (user_id = (select auth.uid()));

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
-- an empty array means "all".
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
  v_id uuid;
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
            or exists (select 1 from public.drill_answers d
                       where d.user_id = uid and d.question_id = qq.id and d.outcome = 'correct')) as solved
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
  select coalesce(max(number), 0) + 1 into v_num from public.drills where user_id = uid;
  insert into public.drills (user_id, number, title, subjects, chapters, sources, question_ids, duration_min)
  values (uid, v_num, v_title,
          (select array_agg(distinct q.subject) from public.questions q where q.id = any (ids)),
          (select array_agg(distinct q.chapter) from public.questions q where q.id = any (ids)),
          coalesce(p_sources, '{}'), ids, p_duration)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'number', v_num, 'count', cardinality(ids));
end;
$$;

-- A drill with its questions. Keys, solutions and outcomes only once it is submitted.
create or replace function public.drill_get(p_drill uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d public.drills;
  done boolean;
  qs jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into d from public.drills where id = p_drill and user_id = uid;
  if not found then raise exception 'drill not found'; end if;
  done := d.finished_at is not null;

  select jsonb_agg(jsonb_build_object(
           'id', q.id, 'n', ord, 'subject', q.subject, 'chapter', q.chapter, 'topic', q.topic,
           'type', q.question_type, 'difficulty', q.difficulty, 'text', q.text, 'image_url', q.image_url,
           'source', q.source, 'positive', q.positive_marks, 'negative', q.negative_marks,
           'options', coalesce((select jsonb_agg(jsonb_build_object('label', o.label, 'text', o.text,
                                                                     'image_url', o.image_url) order by o.label)
                                from public.question_options o where o.question_id = q.id), '[]'),
           'selected', coalesce(to_jsonb(a.selected), '[]'), 'numerical', a.numerical, 'time_ms', coalesce(a.time_ms, 0),
           'outcome', case when done then coalesce(a.outcome, 'unattempted') end,
           'marks', case when done then coalesce(a.marks, 0) end,
           'rating_delta', case when done then a.rating_delta end,
           'correct_labels', case when done then coalesce(to_jsonb(k.correct_labels), '[]') end,
           'answer', case when done and k.answer_min is not null then
                       case when k.answer_max is null or k.answer_max = k.answer_min then k.answer_min::text
                            else k.answer_min::text || ' to ' || k.answer_max::text end end,
           'solution', case when done then coalesce(s.solution_text, '') end)
         order by ord)
    into qs
  from unnest(d.question_ids) with ordinality as u(qid, ord)
  join public.questions q on q.id = u.qid
  left join public.drill_answers a on a.drill_id = d.id and a.question_id = q.id
  left join public.question_keys k on done and k.question_id = q.id
  left join public.question_solutions s on done and s.question_id = q.id;

  return jsonb_build_object(
    'id', d.id, 'number', d.number, 'title', d.title, 'subjects', d.subjects, 'chapters', d.chapters,
    'duration_min', d.duration_min, 'started_at', d.started_at, 'finished_at', d.finished_at,
    'server_now', now(),
    'correct', d.correct, 'incorrect', d.incorrect, 'partial', d.partial, 'skipped', d.skipped,
    'marks', d.marks, 'max_marks', d.max_marks, 'questions', coalesce(qs, '[]'));
end;
$$;

-- Saves (or clears) one answer while the drill is running.
create or replace function public.drill_save(p_drill uuid, p_question uuid, p_selected text[], p_numerical text, p_time_ms int)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d public.drills;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into d from public.drills where id = p_drill and user_id = uid;
  if not found then raise exception 'drill not found'; end if;
  if d.finished_at is not null then raise exception 'drill already submitted'; end if;
  if not p_question = any (d.question_ids) then raise exception 'question not in this drill'; end if;
  insert into public.drill_answers (drill_id, question_id, user_id, selected, numerical, time_ms)
  values (d.id, p_question, uid, coalesce(p_selected, '{}'), nullif(trim(coalesce(p_numerical, '')), ''),
          greatest(0, least(coalesce(p_time_ms, 0), 36000000)))
  on conflict (drill_id, question_id) do update
    set selected = excluded.selected, numerical = excluded.numerical, time_ms = excluded.time_ms, updated_at = now();
end;
$$;

-- Submits: grades every answer, updates adaptive ratings for chemistry chapters, stores totals.
create or replace function public.drill_finish(p_drill uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  d public.drills;
  rec record;
  res record;
  adapt jsonb;
  answered boolean;
  v_correct int := 0; v_incorrect int := 0; v_partial int := 0; v_skipped int := 0;
  v_marks numeric := 0; v_max numeric := 0;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into d from public.drills where id = p_drill and user_id = uid for update;
  if not found then raise exception 'drill not found'; end if;
  if d.finished_at is not null then return public.drill_get(p_drill); end if;

  for rec in
    select q.*, a.selected as a_sel, a.numerical as a_num, a.time_ms as a_time, (a.question_id is not null) as has_row,
           k.correct_labels, k.answer_min, k.answer_max, k.accepted_values,
           exists (select 1 from public.chapters c where c.subject = q.subject and c.name = q.chapter) as adaptive
    from unnest(d.question_ids) u(qid)
    join public.questions q on q.id = u.qid
    left join public.drill_answers a on a.drill_id = d.id and a.question_id = q.id
    left join public.question_keys k on k.question_id = q.id
  loop
    v_max := v_max + rec.positive_marks;
    answered := rec.has_row and (coalesce(cardinality(rec.a_sel), 0) > 0 or rec.a_num is not null);
    if not answered then
      v_skipped := v_skipped + 1;
      insert into public.drill_answers (drill_id, question_id, user_id, outcome, marks)
      values (d.id, rec.id, uid, 'unattempted', 0)
      on conflict (drill_id, question_id) do update set outcome = 'unattempted', marks = 0;
      continue;
    end if;

    select * into res from public.score_answer(rec.question_type, rec.partial_marking, rec.positive_marks,
                                               rec.negative_marks, coalesce(rec.correct_labels, '{}'),
                                               rec.answer_min, rec.answer_max, coalesce(rec.accepted_values, '{}'),
                                               coalesce(rec.a_sel, '{}'), rec.a_num);
    adapt := null;
    if rec.adaptive then
      adapt := public.adaptive_answer(rec.id, rec.a_sel, rec.a_num, rec.a_time);
    end if;
    update public.drill_answers
       set outcome = res.outcome, marks = res.marks, rating_delta = (adapt ->> 'delta')::int
     where drill_id = d.id and question_id = rec.id;

    v_marks := v_marks + res.marks;
    if res.outcome = 'correct' then v_correct := v_correct + 1;
    elsif res.outcome = 'partial' then v_partial := v_partial + 1;
    elsif res.outcome = 'unattempted' then v_skipped := v_skipped + 1;
    else v_incorrect := v_incorrect + 1; end if;
  end loop;

  update public.drills
     set finished_at = now(), correct = v_correct, incorrect = v_incorrect, partial = v_partial,
         skipped = v_skipped, marks = v_marks, max_marks = v_max
   where id = d.id;
  return public.drill_get(p_drill);
end;
$$;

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
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  yr int := coalesce(p_year, extract(year from now() at time zone 'Asia/Kolkata')::int);
  tot record;
  v_streak int := 0;
  day date := (now() at time zone 'Asia/Kolkata')::date;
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
  last_drill jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;

  select count(*) tests, coalesce(sum(correct), 0) correct, coalesce(sum(incorrect), 0) incorrect,
         coalesce(sum(partial), 0) partial, coalesce(sum(skipped), 0) skipped
    into tot from public.drills where user_id = uid and finished_at is not null;

  -- streak: days in a row (India time) with a submitted drill or an adaptive answer
  if not exists (select 1 from (
        select (finished_at at time zone 'Asia/Kolkata')::date dd from public.drills where user_id = uid and finished_at is not null
        union select (created_at at time zone 'Asia/Kolkata')::date from public.adaptive_answers where user_id = uid) x
      where dd = day) then
    day := day - 1;
  end if;
  while exists (select 1 from (
        select (finished_at at time zone 'Asia/Kolkata')::date dd from public.drills where user_id = uid and finished_at is not null
        union select (created_at at time zone 'Asia/Kolkata')::date from public.adaptive_answers where user_id = uid) x
      where dd = day) loop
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
    select q.subject, a.outcome from public.drill_answers a
    join public.drills d on d.id = a.drill_id and d.finished_at is not null
    join public.questions q on q.id = a.question_id
    where a.user_id = uid
  ), s as (
    select sub.subject,
           count(*) filter (where a.outcome = 'correct') c,
           count(*) filter (where a.outcome in ('incorrect', 'partial')) w,
           count(*) filter (where a.outcome = 'unattempted') k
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
    select q.chapter into weak from public.drill_answers a join public.questions q on q.id = a.question_id
     where a.user_id = uid and a.outcome is not null
     group by q.chapter having count(*) filter (where a.outcome in ('incorrect', 'partial')) > 0
     order by count(*) filter (where a.outcome = 'correct')::numeric / count(*) asc limit 1;
  end if;
  select max(round(100.0 * correct / nullif(correct + incorrect + partial, 0))) into best_acc
    from public.drills where user_id = uid and finished_at is not null;

  -- heatmap: graded answers per day (India time) in the chosen year
  select coalesce(jsonb_object_agg(dd, n), '{}') into heat from (
    select (d.finished_at at time zone 'Asia/Kolkata')::date::text dd, count(*) n
    from public.drill_answers a join public.drills d on d.id = a.drill_id
    where a.user_id = uid and d.finished_at is not null and a.outcome in ('correct', 'incorrect', 'partial')
      and extract(year from d.finished_at at time zone 'Asia/Kolkata') = yr
    group by 1) y;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', d.id, 'number', d.number, 'title', d.title, 'subjects', d.subjects, 'chapters', d.chapters,
           'sources', d.sources, 'count', cardinality(d.question_ids), 'duration_min', d.duration_min,
           'started_at', d.started_at, 'finished_at', d.finished_at,
           'correct', d.correct, 'incorrect', d.incorrect, 'partial', d.partial, 'skipped', d.skipped,
           'marks', d.marks, 'max_marks', d.max_marks) order by d.started_at desc), '[]')
    into recent from (select * from public.drills dr where dr.user_id = uid order by dr.started_at desc limit 60) d;
  last_drill := recent -> 0;

  return jsonb_build_object(
    'tests', tot.tests, 'streak', v_streak,
    'correct', tot.correct, 'incorrect', tot.incorrect + tot.partial, 'skipped', tot.skipped,
    'total', tot.correct + tot.incorrect + tot.partial + tot.skipped,
    'accuracy', case when tot.correct + tot.incorrect + tot.partial > 0
                     then round(100.0 * tot.correct / (tot.correct + tot.incorrect + tot.partial), 1) end,
    'rating', round(overall), 'rating_month_delta', round(overall - month_ago),
    'peak', round(peak), 'rank', v_rank, 'players', v_players,
    'percentile', round(100.0 * (v_players - v_rank) / greatest(v_players, 1), 1),
    'history', history, 'subjects', v_subjects, 'weak', weak, 'strong', strong, 'best_accuracy', best_acc,
    'heatmap', heat, 'year', yr, 'recent', recent, 'last_drill', last_drill,
    'questions_available', (select count(*) from public.questions where visibility = 'public'));
end;
$$;

revoke execute on function public.overall_rating_at(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.ultimate_catalog() from public, anon;
revoke execute on function public.drill_start(text[], text[], text[], text[], int, int) from public, anon;
revoke execute on function public.drill_get(uuid) from public, anon;
revoke execute on function public.drill_save(uuid, uuid, text[], text, int) from public, anon;
revoke execute on function public.drill_finish(uuid) from public, anon;
revoke execute on function public.ultimate_overview(int) from public, anon;
grant execute on function public.ultimate_catalog() to authenticated;
grant execute on function public.drill_start(text[], text[], text[], text[], int, int) to authenticated;
grant execute on function public.drill_get(uuid) to authenticated;
grant execute on function public.drill_save(uuid, uuid, text[], text, int) to authenticated;
grant execute on function public.drill_finish(uuid) to authenticated;
grant execute on function public.ultimate_overview(int) to authenticated;
