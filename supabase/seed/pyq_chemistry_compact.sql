do $$
declare b record; it text; n int; d text; star boolean; k text; lo numeric; hi numeric; typ text; qid uuid; tag text;
begin
  for b in select * from (values
('mole','Mole concept','1m:A 3h:138 4m:D 5h:420 6h:153 7h:227 8h:143 9h:19 10h:875 11m:C 12m:A 13m:B 14m:A 15m:B 16h:11 17m:D 18m:B 19m:C 20m:C 21m:D 22h:1655 23h:3 24m:D 25h:12 26m:C 27h:2 28h:5 29m:A 30m:A 31m:A 32m:A 33h:164 34h:139 35h:364 36h:3 37h:5 38h:64 39h:9 40m:B 41h:47 42m:D 43m:D 44h:12.57~13.0 45h:1143 46m:C 47h:464 48m:A 49m:B 50m:B 51m:A 52m:C 53m:C 54m:D 55m:C 56h:14 57h:8 58m:A 59m:D 60m:C 61m:A 62h:46 63h:3 64m:C 65m:B 66m:C 67h:1 68m:C 69h:25 70m:A 71h:27 72m:C 73h:372 74m:A 75h:25 76m:A 77m:B 78m:C 79h:184 80h:530 81h:16 82h:77 83h:243 84m:A 85m:B 86m:B 87m:D 88m:D 89h:57 90h:20 91m:A 92m:C 93h:11 94m:C 95h:14 96m:A 97m:A 98h:100 99m:B 100h:61 101h:6 102m:D 103h:63 104m:A 105h:54 106h:50 107h:10 108h:9 109h:24 110m:D 111h:8 112m:A 113h:100'),
('atom','Atomic structure','1h*:B 2m:D 3h*:A 4h*:54 5h*:B 6m:D 7m:492 8m:A 9m:B 10h*:B 11m:D 12m:B 13h*:2 14h*:661 15h*:2 16m:C 17m:1758 18m:6 19m:2 20h*:A 21m:B 22m:D 23m:A 24h*:B 25h*:C 26m:C 27m:B 28h*:C 29m:D 30h*:C 31m:D 32m:D 33m:A 34h*:2 35h*:7 36m:C 37h*:A 38m:A 39h*:6 40m:4 41h*:16 42m:3 43m:D 44h*:5 45m:B 46h*:D 47m:3 48h*:A 49m:B 50m:B 51h*:B 52m:D 53m:22 54h*:C 55m:D 56m:C 57h*:A 58m:34 59h*:1 60m:B 61h*:B 62m:D 63m:5 64m:C 65m:50 66m:B 67h*:3 68m:5 69m:A 70h*:D 71m:B 72h*:D 73m:4 74m:C 75m:D 76h*:B 77m:B 78m:2 79m:D 80m:58 81h*:58 82h*:B 83m:B 84h*:C 85m:495 86m:1 87h*:D 88m:B 89m:A 90m:B 91m:C 92m:D 93m:D 94m:D 95m:1 97m:10 98h*:A 99m:D 100m:B'),
('solutions','Solutions','1m:D 2h*:B 3h*:815 4m:A 5m:B 6h*:B 7m:125 8m:D 9m:B 11h*:D 12h*:A 13m:B 14h*:A 15m:D 16h*:C 17m:A 18m:125 19m:B 20h*:75 21m:D 22h*:C 23m:D 24m:180 25m:13 26h*:57 27m:1 28h*:A 29m:5 30m:98 31h*:A 32h*:116 33m:3 34m:5 35h*:4 36m:25 37m:75 38m:177 39m:15 40h*:C 41m:A 42h*:B 43h*:A 45m:23 46h*:48 47m:A 48m:D 49h*:13 50m:19 51m:36 52m:76 53h*:B 54h*:D 55m:D 56m:4 57m:2.1582~2.2018 58h*:31 59m:80 60m:A 61h*:D 62h*:A 63m:C 64h*:B 65m:25 66m:45 67m:8 68h*:C 69h*:D 70h*:5 71m:707 72m:3 73h*:D 74m:167 75m:A 76h*:D 77m:314 78m:200 79h*:B 80m:543 81h*:C 82m:C 83m:A 84h*:D 85m:1389 86h*:62 87m:62250 88m:D 89h*:1111 90m:13 91h*:B 92m:B 93h*:A 94h*:85 95m:B 96h*:2 97m:4.9203~5.0197 98h*:C 100m:B 101m:4 102m:82 103m:80')
  ) v(book, chapter, items) loop
    foreach it in array string_to_array(b.items, ' ') loop
      n := substring(it from '^(\d+)')::int;
      d := case substring(it from '^\d+([mh])') when 'h' then 'hard' else 'medium' end;
      star := it ~ '^\d+[mh]\*';
      k := split_part(it, ':', 2);
      tag := 'pyq-' || b.book || '-' || n;
      continue when exists (select 1 from public.questions where tag = any (tags));
      if k ~ '^[A-D]$' then typ := 'single'; lo := null; hi := null;
      elsif k ~ '~' then typ := 'numerical'; lo := split_part(k, '~', 1)::numeric; hi := split_part(k, '~', 2)::numeric;
      else typ := 'integer'; lo := k::numeric; hi := k::numeric; end if;
      insert into public.questions (subject, chapter, difficulty, question_type, text, image_url, positive_marks, negative_marks, source, visibility, tags)
      values ('Chemistry', b.chapter, d::public.difficulty, typ::public.question_type,
              '**JEE Main PYQ** · ' || b.chapter || case when star then ' · ★ toughest' else '' end,
              '/pyq/' || b.book || '/' || n || '.png', 4, case when typ = 'single' then 1 else 0 end,
              'JEE Main PYQ', 'public', array['adaptive', 'pyq', tag]) returning id into qid;
      if typ = 'single' then
        insert into public.question_options (question_id, label, text)
        values (qid, 'A', 'Option A'), (qid, 'B', 'Option B'), (qid, 'C', 'Option C'), (qid, 'D', 'Option D');
        insert into public.question_keys (question_id, correct_labels) values (qid, array[k]);
        insert into public.question_solutions (question_id, solution_text) values (qid, 'Correct option: **' || k || '**');
      else
        insert into public.question_keys (question_id, answer_min, answer_max) values (qid, lo, hi);
        insert into public.question_solutions (question_id, solution_text)
        values (qid, 'Answer: **' || case when lo = hi then lo::text else lo::text || ' to ' || hi::text end || '**');
      end if;
    end loop;
  end loop;
end $$;
