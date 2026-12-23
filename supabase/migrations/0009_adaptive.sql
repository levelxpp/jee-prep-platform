-- Adaptive practice (chemistry first): Glicko-2 ratings per student per chapter and per question.
--
--   * Every chemistry chapter has a JEE weightage. A student has a rating per chapter
--     (Glicko-2: rating, deviation RD, volatility); their overall rating is the weightage-
--     weighted mean of chapter ratings.
--   * Every question has its own rating too, learned from how students do on it (a question
--     that strong students get wrong becomes "harder"). New questions start from their
--     difficulty tag: easy 1300, medium 1500, hard 1700.
--   * Next question: one the student has not solved, rated slightly above their chapter
--     rating (target: rating + 50, i.e. a bit of a stretch), with some randomness.
--   * Each answer is a Glicko-2 "game" between student and question, with a graded score:
--       correct within the expected time        1.00
--       correct but slow                        down to 0.70 (time factor)
--       wrong, "silly" (fast and well below the student's level)   0.15, counted separately
--       wrong                                   0.00
--   * Everything runs server-side (security definer): answer keys never reach the browser and
--     ratings cannot be edited by clients.

create table public.chapters (
  id text primary key,                 -- slug
  subject text not null,
  branch text not null,                -- physical / organic / inorganic
  name text not null,                  -- must match questions.chapter
  weight numeric not null check (weight > 0),  -- relative JEE weightage (approximate)
  sort int not null default 0
);

create table public.question_ratings (
  question_id uuid primary key references public.questions (id) on delete cascade,
  rating double precision not null,
  rd double precision not null default 200,
  vol double precision not null default 0.06,
  attempts int not null default 0,
  correct int not null default 0
);

create table public.chapter_ratings (
  user_id uuid not null references auth.users (id) on delete cascade,
  chapter_id text not null references public.chapters (id) on delete cascade,
  rating double precision not null default 1500,
  rd double precision not null default 350,
  vol double precision not null default 0.06,
  attempts int not null default 0,
  correct int not null default 0,
  silly int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

create table public.adaptive_answers (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  chapter_id text not null references public.chapters (id) on delete cascade,
  outcome text not null,               -- correct / incorrect / partial / unattempted
  score double precision not null,     -- 0..1 graded result used by Glicko-2
  silly boolean not null default false,
  time_ms int not null,
  expected_ms int not null,
  user_before double precision not null,
  user_after double precision not null,
  question_before double precision not null,
  question_after double precision not null,
  attempt_id uuid references public.attempts (id) on delete set null,  -- set when it came from a drill
  created_at timestamptz not null default now()
);
create index on public.adaptive_answers (user_id, created_at desc);
create index on public.adaptive_answers (user_id, question_id);

alter table public.chapters enable row level security;
alter table public.question_ratings enable row level security;
alter table public.chapter_ratings enable row level security;
alter table public.adaptive_answers enable row level security;
create policy "chapters are public" on public.chapters for select to anon, authenticated using (true);
create policy "own chapter ratings" on public.chapter_ratings for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own adaptive answers" on public.adaptive_answers for select to authenticated
  using (user_id = (select auth.uid()));
-- question_ratings: no direct access; exposed through the functions below.

-- ------------------------------------------------------------------ Glicko-2

-- One rating period with one game against (opp_rating, opp_rd), graded score in [0, 1].
-- Returns the new (rating, rd, vol). Glickman's algorithm, Illinois iteration for volatility.
create or replace function public.glicko2_update(
  p_rating double precision, p_rd double precision, p_vol double precision,
  p_opp_rating double precision, p_opp_rd double precision, p_score double precision,
  out rating double precision, out rd double precision, out vol double precision)
language plpgsql immutable set search_path = ''
as $$
declare
  scale constant double precision := 173.7178;
  tau constant double precision := 0.5;
  eps constant double precision := 0.000001;
  mu double precision := (p_rating - 1500) / scale;
  phi double precision := p_rd / scale;
  muj double precision := (p_opp_rating - 1500) / scale;
  phij double precision := p_opp_rd / scale;
  g double precision;
  e double precision;
  v double precision;
  delta double precision;
  a double precision;
  aa double precision;
  b double precision;
  c double precision;
  fa double precision;
  fb double precision;
  fc double precision;
  k int;
  phistar double precision;
  phinew double precision;
begin
  g := 1 / sqrt(1 + 3 * phij * phij / (pi() * pi()));
  e := 1 / (1 + exp(-g * (mu - muj)));
  v := 1 / (g * g * e * (1 - e));
  delta := v * g * (p_score - e);

  a := ln(p_vol * p_vol);
  aa := a;
  if delta * delta > phi * phi + v then
    b := ln(delta * delta - phi * phi - v);
  else
    k := 1;
    loop
      b := a - k * tau;
      exit when (exp(b) * (delta * delta - phi * phi - v - exp(b)) / (2 * power(phi * phi + v + exp(b), 2))
                 - (b - a) / (tau * tau)) >= 0;
      k := k + 1;
    end loop;
  end if;
  fa := exp(aa) * (delta * delta - phi * phi - v - exp(aa)) / (2 * power(phi * phi + v + exp(aa), 2)) - (aa - a) / (tau * tau);
  fb := exp(b) * (delta * delta - phi * phi - v - exp(b)) / (2 * power(phi * phi + v + exp(b), 2)) - (b - a) / (tau * tau);
  for i in 1..100 loop
    exit when abs(b - aa) <= eps;
    c := aa + (aa - b) * fa / (fb - fa);
    fc := exp(c) * (delta * delta - phi * phi - v - exp(c)) / (2 * power(phi * phi + v + exp(c), 2)) - (c - a) / (tau * tau);
    if fc * fb <= 0 then
      aa := b; fa := fb;
    else
      fa := fa / 2;
    end if;
    b := c; fb := fc;
  end loop;
  vol := exp(aa / 2);

  phistar := sqrt(phi * phi + vol * vol);
  phinew := 1 / sqrt(1 / (phistar * phistar) + 1 / v);
  rating := scale * (mu + phinew * phinew * g * (p_score - e)) + 1500;
  rd := greatest(30, least(350, scale * phinew));
end;
$$;

-- Probability that a player (r, rd) beats a question rated rj (Glicko-2 expected score).
create or replace function public.glicko2_expected(p_rating double precision, p_rd double precision,
                                                   p_opp double precision)
returns double precision
language sql immutable set search_path = ''
as $$
  select 1 / (1 + exp(-(1 / sqrt(1 + 3 * power(p_rd / 173.7178, 2) / (pi() * pi())))
                      * ((p_rating - p_opp) / 173.7178)));
$$;

-- ------------------------------------------------------------------ helpers

create or replace function public.initial_question_rating(p public.difficulty)
returns double precision language sql immutable set search_path = ''
as $$ select case p when 'easy' then 1300 when 'hard' then 1700 else 1500 end::double precision; $$;

create or replace function public.expected_time_ms(p public.difficulty)
returns int language sql immutable set search_path = ''
as $$ select case p when 'easy' then 90000 when 'hard' then 240000 else 150000 end; $$;

-- ------------------------------------------------------------------ API

-- The student's ratings: every chapter of the subject (unplayed ones at 1500 / RD 350) and the
-- weightage-weighted overall rating.
create or replace function public.adaptive_profile(p_subject text default 'Chemistry')
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  chapters jsonb;
  overall double precision;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select jsonb_agg(jsonb_build_object(
           'id', c.id, 'name', c.name, 'branch', c.branch, 'weight', c.weight,
           'rating', round(coalesce(r.rating, 1500)), 'rd', round(coalesce(r.rd, 350)),
           'attempts', coalesce(r.attempts, 0), 'correct', coalesce(r.correct, 0),
           'silly', coalesce(r.silly, 0),
           'questions', (select count(*) from public.questions q
                         where q.subject = c.subject and q.chapter = c.name and q.visibility = 'public'))
           order by c.sort),
         sum(c.weight * coalesce(r.rating, 1500)) / nullif(sum(c.weight), 0)
    into chapters, overall
  from public.chapters c
  left join public.chapter_ratings r on r.chapter_id = c.id and r.user_id = uid
  where c.subject = p_subject;
  return jsonb_build_object('subject', p_subject, 'overall', round(coalesce(overall, 1500)),
                            'chapters', coalesce(chapters, '[]'::jsonb));
end;
$$;

-- Picks the next question for this chapter (without its answer).
create or replace function public.adaptive_next(p_chapter text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  ch public.chapters;
  ur double precision;
  urd double precision;
  target double precision;
  q public.questions;
  qr double precision;
  opts jsonb;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into ch from public.chapters where id = p_chapter;
  if not found then raise exception 'unknown chapter'; end if;
  select rating, rd into ur, urd from public.chapter_ratings where user_id = uid and chapter_id = ch.id;
  ur := coalesce(ur, 1500);
  urd := coalesce(urd, 350);
  target := ur + 50;  -- slightly above the student's level

  select qq.* into q
  from public.questions qq
  left join public.question_ratings r on r.question_id = qq.id
  where qq.subject = ch.subject and qq.chapter = ch.name and qq.visibility = 'public'
    -- never one already solved; a missed one only comes back after 5 other answers
    and not exists (select 1 from public.adaptive_answers a
                    where a.user_id = uid and a.question_id = qq.id and a.outcome = 'correct')
    and not exists (select 1 from (select question_id from public.adaptive_answers a
                                   where a.user_id = uid order by a.created_at desc limit 5) recent
                    where recent.question_id = qq.id)
  order by abs(coalesce(r.rating, public.initial_question_rating(qq.difficulty)) - target) + random() * 60
  limit 1;
  if not found then
    return jsonb_build_object('done', true, 'rating', round(ur));
  end if;
  qr := coalesce((select rating from public.question_ratings where question_id = q.id),
                 public.initial_question_rating(q.difficulty));
  select coalesce(jsonb_agg(jsonb_build_object('label', o.label, 'text', o.text) order by o.label), '[]')
    into opts from public.question_options o where o.question_id = q.id;
  return jsonb_build_object(
    'done', false,
    'question', jsonb_build_object('id', q.id, 'text', q.text, 'image_url', q.image_url, 'type', q.question_type,
                                   'difficulty', q.difficulty, 'options', opts, 'chapter', ch.id,
                                   'expected_ms', public.expected_time_ms(q.difficulty)),
    'rating', round(ur), 'rd', round(urd), 'question_rating', round(qr),
    'expected_success', round((public.glicko2_expected(ur, urd, qr) * 100)::numeric));
end;
$$;

-- Grades one answer of a user and updates both ratings. Internal: called by adaptive_answer
-- (the student's own answer) and by the drill trigger in 0010 (answers of a submitted drill).
create or replace function public.adaptive_apply(p_user uuid, p_question uuid, p_selected text[], p_numerical text,
                                                 p_time_ms int, p_attempt uuid default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := p_user;
  q public.questions;
  ch public.chapters;
  k public.question_keys;
  ur public.chapter_ratings;
  qrow public.question_ratings;
  res record;
  t_exp int;
  t int := greatest(0, least(coalesce(p_time_ms, 0), 3600000));
  score double precision;
  v_silly boolean := false;
  nu record;
  nq record;
  sol text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into q from public.questions where id = p_question and visibility = 'public';
  if not found then raise exception 'unknown question'; end if;
  select * into ch from public.chapters where subject = q.subject and name = q.chapter;
  if not found then raise exception 'question has no adaptive chapter'; end if;
  select * into k from public.question_keys where question_id = q.id;

  insert into public.chapter_ratings (user_id, chapter_id) values (uid, ch.id) on conflict do nothing;
  select * into ur from public.chapter_ratings where user_id = uid and chapter_id = ch.id for update;
  insert into public.question_ratings (question_id, rating)
    values (q.id, public.initial_question_rating(q.difficulty)) on conflict do nothing;
  select * into qrow from public.question_ratings where question_id = q.id for update;

  select * into res from public.score_answer(q.question_type, q.partial_marking, q.positive_marks, q.negative_marks,
                                             coalesce(k.correct_labels, '{}'), k.answer_min, k.answer_max,
                                             coalesce(k.accepted_values, '{}'), coalesce(p_selected, '{}'), p_numerical);
  t_exp := public.expected_time_ms(q.difficulty);
  if res.outcome = 'correct' then
    -- time factor: full credit within the expected time, then down to 0.70 at 2x the time
    score := case when t <= t_exp then 1.0 else greatest(0.70, 1.0 - 0.30 * (t::double precision / t_exp - 1)) end;
  elsif res.outcome = 'partial' then
    score := 0.5;
  else
    -- a "silly" mistake: answered fast on a question well below the student's level
    v_silly := res.outcome = 'incorrect' and t < 0.35 * t_exp and qrow.rating < ur.rating - 100;
    score := case when v_silly then 0.15 else 0.0 end;
  end if;

  select * into nu from public.glicko2_update(ur.rating, ur.rd, ur.vol, qrow.rating, qrow.rd, score);
  select * into nq from public.glicko2_update(qrow.rating, qrow.rd, qrow.vol, ur.rating, ur.rd, 1 - score);

  update public.chapter_ratings
     set rating = nu.rating, rd = nu.rd, vol = nu.vol, attempts = attempts + 1,
         correct = correct + (res.outcome = 'correct')::int, silly = silly + v_silly::int, updated_at = now()
   where user_id = uid and chapter_id = ch.id;
  update public.question_ratings
     set rating = nq.rating, rd = greatest(50, nq.rd), vol = nq.vol, attempts = attempts + 1,
         correct = correct + (res.outcome = 'correct')::int
   where question_id = q.id;
  insert into public.adaptive_answers (user_id, question_id, chapter_id, outcome, score, silly, time_ms, expected_ms,
                                       user_before, user_after, question_before, question_after, attempt_id)
  values (uid, q.id, ch.id, res.outcome, score, v_silly, t, t_exp, ur.rating, nu.rating, qrow.rating, nq.rating, p_attempt);

  select s.solution_text into sol from public.question_solutions s where s.question_id = q.id;
  return jsonb_build_object(
    'outcome', res.outcome, 'score', score, 'silly', v_silly,
    'rating_before', round(ur.rating), 'rating_after', round(nu.rating),
    'delta', round(nu.rating - ur.rating), 'rd', round(nu.rd),
    'question_rating', round(nq.rating),
    'correct_labels', coalesce(k.correct_labels, '{}'),
    'answer', case when k.answer_min is null then null
                   when k.answer_max is null or k.answer_max = k.answer_min then k.answer_min::text
                   else k.answer_min::text || ' to ' || k.answer_max::text end,
    'solution', coalesce(sol, ''));
end;
$$;

-- The student's own answer in single-question adaptive practice.
create or replace function public.adaptive_answer(p_question uuid, p_selected text[], p_numerical text, p_time_ms int)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  return public.adaptive_apply((select auth.uid()), p_question, p_selected, p_numerical, p_time_ms, null);
end;
$$;

revoke execute on function public.glicko2_update(double precision, double precision, double precision,
  double precision, double precision, double precision) from public, anon, authenticated;
revoke execute on function public.adaptive_profile(text) from public, anon;
revoke execute on function public.adaptive_next(text) from public, anon;
revoke execute on function public.adaptive_answer(uuid, text[], text, int) from public, anon;
revoke execute on function public.adaptive_apply(uuid, uuid, text[], text, int, uuid) from public, anon, authenticated;
grant execute on function public.adaptive_profile(text) to authenticated;
grant execute on function public.adaptive_next(text) to authenticated;
grant execute on function public.adaptive_answer(uuid, text[], text, int) to authenticated;

-- ------------------------------------------------------------------ chemistry chapters
-- Relative weightage is an approximation of how often each chapter appears in JEE papers.
insert into public.chapters (id, subject, branch, name, weight, sort) values
  ('mole-concept',          'Chemistry', 'physical',  'Mole concept',                     3, 1),
  ('atomic-structure',      'Chemistry', 'physical',  'Atomic structure',                 3, 2),
  ('states-of-matter',      'Chemistry', 'physical',  'States of matter',                 2, 3),
  ('thermodynamics',        'Chemistry', 'physical',  'Thermodynamics',                   4, 4),
  ('chemical-equilibrium',  'Chemistry', 'physical',  'Chemical equilibrium',             3, 5),
  ('ionic-equilibrium',     'Chemistry', 'physical',  'Ionic equilibrium',                4, 6),
  ('electrochemistry',      'Chemistry', 'physical',  'Electrochemistry',                 4, 7),
  ('chemical-kinetics',     'Chemistry', 'physical',  'Chemical kinetics',                4, 8),
  ('solutions',             'Chemistry', 'physical',  'Solutions',                        3, 9),
  ('periodic-table',        'Chemistry', 'inorganic', 'Periodic table',                   2, 10),
  ('chemical-bonding',      'Chemistry', 'inorganic', 'Chemical bonding',                 5, 11),
  ('coordination',          'Chemistry', 'inorganic', 'Coordination compounds',           5, 12),
  ('p-block',               'Chemistry', 'inorganic', 'p-block elements',                 4, 13),
  ('d-block',               'Chemistry', 'inorganic', 'd-block elements',                 3, 14),
  ('metallurgy',            'Chemistry', 'inorganic', 'Metallurgy',                       1, 15),
  ('goc',                   'Chemistry', 'organic',   'General organic chemistry',        5, 16),
  ('hydrocarbons',          'Chemistry', 'organic',   'Hydrocarbons',                     3, 17),
  ('haloalkanes',           'Chemistry', 'organic',   'Haloalkanes',                      3, 18),
  ('alcohols',              'Chemistry', 'organic',   'Alcohols, phenols and ethers',     3, 19),
  ('aldehydes-ketones',     'Chemistry', 'organic',   'Aldehydes and ketones',            4, 20),
  ('carboxylic-acids',      'Chemistry', 'organic',   'Carboxylic acids and derivatives', 3, 21),
  ('amines',                'Chemistry', 'organic',   'Amines',                         2, 22),
  ('biomolecules',          'Chemistry', 'organic',   'Biomolecules',                     2, 23);
