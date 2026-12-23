-- Remove the questions written by JEEGPT itself (source 'JEEGPT original').
-- Their answers, keys, options, solutions and ratings go with them (ON DELETE CASCADE).
-- Drills that contained them keep their other questions.
update practice_tests p
   set question_ids = array(select x from unnest(p.question_ids) as x
                            where x not in (select id from questions where source = 'JEEGPT original'))
 where exists (select 1 from questions q where q.source = 'JEEGPT original' and q.id = any(p.question_ids));

delete from questions where source = 'JEEGPT original';
