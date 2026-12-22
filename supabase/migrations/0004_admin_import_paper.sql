-- Imports a complete paper (exam, contest, sections, questions, keys, solutions) from JSON in one
-- transaction. Used by the admin panel to load past papers. Refuses to overwrite an existing contest.
create or replace function public.admin_import_paper(p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_exam uuid;
  v_contest uuid;
  v_section uuid;
  s jsonb;
  qn jsonb;
  section_ids jsonb := '{}';
  n int := 0;
begin
  if not (select public.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  if exists (select 1 from public.contests where slug = p #>> '{contest,slug}') then
    raise exception 'a contest with slug "%" already exists', p #>> '{contest,slug}' using errcode = '23505';
  end if;

  insert into public.exams (slug, name, description, icon)
  values (p #>> '{exam,slug}', p #>> '{exam,name}', coalesce(p #>> '{exam,description}', ''), coalesce(p #>> '{exam,icon}', '📘'))
  on conflict (slug) do update set name = excluded.name
  returning id into v_exam;

  insert into public.contests (exam_id, slug, title, contest_number, description, instructions, duration_minutes,
                               start_time, end_time, is_published)
  values (v_exam, p #>> '{contest,slug}', p #>> '{contest,title}', nullif(p #>> '{contest,contest_number}', '')::int,
          coalesce(p #>> '{contest,description}', ''), coalesce(p #>> '{contest,instructions}', ''),
          (p #>> '{contest,duration_minutes}')::int, nullif(p #>> '{contest,start_time}', '')::timestamptz,
          nullif(p #>> '{contest,end_time}', '')::timestamptz, coalesce((p #>> '{contest,is_published}')::boolean, false))
  returning id into v_contest;

  for s in select * from jsonb_array_elements(coalesce(p -> 'sections', '[]')) loop
    insert into public.contest_sections (contest_id, name, subject, section_order, instructions)
    values (v_contest, s ->> 'name', s ->> 'subject', coalesce((s ->> 'section_order')::int, 0), coalesce(s ->> 'instructions', ''))
    returning id into v_section;
    section_ids := section_ids || jsonb_build_object(s ->> 'key', v_section);
  end loop;

  for qn in select * from jsonb_array_elements(coalesce(p -> 'questions', '[]')) loop
    perform public.admin_save_question(
      (qn - 'section_key') || jsonb_build_object('contest_id', v_contest, 'section_id', coalesce(section_ids ->> (qn ->> 'section_key'), '')));
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'the paper has no questions'; end if;
  return v_contest;
end;
$$;

revoke execute on function public.admin_import_paper(jsonb) from public, anon;
grant execute on function public.admin_import_paper(jsonb) to authenticated;
