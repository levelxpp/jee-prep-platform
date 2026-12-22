-- Server-side exam engine: starting attempts, saving answers before the deadline, scoring,
-- reviews, leaderboards, practice tests and dashboard statistics.
-- All functions use an empty search_path and fully qualified names.

-- ---------------------------------------------------------------------------------------------
-- Helpers (not callable by clients)
-- ---------------------------------------------------------------------------------------------
create or replace function public.contest_state(c public.contests)
returns text
language sql stable set search_path = ''
as $$
  select case
    when c.start_time is null and c.end_time is null then 'open'
    when c.start_time is not null and now() < c.start_time then 'upcoming'
    when c.end_time is not null and now() >= c.end_time then 'ended'
    else 'live'
  end;
$$;

-- Ordered question ids of an attempt.
create or replace function public.attempt_question_ids(p_attempt uuid)
returns uuid[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select array_agg(q.id order by coalesce(s.section_order, 0), q.question_number, q.created_at)
       from public.attempts a
       join public.questions q on q.contest_id = a.contest_id
       left join public.contest_sections s on s.id = q.section_id
      where a.id = p_attempt and a.contest_id is not null),
    (select pt.question_ids
       from public.attempts a
       join public.practice_tests pt on pt.id = a.practice_test_id
      where a.id = p_attempt),
    '{}');
$$;

-- Marks for one answer.
--   single:    +pos if right, -neg if wrong, 0 if blank
--   multiple:  JEE Advanced: +pos if exactly all correct; any wrong option -> -neg;
--              only correct options but not all -> +1 per option chosen (when partial_marking),
--              otherwise -neg
--   integer / numerical: value within [answer_min, answer_max] -> +pos, else -neg
create or replace function public.score_answer(
  p_type public.question_type, p_partial boolean, p_pos numeric, p_neg numeric,
  p_key_labels text[], p_min numeric, p_max numeric,
  p_selected text[], p_numerical text,
  out marks numeric, out outcome text)
language plpgsql immutable set search_path = ''
as $$
declare
  v numeric;
  chosen int := coalesce(cardinality(p_selected), 0);
  right_chosen int;
begin
  if p_type in ('single', 'multiple') then
    if chosen = 0 then
      marks := 0; outcome := 'unattempted'; return;
    end if;
    right_chosen := (select count(*) from unnest(p_selected) x where x = any (p_key_labels));
    if right_chosen < chosen then
      marks := -p_neg; outcome := 'incorrect'; return;
    end if;
    if right_chosen = cardinality(p_key_labels) then
      marks := p_pos; outcome := 'correct'; return;
    end if;
    if p_type = 'multiple' and p_partial then
      marks := right_chosen; outcome := 'partial'; return;
    end if;
    marks := -p_neg; outcome := 'incorrect'; return;
  end if;

  -- integer / numerical
  if p_numerical is null or btrim(p_numerical) = '' then
    marks := 0; outcome := 'unattempted'; return;
  end if;
  begin
    v := btrim(p_numerical)::numeric;
  exception when others then
    marks := -p_neg; outcome := 'incorrect'; return;
  end;
  if p_min is not null and v >= p_min and v <= coalesce(p_max, p_min) then
    marks := p_pos; outcome := 'correct';
  else
    marks := -p_neg; outcome := 'incorrect';
  end if;
end;
$$;

-- Scores and closes an attempt. Idempotent.
create or replace function public.finalize_attempt(p_attempt uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.attempts;
  qids uuid[];
begin
  select * into a from public.attempts where id = p_attempt for update;
  if not found or a.status = 'submitted' then return; end if;
  qids := public.attempt_question_ids(p_attempt);

  -- Make sure every question has a response row, then score them all.
  insert into public.responses (attempt_id, question_id)
  select p_attempt, unnest(qids)
  on conflict do nothing;

  update public.responses r
     set (marks, is_correct) = (
       select s.marks,
              case s.outcome when 'correct' then true when 'unattempted' then null else false end
         from public.questions q
         left join public.question_keys k on k.question_id = q.id
         cross join lateral public.score_answer(
           q.question_type, q.partial_marking, q.positive_marks, q.negative_marks,
           coalesce(k.correct_labels, '{}'), k.answer_min, k.answer_max,
           r.selected_labels, r.numerical_value) s
        where q.id = r.question_id)
   where r.attempt_id = p_attempt;

  update public.attempts t
     set status = 'submitted',
         submitted_at = least(now(), t.deadline_at),
         score = agg.score,
         max_score = agg.max_score,
         correct = agg.correct,
         partial = agg.partial,
         incorrect = agg.incorrect,
         unattempted = agg.unattempted,
         time_spent_seconds = greatest(0, extract(epoch from (least(now(), t.deadline_at) - t.started_at))::int)
    from (
      select coalesce(sum(r.marks), 0) as score,
             coalesce(sum(q.positive_marks), 0) as max_score,
             count(*) filter (where r.is_correct) as correct,
             count(*) filter (where r.is_correct = false and r.marks > 0) as partial,
             count(*) filter (where r.is_correct = false and r.marks <= 0) as incorrect,
             count(*) filter (where r.is_correct is null) as unattempted
        from public.responses r
        join public.questions q on q.id = r.question_id
       where r.attempt_id = p_attempt and r.question_id = any (qids)
    ) agg
   where t.id = p_attempt;
end;
$$;

create or replace function public.finalize_overdue_attempts(p_contest uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  aid uuid;
begin
  for aid in
    select id from public.attempts
     where contest_id = p_contest and status = 'in_progress' and deadline_at < now() - interval '30 seconds'
  loop
    perform public.finalize_attempt(aid);
  end loop;
end;
$$;

revoke execute on function public.contest_state(public.contests) from public, anon, authenticated;
revoke execute on function public.attempt_question_ids(uuid) from public, anon, authenticated;
revoke execute on function public.finalize_attempt(uuid) from public, anon, authenticated;
revoke execute on function public.finalize_overdue_attempts(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------------------------
create or replace function public.list_contests()
returns table (
  id uuid, slug text, title text, contest_number int, description text,
  exam_slug text, exam_name text, exam_icon text,
  duration_minutes int, start_time timestamptz, end_time timestamptz, state text,
  question_count int, total_marks numeric, subjects text[],
  my_status text, my_best_score numeric, my_last_attempt uuid)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.slug, c.title, c.contest_number, c.description,
         e.slug, e.name, e.icon,
         c.duration_minutes, c.start_time, c.end_time, public.contest_state(c),
         (select count(*)::int from public.questions q where q.contest_id = c.id),
         (select coalesce(sum(q.positive_marks), 0) from public.questions q where q.contest_id = c.id),
         (select coalesce(array_agg(distinct q.subject), '{}') from public.questions q where q.contest_id = c.id),
         (select case when bool_or(a.status = 'in_progress' and a.deadline_at > now()) then 'in_progress'
                      when bool_or(a.status = 'submitted') then 'submitted' end
            from public.attempts a where a.contest_id = c.id and a.user_id = (select auth.uid())),
         (select max(a.score) from public.attempts a
           where a.contest_id = c.id and a.user_id = (select auth.uid()) and a.status = 'submitted'),
         (select a.id from public.attempts a
           where a.contest_id = c.id and a.user_id = (select auth.uid())
           order by a.started_at desc limit 1)
    from public.contests c
    join public.exams e on e.id = c.exam_id
   where c.is_published and e.is_active
   order by coalesce(c.start_time, c.created_at) desc;
$$;

-- ---------------------------------------------------------------------------------------------
-- Attempts
-- ---------------------------------------------------------------------------------------------
create or replace function public.start_contest_attempt(p_contest uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  c public.contests;
  st text;
  existing public.attempts;
  new_id uuid;
  deadline timestamptz;
  ranked boolean;
begin
  if uid is null then raise exception 'sign in first' using errcode = '28000'; end if;
  select * into c from public.contests where id = p_contest and is_published;
  if not found then raise exception 'contest not found' using errcode = 'P0002'; end if;
  st := public.contest_state(c);
  if st = 'upcoming' then raise exception 'contest has not started yet' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.questions where contest_id = p_contest) then
    raise exception 'contest has no questions' using errcode = 'P0001';
  end if;

  select * into existing from public.attempts
   where user_id = uid and contest_id = p_contest and status = 'in_progress'
   order by started_at desc limit 1;
  if found then
    if existing.deadline_at > now() then return existing.id; end if;
    perform public.finalize_attempt(existing.id);
  end if;

  ranked := st = 'live' and not exists (
    select 1 from public.attempts where user_id = uid and contest_id = p_contest and is_ranked);
  deadline := now() + make_interval(mins => c.duration_minutes);
  if st = 'live' and c.end_time is not null and ranked then deadline := least(deadline, c.end_time); end if;

  insert into public.attempts (user_id, contest_id, is_ranked, deadline_at)
  values (uid, p_contest, ranked, deadline)
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.practice_filter_options()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with pool as (
    select q.* from public.questions q
    left join public.contests c on c.id = q.contest_id
    where q.visibility = 'public'
       or (q.visibility = 'contest' and c.is_published and public.contest_state(c) in ('ended', 'open'))
  )
  select jsonb_build_object(
    'total', (select count(*) from pool),
    'subjects', coalesce((select jsonb_agg(jsonb_build_object('subject', subject, 'count', n) order by subject)
                   from (select subject, count(*) n from pool group by subject) s), '[]'),
    'chapters', coalesce((select jsonb_agg(jsonb_build_object('subject', subject, 'chapter', chapter, 'count', n)
                                  order by subject, chapter)
                   from (select subject, chapter, count(*) n from pool where chapter <> '' group by subject, chapter) s), '[]'),
    'difficulties', coalesce((select jsonb_agg(jsonb_build_object('difficulty', difficulty, 'count', n))
                   from (select difficulty, count(*) n from pool group by difficulty) s), '[]'),
    'types', coalesce((select jsonb_agg(jsonb_build_object('type', question_type, 'count', n))
                   from (select question_type, count(*) n from pool group by question_type) s), '[]')
  );
$$;

create or replace function public.create_practice_test(
  p_name text, p_subjects text[], p_chapters text[], p_difficulties text[], p_types text[],
  p_count int, p_duration_minutes int)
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
    select q.id from public.questions q
    left join public.contests c on c.id = q.contest_id
    where (q.visibility = 'public'
           or (q.visibility = 'contest' and c.is_published and public.contest_state(c) in ('ended', 'open')))
      and (coalesce(cardinality(p_subjects), 0) = 0 or q.subject = any (p_subjects))
      and (coalesce(cardinality(p_chapters), 0) = 0 or q.chapter = any (p_chapters))
      and (coalesce(cardinality(p_difficulties), 0) = 0 or q.difficulty::text = any (p_difficulties))
      and (coalesce(cardinality(p_types), 0) = 0 or q.question_type::text = any (p_types))
    order by random()
    limit p_count
  ) picked;
  if ids is null then raise exception 'no questions match these filters' using errcode = 'P0001'; end if;

  insert into public.practice_tests (user_id, name, filters, question_ids, duration_minutes)
  values (uid,
          left(coalesce(nullif(btrim(p_name), ''), 'Practice test'), 80),
          jsonb_build_object('subjects', p_subjects, 'chapters', p_chapters,
                             'difficulties', p_difficulties, 'types', p_types),
          ids, p_duration_minutes)
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.start_practice_attempt(p_practice_test uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  pt public.practice_tests;
  existing public.attempts;
  new_id uuid;
begin
  if uid is null then raise exception 'sign in first' using errcode = '28000'; end if;
  select * into pt from public.practice_tests where id = p_practice_test and user_id = uid;
  if not found then raise exception 'practice test not found' using errcode = 'P0002'; end if;
  select * into existing from public.attempts
   where user_id = uid and practice_test_id = p_practice_test and status = 'in_progress'
   order by started_at desc limit 1;
  if found then
    if existing.deadline_at > now() then return existing.id; end if;
    perform public.finalize_attempt(existing.id);
  end if;
  insert into public.attempts (user_id, practice_test_id, deadline_at)
  values (uid, p_practice_test, now() + make_interval(mins => pt.duration_minutes))
  returning id into new_id;
  return new_id;
end;
$$;

-- The paper for an attempt (no answer keys).
create or replace function public.get_attempt_paper(p_attempt uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  a public.attempts;
  qids uuid[];
  title text;
begin
  select * into a from public.attempts where id = p_attempt and user_id = (select auth.uid());
  if not found then raise exception 'attempt not found' using errcode = 'P0002'; end if;
  qids := public.attempt_question_ids(p_attempt);
  if a.contest_id is not null then
    select c.title into title from public.contests c where c.id = a.contest_id;
  else
    select pt.name into title from public.practice_tests pt where pt.id = a.practice_test_id;
  end if;

  return jsonb_build_object(
    'attempt', jsonb_build_object(
      'id', a.id, 'status', a.status, 'title', title, 'contest_id', a.contest_id,
      'practice_test_id', a.practice_test_id, 'started_at', a.started_at,
      'deadline_at', a.deadline_at, 'server_now', now(), 'is_ranked', a.is_ranked),
    'instructions', (select c.instructions from public.contests c where c.id = a.contest_id),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'index', ord.n, 'subject', q.subject, 'section', s.name,
        'section_instructions', s.instructions,
        'type', q.question_type, 'text', q.text, 'image_url', q.image_url,
        'positive_marks', q.positive_marks, 'negative_marks', q.negative_marks,
        'partial_marking', q.partial_marking,
        'options', coalesce((select jsonb_agg(jsonb_build_object('label', o.label, 'text', o.text, 'image_url', o.image_url)
                                              order by o.label)
                               from public.question_options o where o.question_id = q.id), '[]'),
        'response', (select jsonb_build_object('selected_labels', r.selected_labels, 'numerical_value', r.numerical_value,
                                               'status', r.status, 'time_spent_seconds', r.time_spent_seconds)
                       from public.responses r where r.attempt_id = a.id and r.question_id = q.id)
      ) order by ord.n)
      from unnest(qids) with ordinality as ord(qid, n)
      join public.questions q on q.id = ord.qid
      left join public.contest_sections s on s.id = q.section_id), '[]')
  );
end;
$$;

create or replace function public.save_response(
  p_attempt uuid, p_question uuid, p_selected_labels text[], p_numerical_value text,
  p_marked boolean, p_time_delta_seconds int, p_new_visit boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a public.attempts;
  q public.questions;
  labels text[] := coalesce(p_selected_labels, '{}');
  num text := nullif(btrim(coalesce(p_numerical_value, '')), '');
  has_answer boolean;
begin
  select * into a from public.attempts where id = p_attempt and user_id = (select auth.uid());
  if not found then raise exception 'attempt not found' using errcode = 'P0002'; end if;
  if a.status <> 'in_progress' then raise exception 'attempt already submitted' using errcode = 'P0001'; end if;
  if now() > a.deadline_at + interval '15 seconds' then
    raise exception 'time is over' using errcode = 'P0001';
  end if;
  if not (p_question = any (public.attempt_question_ids(p_attempt))) then
    raise exception 'question is not part of this attempt' using errcode = 'P0001';
  end if;
  select * into q from public.questions where id = p_question;

  if q.question_type in ('single', 'multiple') then
    num := null;
    select coalesce(array_agg(distinct l order by l), '{}') into labels from unnest(labels) l;
    if exists (select 1 from unnest(labels) l
               where not exists (select 1 from public.question_options o where o.question_id = q.id and o.label = l)) then
      raise exception 'invalid option' using errcode = '22023';
    end if;
    if q.question_type = 'single' and cardinality(labels) > 1 then
      raise exception 'only one option allowed' using errcode = '22023';
    end if;
  else
    labels := '{}';
    if num is not null and (char_length(num) > 20 or num !~ '^-?[0-9]*\.?[0-9]+$') then
      raise exception 'enter a number' using errcode = '22023';
    end if;
  end if;
  has_answer := cardinality(labels) > 0 or num is not null;

  insert into public.responses as r (attempt_id, question_id, selected_labels, numerical_value, status,
                                     time_spent_seconds, visits, updated_at)
  values (p_attempt, p_question, labels, num,
          case when has_answer and p_marked then 'answered_marked' when has_answer then 'answered'
               when p_marked then 'marked' else 'not_answered' end,
          least(greatest(coalesce(p_time_delta_seconds, 0), 0), 900),
          case when p_new_visit then 1 else 0 end, now())
  on conflict (attempt_id, question_id) do update
     set selected_labels = excluded.selected_labels,
         numerical_value = excluded.numerical_value,
         status = excluded.status,
         time_spent_seconds = r.time_spent_seconds + excluded.time_spent_seconds,
         visits = r.visits + excluded.visits,
         updated_at = now();
end;
$$;

create or replace function public.submit_attempt(p_attempt uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.attempts where id = p_attempt and user_id = (select auth.uid())) then
    raise exception 'attempt not found' using errcode = 'P0002';
  end if;
  perform public.finalize_attempt(p_attempt);
end;
$$;

-- Full review of a submitted attempt: answers, keys, solutions, rank, per-question stats.
-- While a contest is still live, keys and solutions stay hidden (no answer sharing).
create or replace function public.get_attempt_review(p_attempt uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  a public.attempts;
  c public.contests;
  st text := 'open';
  locked boolean := false;
  qids uuid[];
  title text;
  my_rank int;
  total_ranked int;
  better int;
begin
  select * into a from public.attempts
   where id = p_attempt and (user_id = (select auth.uid()) or (select public.is_admin()));
  if not found then raise exception 'attempt not found' using errcode = 'P0002'; end if;
  if a.status = 'in_progress' then
    if a.deadline_at > now() then raise exception 'attempt still in progress' using errcode = 'P0001'; end if;
    perform public.finalize_attempt(p_attempt);
    select * into a from public.attempts where id = p_attempt;
  end if;
  qids := public.attempt_question_ids(p_attempt);

  if a.contest_id is not null then
    select * into c from public.contests where id = a.contest_id;
    st := public.contest_state(c);
    locked := st = 'live' and not (select public.is_admin());
    title := c.title;
    perform public.finalize_overdue_attempts(a.contest_id);
    select count(*) into total_ranked from public.attempts
     where contest_id = a.contest_id and status = 'submitted' and is_ranked;
    select count(*) into better from public.attempts x
     where x.contest_id = a.contest_id and x.status = 'submitted' and x.is_ranked
       and (x.score > a.score or (x.score = a.score and x.time_spent_seconds < a.time_spent_seconds));
    my_rank := better + 1;
  else
    select pt.name into title from public.practice_tests pt where pt.id = a.practice_test_id;
  end if;

  return jsonb_build_object(
    'attempt', jsonb_build_object(
      'id', a.id, 'title', title, 'contest_id', a.contest_id, 'practice_test_id', a.practice_test_id,
      'started_at', a.started_at, 'submitted_at', a.submitted_at, 'score', a.score,
      'max_score', a.max_score, 'correct', a.correct, 'partial', a.partial, 'incorrect', a.incorrect,
      'unattempted', a.unattempted, 'time_spent_seconds', a.time_spent_seconds, 'is_ranked', a.is_ranked,
      'contest_state', st, 'solutions_locked', locked,
      'rank', case when a.is_ranked then my_rank end,
      'ranked_participants', total_ranked,
      'percentile', case when a.is_ranked and total_ranked > 0
                         then round(100.0 * (total_ranked - my_rank) / total_ranked, 2) end),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'index', ord.n, 'subject', q.subject, 'chapter', q.chapter, 'topic', q.topic,
        'difficulty', q.difficulty, 'section', s.name,
        'type', q.question_type, 'text', q.text, 'image_url', q.image_url,
        'positive_marks', q.positive_marks, 'negative_marks', q.negative_marks,
        'options', coalesce((select jsonb_agg(jsonb_build_object('label', o.label, 'text', o.text, 'image_url', o.image_url)
                                              order by o.label)
                               from public.question_options o where o.question_id = q.id), '[]'),
        'selected_labels', r.selected_labels, 'numerical_value', r.numerical_value,
        'time_spent_seconds', coalesce(r.time_spent_seconds, 0), 'visits', coalesce(r.visits, 0),
        'marked', r.status in ('marked', 'answered_marked'),
        'marks', r.marks, 'is_correct', r.is_correct,
        'correct_labels', case when locked then null else k.correct_labels end,
        'answer_min', case when locked then null else k.answer_min end,
        'answer_max', case when locked then null else k.answer_max end,
        'solution_text', case when locked then null else sol.solution_text end,
        'solution_image_url', case when locked then null else sol.solution_image_url end,
        'solution_video_url', case when locked then null else sol.solution_video_url end,
        -- How everyone else did on this question (submitted attempts).
        'others_attempted', st2.attempted, 'others_correct', st2.correct, 'others_avg_time', st2.avg_time
      ) order by ord.n)
      from unnest(qids) with ordinality as ord(qid, n)
      join public.questions q on q.id = ord.qid
      left join public.contest_sections s on s.id = q.section_id
      left join public.responses r on r.attempt_id = a.id and r.question_id = q.id
      left join public.question_keys k on k.question_id = q.id
      left join public.question_solutions sol on sol.question_id = q.id
      left join lateral (
        select count(*) filter (where r2.is_correct is not null) as attempted,
               count(*) filter (where r2.is_correct) as correct,
               round(avg(r2.time_spent_seconds) filter (where r2.is_correct is not null)) as avg_time
          from public.responses r2 join public.attempts a2 on a2.id = r2.attempt_id
         where r2.question_id = q.id and a2.status = 'submitted') st2 on true), '[]')
  );
end;
$$;

create or replace function public.contest_leaderboard(p_contest uuid, p_limit int default 100)
returns table (rank bigint, username text, full_name text, score numeric, max_score numeric,
               time_spent_seconds int, submitted_at timestamptz, is_me boolean)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.contests where id = p_contest and is_published) then
    raise exception 'contest not found' using errcode = 'P0002';
  end if;
  perform public.finalize_overdue_attempts(p_contest);
  return query
    select rank() over (order by a.score desc, a.time_spent_seconds asc),
           p.username, p.full_name, a.score, a.max_score, a.time_spent_seconds, a.submitted_at,
           a.user_id = (select auth.uid())
      from public.attempts a
      join public.profiles p on p.id = a.user_id
     where a.contest_id = p_contest and a.status = 'submitted' and a.is_ranked
     order by a.score desc, a.time_spent_seconds asc, a.submitted_at asc
     limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Dashboard
-- ---------------------------------------------------------------------------------------------
create or replace function public.my_dashboard()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  xp numeric;
  streak int := 0;
  d date := (now() at time zone 'Asia/Kolkata')::date;
  active_days date[];
begin
  if uid is null then raise exception 'sign in first' using errcode = '28000'; end if;

  select coalesce(sum(greatest(a.score, 0)), 0) + 10 * count(*) into xp
    from public.attempts a where a.user_id = uid and a.status = 'submitted';

  select array_agg(distinct (r.updated_at at time zone 'Asia/Kolkata')::date) into active_days
    from public.responses r join public.attempts a on a.id = r.attempt_id
   where a.user_id = uid and r.status in ('answered', 'answered_marked');
  active_days := coalesce(active_days, '{}');
  if not (d = any (active_days)) then d := d - 1; end if;  -- today not done yet: count from yesterday
  while d = any (active_days) loop
    streak := streak + 1;
    d := d - 1;
  end loop;

  return jsonb_build_object(
    'xp', xp,
    'league', case when xp < 200 then 'Bronze' when xp < 600 then 'Silver' when xp < 1500 then 'Gold'
                   when xp < 3000 then 'Platinum' else 'Diamond' end,
    'league_progress', case when xp < 200 then round(100 * xp / 200) when xp < 600 then round(100 * (xp - 200) / 400)
                            when xp < 1500 then round(100 * (xp - 600) / 900) when xp < 3000 then round(100 * (xp - 1500) / 1500)
                            else 100 end,
    'streak', streak,
    'tests_taken', (select count(*) from public.attempts where user_id = uid and status = 'submitted'),
    'questions_attempted', (select count(*) from public.responses r join public.attempts a on a.id = r.attempt_id
                             where a.user_id = uid and r.is_correct is not null),
    'accuracy', (select round(100.0 * count(*) filter (where r.is_correct) / nullif(count(*) filter (where r.is_correct is not null), 0), 1)
                   from public.responses r join public.attempts a on a.id = r.attempt_id where a.user_id = uid),
    'heatmap', coalesce((
      select jsonb_object_agg(day, n) from (
        select (r.updated_at at time zone 'Asia/Kolkata')::date as day, count(*) as n
          from public.responses r join public.attempts a on a.id = r.attempt_id
         where a.user_id = uid and r.status in ('answered', 'answered_marked')
           and r.updated_at > now() - interval '182 days'
         group by 1) h), '{}'),
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object('subject', subject, 'attempted', att, 'correct', cor,
                                          'accuracy', round(100.0 * cor / nullif(att, 0), 1)) order by subject)
        from (select q.subject, count(*) filter (where r.is_correct is not null) att, count(*) filter (where r.is_correct) cor
                from public.responses r join public.attempts a on a.id = r.attempt_id
                join public.questions q on q.id = r.question_id
               where a.user_id = uid and a.status = 'submitted' group by q.subject) s), '[]'),
    'difficulties', coalesce((
      select jsonb_agg(jsonb_build_object('difficulty', difficulty, 'attempted', att, 'correct', cor,
                                          'accuracy', round(100.0 * cor / nullif(att, 0), 1)))
        from (select q.difficulty, count(*) filter (where r.is_correct is not null) att, count(*) filter (where r.is_correct) cor
                from public.responses r join public.attempts a on a.id = r.attempt_id
                join public.questions q on q.id = r.question_id
               where a.user_id = uid and a.status = 'submitted' group by q.difficulty) s), '[]'),
    'weak_chapters', coalesce((
      select jsonb_agg(jsonb_build_object('subject', subject, 'chapter', chapter, 'attempted', att,
                                          'accuracy', round(100.0 * cor / nullif(att, 0), 1)) order by 1.0 * cor / att, att desc)
        from (select q.subject, q.chapter, count(*) filter (where r.is_correct is not null) att, count(*) filter (where r.is_correct) cor
                from public.responses r join public.attempts a on a.id = r.attempt_id
                join public.questions q on q.id = r.question_id
               where a.user_id = uid and a.status = 'submitted' and q.chapter <> ''
               group by q.subject, q.chapter having count(*) filter (where r.is_correct is not null) >= 1
               order by 1.0 * count(*) filter (where r.is_correct) / count(*) filter (where r.is_correct is not null)
               limit 5) w), '[]'),
    'recent', coalesce((
      select jsonb_agg(x order by (x ->> 'started_at') desc) from (
        select jsonb_build_object('id', a.id, 'status', a.status, 'started_at', a.started_at,
                                  'title', coalesce(c.title, pt.name), 'kind', case when a.contest_id is null then 'practice' else 'contest' end,
                                  'score', a.score, 'max_score', a.max_score, 'is_ranked', a.is_ranked,
                                  'deadline_at', a.deadline_at, 'contest_id', a.contest_id,
                                  'practice_test_id', a.practice_test_id) as x
          from public.attempts a
          left join public.contests c on c.id = a.contest_id
          left join public.practice_tests pt on pt.id = a.practice_test_id
         where a.user_id = uid order by a.started_at desc limit 20) t), '[]')
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- AI quota (called by the server route before using the Gemini key)
-- ---------------------------------------------------------------------------------------------
create or replace function public.consume_ai_quota(p_daily_limit int default 20)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  used int;
begin
  if uid is null then return false; end if;
  insert into public.ai_usage as u (user_id, day, calls) values (uid, current_date, 1)
  on conflict (user_id, day) do update set calls = u.calls + 1
  returning calls into used;
  return used <= least(greatest(p_daily_limit, 1), 100);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Admin: save a whole question (text, options, key, solution) in one transaction
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_save_question(p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  qid uuid := nullif(p ->> 'id', '')::uuid;
  opt jsonb;
begin
  if not (select public.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;

  if qid is null then
    insert into public.questions (contest_id, section_id, question_number, subject, chapter, topic, difficulty,
                                  question_type, text, image_url, positive_marks, negative_marks, partial_marking,
                                  source, tags, visibility)
    values (nullif(p ->> 'contest_id', '')::uuid, nullif(p ->> 'section_id', '')::uuid,
            nullif(p ->> 'question_number', '')::int, p ->> 'subject', coalesce(p ->> 'chapter', ''),
            coalesce(p ->> 'topic', ''), coalesce(p ->> 'difficulty', 'medium')::public.difficulty,
            (p ->> 'question_type')::public.question_type, p ->> 'text', nullif(p ->> 'image_url', ''),
            coalesce((p ->> 'positive_marks')::numeric, 4), coalesce((p ->> 'negative_marks')::numeric, 0),
            coalesce((p ->> 'partial_marking')::boolean, false), coalesce(p ->> 'source', ''),
            coalesce((select array_agg(t) from jsonb_array_elements_text(p -> 'tags') t), '{}'),
            coalesce(p ->> 'visibility', 'contest'))
    returning id into qid;
  else
    update public.questions set
      contest_id = nullif(p ->> 'contest_id', '')::uuid, section_id = nullif(p ->> 'section_id', '')::uuid,
      question_number = nullif(p ->> 'question_number', '')::int, subject = p ->> 'subject',
      chapter = coalesce(p ->> 'chapter', ''), topic = coalesce(p ->> 'topic', ''),
      difficulty = coalesce(p ->> 'difficulty', 'medium')::public.difficulty,
      question_type = (p ->> 'question_type')::public.question_type, text = p ->> 'text',
      image_url = nullif(p ->> 'image_url', ''),
      positive_marks = coalesce((p ->> 'positive_marks')::numeric, 4),
      negative_marks = coalesce((p ->> 'negative_marks')::numeric, 0),
      partial_marking = coalesce((p ->> 'partial_marking')::boolean, false),
      source = coalesce(p ->> 'source', ''),
      tags = coalesce((select array_agg(t) from jsonb_array_elements_text(p -> 'tags') t), '{}'),
      visibility = coalesce(p ->> 'visibility', 'contest')
    where id = qid;
    if not found then raise exception 'question not found'; end if;
  end if;

  delete from public.question_options where question_id = qid;
  for opt in select * from jsonb_array_elements(coalesce(p -> 'options', '[]')) loop
    insert into public.question_options (question_id, label, text, image_url)
    values (qid, opt ->> 'label', coalesce(opt ->> 'text', ''), nullif(opt ->> 'image_url', ''));
  end loop;

  insert into public.question_keys (question_id, correct_labels, answer_min, answer_max)
  values (qid,
          coalesce((select array_agg(t order by t) from jsonb_array_elements_text(p -> 'correct_labels') t), '{}'),
          nullif(p ->> 'answer_min', '')::numeric, nullif(p ->> 'answer_max', '')::numeric)
  on conflict (question_id) do update set correct_labels = excluded.correct_labels,
    answer_min = excluded.answer_min, answer_max = excluded.answer_max;

  insert into public.question_solutions (question_id, solution_text, solution_image_url, solution_video_url)
  values (qid, coalesce(p ->> 'solution_text', ''), nullif(p ->> 'solution_image_url', ''),
          nullif(p ->> 'solution_video_url', ''))
  on conflict (question_id) do update set solution_text = excluded.solution_text,
    solution_image_url = excluded.solution_image_url, solution_video_url = excluded.solution_video_url;

  return qid;
end;
$$;

create or replace function public.admin_overview()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (select public.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'questions', (select count(*) from public.questions),
    'contests', (select count(*) from public.contests),
    'attempts', (select count(*) from public.attempts where status = 'submitted'),
    'attempts_today', (select count(*) from public.attempts where started_at > now() - interval '1 day'));
end;
$$;

-- Clients may call only these.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.list_contests() to anon, authenticated;
grant execute on function public.contest_leaderboard(uuid, int) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.start_contest_attempt(uuid) to authenticated;
grant execute on function public.start_practice_attempt(uuid) to authenticated;
grant execute on function public.practice_filter_options() to authenticated;
grant execute on function public.create_practice_test(text, text[], text[], text[], text[], int, int) to authenticated;
grant execute on function public.get_attempt_paper(uuid) to authenticated;
grant execute on function public.save_response(uuid, uuid, text[], text, boolean, int, boolean) to authenticated;
grant execute on function public.submit_attempt(uuid) to authenticated;
grant execute on function public.get_attempt_review(uuid) to authenticated;
grant execute on function public.my_dashboard() to authenticated;
grant execute on function public.consume_ai_quota(int) to authenticated;
grant execute on function public.admin_save_question(jsonb) to authenticated;
grant execute on function public.admin_overview() to authenticated;
revoke execute on function public.contest_state(public.contests) from authenticated;
revoke execute on function public.attempt_question_ids(uuid) from authenticated;
revoke execute on function public.finalize_attempt(uuid) from authenticated;
revoke execute on function public.finalize_overdue_attempts(uuid) from authenticated;
revoke execute on function public.score_answer(public.question_type, boolean, numeric, numeric, text[], numeric, numeric, text[], text) from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
