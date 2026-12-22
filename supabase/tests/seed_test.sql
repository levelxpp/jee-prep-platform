\set ON_ERROR_STOP 1
set client_min_messages = warning;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000ff', 'topper@x.com');
create temp table k as
  select q.id, q.question_type, k.correct_labels, coalesce(k.answer_min, k.accepted_values[2]) as num
  from public.questions q join public.question_keys k on k.question_id = q.id;
grant select on k to authenticated;
create temp table a (id uuid); grant all on a to authenticated;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
insert into a select public.start_contest_attempt((select id from public.list_contests() where slug = 'jee-advanced-2023-paper-1'));
select count(*) from (select public.save_response((select id from a), id, correct_labels, num::text, false, 60, true) from k) s;
select public.submit_attempt((select id from a));
select score, max_score, correct, partial, incorrect, unattempted from public.attempts;
select jsonb_array_length(public.get_attempt_review((select id from a)) -> 'questions') as reviewed,
       (select count(*) from jsonb_array_elements(public.get_attempt_review((select id from a)) -> 'questions') e where e ->> 'image_url' is not null) as with_figures;
select (public.practice_filter_options() ->> 'total') as practice_pool;
