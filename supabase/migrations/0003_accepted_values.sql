-- Integer/numerical questions with several accepted answers (e.g. a key of "80 or 150 or 220").
alter table public.question_keys add column accepted_values numeric[] not null default '{}';

drop function public.score_answer(public.question_type, boolean, numeric, numeric, text[], numeric, numeric, text[], text);

create or replace function public.score_answer(
  p_type public.question_type, p_partial boolean, p_pos numeric, p_neg numeric,
  p_key_labels text[], p_min numeric, p_max numeric, p_values numeric[],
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

  if p_numerical is null or btrim(p_numerical) = '' then
    marks := 0; outcome := 'unattempted'; return;
  end if;
  begin
    v := btrim(p_numerical)::numeric;
  exception when others then
    marks := -p_neg; outcome := 'incorrect'; return;
  end;
  if (p_min is not null and v >= p_min and v <= coalesce(p_max, p_min)) or v = any (coalesce(p_values, '{}')) then
    marks := p_pos; outcome := 'correct';
  else
    marks := -p_neg; outcome := 'incorrect';
  end if;
end;
$$;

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
           coalesce(k.correct_labels, '{}'), k.answer_min, k.answer_max, coalesce(k.accepted_values, '{}'),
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

  insert into public.question_keys (question_id, correct_labels, answer_min, answer_max, accepted_values)
  values (qid,
          coalesce((select array_agg(t order by t) from jsonb_array_elements_text(p -> 'correct_labels') t), '{}'),
          nullif(p ->> 'answer_min', '')::numeric, nullif(p ->> 'answer_max', '')::numeric,
          coalesce((select array_agg(t::numeric) from jsonb_array_elements_text(p -> 'accepted_values') t), '{}'))
  on conflict (question_id) do update set correct_labels = excluded.correct_labels,
    answer_min = excluded.answer_min, answer_max = excluded.answer_max, accepted_values = excluded.accepted_values;

  insert into public.question_solutions (question_id, solution_text, solution_image_url, solution_video_url)
  values (qid, coalesce(p ->> 'solution_text', ''), nullif(p ->> 'solution_image_url', ''),
          nullif(p ->> 'solution_video_url', ''))
  on conflict (question_id) do update set solution_text = excluded.solution_text,
    solution_image_url = excluded.solution_image_url, solution_video_url = excluded.solution_video_url;

  return qid;
end;
$$;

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
        'accepted_values', case when locked then null else k.accepted_values end,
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

revoke execute on function public.score_answer(public.question_type, boolean, numeric, numeric, text[], numeric, numeric, numeric[], text[], text) from public, anon, authenticated;
revoke execute on function public.finalize_attempt(uuid) from public, anon, authenticated;
