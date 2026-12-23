"""Turn batches/*.json (authored Assignment 1 MCQs) into SQL.
Each part: opts[0] is the correct answer; positions are shuffled deterministically."""
import json, glob, hashlib, re, sys
DIFF = lambda d: 'easy' if d <= 3 else 'medium' if d <= 6 else 'hard'
def dq(s):
    return "'" + s.replace("'", "''") + "'"
meta = json.load(open('meta.json'))
rows = []
for f in sorted(glob.glob('batches/*.json')):
    for Q in json.load(open(f)):
        n = Q['n']; m = meta[str(n)]
        for k, P in enumerate(Q['parts']):
            typ = P.get('type', 'single')
            if typ == 'integer':
                order, correct = [], None
            elif 'ans' in P:  # options given in the paper itself: keep their order
                order, correct = P['opts'], P['ans']
                assert len(order) == 4
            else:
                opts = P['opts']; assert len(opts) == 4 and len(set(opts)) == 4, (n, P['p'])
                pos = int(hashlib.md5(f'{n}-{P["p"]}'.encode()).hexdigest(), 16) % 4
                order = opts[1:]; order.insert(pos, opts[0]); correct = 'ABCD'[pos]
            total = len(Q['parts'])
            head = f"**Assignment 1 · Q.{n} · Part ({P['p']})** of {total}\n\n" if total > 1 else f"**Assignment 1 · Q.{n}**\n\n"
            text = head + Q['stem'].strip() + "\n\n" + (f"**({P['p']})** " if total > 1 else '') + P['q'].strip()
            rows.append(dict(n=n, p=P['p'], chapter=P.get('ch', Q['ch']), topic=Q.get('topic', ''), diff=DIFF(m['d']), text=text,
                             opts=order, correct=correct, typ=typ, val=P.get('val'), sol=P['sol'].strip(),
                             tags=['adaptive', 'assignment-1', f'a1-q{n}'] + (['trap'] if m.get('trap') else [])))
out = ["do $a1$\ndeclare qid uuid;\nbegin"]
for r in rows:
    src = f"JEEGPT Assignment 1 · Q.{r['n']} ({r['p']})"
    typ = 'multiple' if r['typ'] == 'single' and r['correct'] and len(r['correct']) > 1 else r['typ']
    neg = 0 if typ == 'integer' else 2 if typ == 'multiple' else 1
    s = f"""  insert into public.questions (subject, chapter, topic, difficulty, question_type, text, positive_marks, negative_marks, partial_marking, source, tags, visibility)
  values ('Chemistry', {dq(r['chapter'])}, {dq(r['topic'])}, '{r['diff']}', '{typ}', {dq(r['text'])}, 4, {neg}, {str(typ == 'multiple').lower()}, {dq(src)}, array{json.dumps(r['tags']).replace('"', "'")}::text[], 'public') returning id into qid;
"""
    if typ == 'integer':
        s += f"  insert into public.question_keys (question_id, correct_labels, answer_min, answer_max, accepted_values) values (qid, '{{}}', {r['val']}, {r['val']}, '{{}}');\n"
        head = f"Answer: **{r['val']}**"
    else:
        s += f"  insert into public.question_options (question_id, label, text) values {', '.join(f'(qid, {chr(39)}{L}{chr(39)}, {dq(t)})' for L, t in zip('ABCD', r['opts']))};\n"
        s += f"  insert into public.question_keys (question_id, correct_labels, accepted_values) values (qid, array[{', '.join(chr(39) + c + chr(39) for c in r['correct'])}], '{{}}');\n"
        head = f"Correct option{'s' if len(r['correct']) > 1 else ''}: **{', '.join(r['correct'])}**"
    s += f"  insert into public.question_solutions (question_id, solution_text) values (qid, {dq(head + chr(10) + chr(10) + r['sol'])});"
    out.append(s)
out.append("end $a1$;")
open('a1.sql', 'w').write('\n'.join(out))
print(len(rows), 'parts from', len({r['n'] for r in rows}), 'questions;', 'answer spread', {L: sum(r['correct'] == L for r in rows) for L in 'ABCD'}, 'types', {t: sum(r['typ'] == t for r in rows) for t in ('single', 'integer')})
