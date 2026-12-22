-- Practice builder for the original TestPrep-Platform screen: filters by subject, chapter,
-- topic, source and tag, and a progress summary of the student's own practice tests.

create or replace function public.practice_pool()
returns setof public.questions
language sql stable security definer set search_path = ''
as $$
  select q.* from public.questions q
  left join public.contests c on c.id = q.contest_id
  where q.visibility = 'public'
     or (q.visibility = 'contest' and c.is_published and public.contest_state(c) in ('ended', 'open'));
$$;
revoke execute on function public.practice_pool() from public, anon, authenticated;

-- Distinct filter values (no question content).
create or replace function public.practice_filters_v2()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with pool as (select * from public.practice_pool())
  select jsonb_build_object(
    'total', (select count(*) from pool),
    'subjects', coalesce((select jsonb_agg(distinct subject) from pool where subject <> ''), '[]'),
    'chapters', coalesce((select jsonb_agg(distinct jsonb_build_object('subject', subject, 'chapter', chapter))
                          from pool where chapter <> ''), '[]'),
    'topics', coalesce((select jsonb_agg(distinct jsonb_build_object('chapter', chapter, 'topic', topic))
                        from pool where topic <> ''), '[]'),
    'sources', coalesce((select jsonb_agg(distinct source) from pool where coalesce(source, '') <> ''), '[]'),
    'tags', coalesce((select jsonb_agg(distinct t) from pool, unnest(tags) t where t <> ''), '[]')
  );
$$;
revoke execute on function public.practice_filters_v2() from public;
grant execute on function public.practice_filters_v2() to authenticated;

create or replace function public.create_practice_test_v2(
  p_name text, p_subjects text[], p_chapters text[], p_topics text[], p_sources text[], p_tags text[],
  p_difficulties text[], p_types text[], p_count int, p_duration_minutes int)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  ids uuid[];
  new_id uuid;
begin
  if uid is null then raise exception 'sign in first' using errcode = '28000'; end if;
  if p_count is null or p_count < 1 or p_count > 90 then raise exception 'choose 1 to 90 questions'; end if;
  if p_duration_minutes is null or p_duration_minutes < 1 or p_duration_minutes > 600 then
    raise exception 'duration must be 1 to 600 minutes';
  end if;
  if (select count(*) from public.practice_tests where user_id = uid and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many practice tests in the last hour';
  end if;

  select array_agg(id) into ids from (
    select q.id from public.practice_pool() q
    where (coalesce(cardinality(p_subjects), 0) = 0 or q.subject = any (p_subjects))
      and (coalesce(cardinality(p_chapters), 0) = 0 or q.chapter = any (p_chapters))
      and (coalesce(cardinality(p_topics), 0) = 0 or q.topic = any (p_topics))
      and (coalesce(cardinality(p_sources), 0) = 0 or q.source = any (p_sources))
      and (coalesce(cardinality(p_tags), 0) = 0 or q.tags && p_tags)
      and (coalesce(cardinality(p_difficulties), 0) = 0 or q.difficulty::text = any (p_difficulties))
      and (coalesce(cardinality(p_types), 0) = 0 or q.question_type::text = any (p_types))
    order by random()
    limit p_count
  ) picked;
  if ids is null then raise exception 'no questions match these filters' using errcode = 'P0001'; end if;

  insert into public.practice_tests (user_id, name, filters, question_ids, duration_minutes)
  values (uid,
          left(coalesce(nullif(btrim(p_name), ''), 'Practice test'), 80),
          jsonb_build_object('subjects', p_subjects, 'chapters', p_chapters, 'topics', p_topics,
                             'sources', p_sources, 'tags', p_tags,
                             'difficulties', p_difficulties, 'types', p_types),
          ids, p_duration_minutes)
  returning id into new_id;
  return new_id;
end;
$$;
revoke execute on function public.create_practice_test_v2(text, text[], text[], text[], text[], text[], text[], text[], int, int) from public;
grant execute on function public.create_practice_test_v2(text, text[], text[], text[], text[], text[], text[], text[], int, int) to authenticated;

-- The signed-in student's finished practice tests, with per-subject and per-difficulty totals.
create or replace function public.my_practice_progress()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'sign in first' using errcode = '28000'; end if;
  return (
    with mine as (
      select a.*, pt.name, pt.filters, pt.duration_minutes as pt_duration,
             row_number() over (order by pt.created_at) as test_number
        from public.attempts a
        join public.practice_tests pt on pt.id = a.practice_test_id
       where a.user_id = uid and a.status = 'submitted'
    ),
    resp as (
      select q.subject, q.difficulty::text as difficulty, r.is_correct
        from mine m
        join public.responses r on r.attempt_id = m.id
        join public.questions q on q.id = r.question_id
    ),
    by_subject as (
      select subject,
             count(*) filter (where is_correct is not null) as solved,
             count(*) filter (where is_correct) as correct,
             count(*) filter (where is_correct = false) as incorrect,
             count(*) filter (where is_correct is null) as unattempted
        from resp group by subject
    ),
    by_difficulty as (
      select difficulty,
             count(*) filter (where is_correct is not null) as solved,
             count(*) filter (where is_correct) as correct,
             count(*) filter (where is_correct = false) as incorrect,
             count(*) filter (where is_correct is null) as unattempted
        from resp group by difficulty
    )
    select jsonb_build_object(
      'tests', coalesce((select jsonb_agg(jsonb_build_object(
          'id', m.id, 'test_id', m.practice_test_id, 'test_number', m.test_number, 'test_name', m.name,
          'created_at', m.started_at,
          'total_questions', coalesce(m.correct, 0) + coalesce(m.partial, 0) + coalesce(m.incorrect, 0) + coalesce(m.unattempted, 0),
          'correct_answers', m.correct, 'incorrect_answers', coalesce(m.incorrect, 0) + coalesce(m.partial, 0),
          'unattempted', m.unattempted, 'score', m.score, 'max_score', m.max_score,
          'time_spent_seconds', m.time_spent_seconds, 'filters', m.filters, 'duration_minutes', m.pt_duration)
          order by m.started_at desc) from mine m), '[]'),
      'subjects', coalesce((select jsonb_agg(jsonb_build_object(
          'subject', subject, 'solved', solved, 'correct', correct, 'incorrect', incorrect, 'unattempted', unattempted))
          from by_subject), '[]'),
      'difficulties', coalesce((select jsonb_object_agg(difficulty, jsonb_build_object(
          'solved', solved, 'correct', correct, 'incorrect', incorrect, 'unattempted', unattempted))
          from by_difficulty), '{}')
    )
  );
end;
$$;
revoke execute on function public.my_practice_progress() from public;
grant execute on function public.my_practice_progress() to authenticated;
