-- Exam engine tests (run against the local stub database). Any failed check raises.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create or replace function pg_temp.check(cond boolean, what text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'CHECK FAILED: %', what; end if;
  raise notice 'ok  %', what;
end $$;

-- Scoring rules -------------------------------------------------------------------------------
select pg_temp.check((public.score_answer('multiple', true, 4, 2, '{A,B,D}', null, null, '{}', '{A,B,D}', null)).marks = 4, 'multi: all correct = +4');
select pg_temp.check((public.score_answer('multiple', true, 4, 2, '{A,B,D}', null, null, '{}', '{A,B}', null)).marks = 2, 'multi: two of three = +2');
select pg_temp.check((public.score_answer('multiple', true, 4, 2, '{A,B,D}', null, null, '{}', '{D}', null)).marks = 1, 'multi: one of three = +1');
select pg_temp.check((public.score_answer('multiple', true, 4, 2, '{A,B,C,D}', null, null, '{}', '{A,B,C}', null)).marks = 3, 'multi: three of four = +3');
select pg_temp.check((public.score_answer('multiple', true, 4, 2, '{A,B,D}', null, null, '{}', '{A,C}', null)).marks = -2, 'multi: any wrong = -2');
select pg_temp.check((public.score_answer('multiple', true, 4, 2, '{A}', null, null, '{}', '{}', null)).marks = 0, 'multi: blank = 0');
select pg_temp.check((public.score_answer('single', false, 3, 1, '{C}', null, null, '{}', '{C}', null)).marks = 3, 'single: right = +3');
select pg_temp.check((public.score_answer('single', false, 3, 1, '{C}', null, null, '{}', '{B}', null)).marks = -1, 'single: wrong = -1');
select pg_temp.check((public.score_answer('integer', false, 4, 0, '{}', 5, 5, '{}', '{}', '5')).marks = 4, 'integer: exact = +4');
select pg_temp.check((public.score_answer('integer', false, 4, 0, '{}', 5, 5, '{}', '{}', '6')).marks = 0, 'integer: wrong = 0 (no negative)');
select pg_temp.check((public.score_answer('numerical', false, 3, 0, '{}', 1.49, 1.51, '{}', '{}', '1.5')).marks = 3, 'numerical: in range');
select pg_temp.check((public.score_answer('numerical', false, 3, 0, '{}', 1.49, 1.51, '{}', '{}', '1.6')).outcome = 'incorrect', 'numerical: out of range');
select pg_temp.check((public.score_answer('numerical', false, 3, 0, '{}', 1.49, 1.51, '{}', '{}', 'abc')).outcome = 'incorrect', 'numerical: garbage is incorrect');

select pg_temp.check((public.score_answer('integer', false, 4, 0, '{}', null, null, '{80,150,220}', '{}', '150')).marks = 4, 'integer: any accepted value');
select pg_temp.check((public.score_answer('integer', false, 4, 0, '{}', null, null, '{80,150,220}', '{}', '151')).marks = 0, 'integer: not an accepted value');

-- Fixture -------------------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@x.com', '{"full_name":"Admin"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@x.com', '{"username":"bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@x.com', '{}'),
  ('00000000-0000-0000-0000-00000000000d', 'bob@y.com', '{}');
select pg_temp.check((select count(*) from public.profiles) = 4, 'profiles created by trigger');
select pg_temp.check((select username from public.profiles where id = '00000000-0000-0000-0000-00000000000d') = 'bob1', 'usernames are made unique');
insert into public.admins values ('00000000-0000-0000-0000-00000000000a');

insert into public.exams (id, slug, name) values ('10000000-0000-0000-0000-000000000001', 'jee-advanced', 'JEE Advanced');
insert into public.contests (id, exam_id, slug, title, duration_minutes, is_published) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'open-paper', 'Open paper', 180, true);
insert into public.contests (id, exam_id, slug, title, duration_minutes, start_time, end_time, is_published) values
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'live-one', 'Live contest', 60,
   now() - interval '10 minutes', now() + interval '2 hours', true),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'future', 'Future contest', 60,
   now() + interval '1 day', now() + interval '2 days', true);

-- Admin creates questions through the API, as the admin user.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select public.admin_save_question(jsonb_build_object(
  'contest_id', '20000000-0000-0000-0000-000000000001', 'question_number', 1, 'subject', 'Mathematics',
  'chapter', 'Conics', 'question_type', 'multiple', 'text', 'Q1 multi', 'positive_marks', 4, 'negative_marks', 2,
  'partial_marking', true, 'visibility', 'public',
  'options', jsonb_build_array(jsonb_build_object('label','A','text','a'), jsonb_build_object('label','B','text','b'),
                               jsonb_build_object('label','C','text','c'), jsonb_build_object('label','D','text','d')),
  'correct_labels', jsonb_build_array('A','B','D'), 'solution_text', 'because'));
select public.admin_save_question(jsonb_build_object(
  'contest_id', '20000000-0000-0000-0000-000000000001', 'question_number', 2, 'subject', 'Physics',
  'question_type', 'single', 'text', 'Q2 single', 'positive_marks', 3, 'negative_marks', 1, 'visibility', 'public',
  'options', jsonb_build_array(jsonb_build_object('label','A'), jsonb_build_object('label','B'),
                               jsonb_build_object('label','C'), jsonb_build_object('label','D')),
  'correct_labels', jsonb_build_array('C')));
select public.admin_save_question(jsonb_build_object(
  'contest_id', '20000000-0000-0000-0000-000000000001', 'question_number', 3, 'subject', 'Chemistry',
  'question_type', 'numerical', 'text', 'Q3 numerical', 'positive_marks', 3, 'negative_marks', 0, 'visibility', 'public',
  'answer_min', 1.49, 'answer_max', 1.51));
select public.admin_save_question(jsonb_build_object(
  'contest_id', '20000000-0000-0000-0000-000000000002', 'question_number', 1, 'subject', 'Physics',
  'question_type', 'integer', 'text', 'Live Q', 'positive_marks', 4, 'negative_marks', 0,
  'answer_min', 7, 'answer_max', 7, 'solution_text', 'secret solution'));
select public.admin_save_question(jsonb_build_object(
  'contest_id', '20000000-0000-0000-0000-000000000003', 'question_number', 1, 'subject', 'Physics',
  'question_type', 'integer', 'text', 'Future Q', 'answer_min', 1, 'answer_max', 1));
select pg_temp.check((select count(*) from public.question_keys) = 5, 'admin can read keys');

-- A normal user cannot do admin things or read keys/questions directly.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) from public.question_keys) = 0, 'user cannot read answer keys');
select pg_temp.check((select count(*) from public.questions) = 0, 'user cannot read questions table directly');
select pg_temp.check((select count(*) from public.question_solutions) = 0, 'user cannot read solutions directly');
do $$ begin
  perform public.admin_save_question('{"subject":"x","question_type":"single","text":"hack"}');
  raise exception 'should have failed';
exception when insufficient_privilege then raise notice 'ok  non-admin cannot save questions'; end $$;
do $$ begin
  insert into public.attempts (user_id, contest_id, deadline_at, status, score)
  values ('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000001', now(), 'submitted', 999);
  raise exception 'should have failed';
exception when insufficient_privilege then raise notice 'ok  user cannot insert fake attempts'; end $$;
select pg_temp.check((select count(*) from public.list_contests()) = 3, 'list_contests shows published contests');
select pg_temp.check((select question_count from public.list_contests() where slug = 'open-paper') = 3, 'question count');
select pg_temp.check((select total_marks from public.list_contests() where slug = 'open-paper') = 10, 'total marks');

-- Future contest cannot be started.
do $$ begin
  perform public.start_contest_attempt('20000000-0000-0000-0000-000000000003');
  raise exception 'should have failed';
exception when raise_exception then raise notice 'ok  upcoming contest cannot start'; end $$;

-- Bob takes the open paper.
create temp table v (k text primary key, id uuid);
grant all on v to authenticated;
insert into v select 'bob_open', public.start_contest_attempt('20000000-0000-0000-0000-000000000001');
select pg_temp.check((select id from v where k = 'bob_open') = public.start_contest_attempt('20000000-0000-0000-0000-000000000001'),
                     'starting again resumes the same attempt');
select pg_temp.check(jsonb_array_length(public.get_attempt_paper((select id from v where k='bob_open')) -> 'questions') = 3, 'paper has 3 questions');
select pg_temp.check(public.get_attempt_paper((select id from v where k='bob_open'))::text not like '%correct%', 'paper contains no answer keys');

reset role;
-- Look up question ids as superuser for the rest of the test.
insert into v select 'q1', id from public.questions where text = 'Q1 multi';
insert into v select 'q2', id from public.questions where text = 'Q2 single';
insert into v select 'q3', id from public.questions where text = 'Q3 numerical';
insert into v select 'qlive', id from public.questions where text = 'Live Q';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.save_response((select id from v where k='bob_open'), (select id from v where k='q1'), '{B,A}', null, false, 30, true);
select public.save_response((select id from v where k='bob_open'), (select id from v where k='q2'), '{C}', null, true, 20, true);
select public.save_response((select id from v where k='bob_open'), (select id from v where k='q3'), null, '1.5', false, 40, true);
do $$ begin
  perform public.save_response((select id from v where k='bob_open'), (select id from v where k='q2'), '{A,B}', null, false, 5, false);
  raise exception 'should have failed';
exception when invalid_parameter_value then raise notice 'ok  single-correct rejects two options'; end $$;
do $$ begin
  perform public.save_response((select id from v where k='bob_open'), (select id from v where k='q1'), '{Z}', null, false, 5, false);
  raise exception 'should have failed';
exception when invalid_parameter_value then raise notice 'ok  unknown option rejected'; end $$;
do $$ begin
  perform public.save_response((select id from v where k='bob_open'), (select id from v where k='qlive'), null, '7', false, 5, false);
  raise exception 'should have failed';
exception when raise_exception then raise notice 'ok  question from another contest rejected'; end $$;

-- Carol cannot touch Bob's attempt.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  perform public.save_response((select id from v where k='bob_open'), (select id from v where k='q2'), '{A}', null, false, 5, false);
  raise exception 'should have failed';
exception when no_data_found then raise notice 'ok  other user cannot answer for bob'; end $$;
select pg_temp.check((select count(*) from public.attempts) = 0, 'other user cannot see bob''s attempts');
do $$ begin
  perform public.get_attempt_review((select id from v where k='bob_open'));
  raise exception 'should have failed';
exception when no_data_found then raise notice 'ok  other user cannot read bob''s review'; end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.submit_attempt((select id from v where k='bob_open'));
select pg_temp.check((select score from public.attempts where id = (select id from v where k='bob_open')) = 2 + 3 + 3,
                     'score: partial 2 + single 3 + numerical 3 = 8');
select pg_temp.check((select partial from public.attempts where id = (select id from v where k='bob_open')) = 1, 'one partial');
select pg_temp.check((select max_score from public.attempts where id = (select id from v where k='bob_open')) = 10, 'max score 10');
do $$ begin
  perform public.save_response((select id from v where k='bob_open'), (select id from v where k='q1'), '{A,B,D}', null, false, 5, false);
  raise exception 'should have failed';
exception when raise_exception then raise notice 'ok  cannot change answers after submit'; end $$;
select pg_temp.check(public.get_attempt_review((select id from v where k='bob_open')) -> 'questions' -> 0 ->> 'solution_text' = 'because',
                     'review shows solutions for an open paper');
select pg_temp.check((public.get_attempt_review((select id from v where k='bob_open')) -> 'questions' -> 0 -> 'correct_labels') = '["A","B","D"]',
                     'review shows answer key after submit');

-- Live contest: ranked, keys locked until the end, leaderboard order.
insert into v select 'bob_live', public.start_contest_attempt('20000000-0000-0000-0000-000000000002');
select public.save_response((select id from v where k='bob_live'), (select id from v where k='qlive'), null, '7', false, 100, true);
select public.submit_attempt((select id from v where k='bob_live'));
select pg_temp.check((select is_ranked from public.attempts where id = (select id from v where k='bob_live')), 'live attempt is ranked');
select pg_temp.check((public.get_attempt_review((select id from v where k='bob_live')) -> 'attempt' ->> 'solutions_locked')::boolean,
                     'solutions locked while contest is live');
select pg_temp.check(public.get_attempt_review((select id from v where k='bob_live'))::text not like '%secret solution%',
                     'live review does not leak solution text');
insert into v select 'bob_live2', public.start_contest_attempt('20000000-0000-0000-0000-000000000002');
select pg_temp.check(not (select is_ranked from public.attempts where id = (select id from v where k='bob_live2')), 'second attempt is not ranked');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into v select 'carol_live', public.start_contest_attempt('20000000-0000-0000-0000-000000000002');
select public.save_response((select id from v where k='carol_live'), (select id from v where k='qlive'), null, '3', false, 50, true);
select public.submit_attempt((select id from v where k='carol_live'));
select pg_temp.check((select username from public.contest_leaderboard('20000000-0000-0000-0000-000000000002') where rank = 1) = 'bob',
                     'leaderboard: bob first');
select pg_temp.check((select count(*) from public.contest_leaderboard('20000000-0000-0000-0000-000000000002')) = 2,
                     'leaderboard has only ranked attempts');
select pg_temp.check((public.get_attempt_review((select id from v where k='carol_live')) -> 'attempt' ->> 'rank')::int = 2, 'carol rank 2');

-- Deadline enforcement: expire carol's new practice attempt and try to answer.
select pg_temp.check((public.practice_filter_options() ->> 'total')::int = 3, 'practice pool = public questions only');
insert into v select 'pt', public.create_practice_test('My test', '{Physics,Chemistry}', null, null, null, 10, 30);
reset role;
select pg_temp.check((select cardinality(question_ids) from public.practice_tests where id = (select id from v where k='pt')) = 2,
                     'practice test filtered by subject (live contest questions excluded)');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into v select 'carol_pt', public.start_practice_attempt((select id from v where k='pt'));
reset role;
update public.attempts set deadline_at = now() - interval '1 minute', started_at = now() - interval '31 minutes'
 where id = (select id from v where k='carol_pt');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  perform public.save_response((select id from v where k='carol_pt'), (select id from v where k='q2'), '{C}', null, false, 5, false);
  raise exception 'should have failed';
exception when raise_exception then raise notice 'ok  answers after the deadline are rejected'; end $$;
select pg_temp.check((public.get_attempt_review((select id from v where k='carol_pt')) -> 'attempt' ->> 'score')::numeric = 0,
                     'overdue attempt is auto-finalized on review');
select pg_temp.check((select time_spent_seconds from public.attempts where id = (select id from v where k='carol_pt')) between 1799 and 1801,
                     'time spent capped at the deadline');

-- Dashboard
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((public.my_dashboard() ->> 'tests_taken')::int = 2, 'dashboard: tests taken');
select pg_temp.check((public.my_dashboard() ->> 'streak')::int = 1, 'dashboard: streak 1');
select pg_temp.check(jsonb_array_length(public.my_dashboard() -> 'subjects') = 3, 'dashboard: 3 subjects');
select pg_temp.check(public.consume_ai_quota(2) and public.consume_ai_quota(2) and not public.consume_ai_quota(2), 'AI quota');

-- Anonymous visitors
reset role;
set role anon;
set request.jwt.claim.sub = '';
select pg_temp.check((select count(*) from public.list_contests()) = 3, 'anon can list contests');
select pg_temp.check((select count(*) from public.exams) = 1, 'anon can read exams');
do $$ begin
  perform public.start_contest_attempt('20000000-0000-0000-0000-000000000001');
  raise exception 'should have failed';
exception when insufficient_privilege then raise notice 'ok  anon cannot start attempts'; end $$;
reset role;
select 'ALL ENGINE TESTS PASSED';
