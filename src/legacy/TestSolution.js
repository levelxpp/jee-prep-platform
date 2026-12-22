'use client';

// Solutions screen: blue and white theme.
// Shows every question with the student's answer, the correct answer, marks and the solution.
// All results come from the server (loadAttempt); nothing is scored in the browser.
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, BarChart3, CheckCircle2, ChevronLeft, ChevronRight, Clock, Flag, LayoutGrid, Lock,
  MinusCircle, PieChart, Users, X, XCircle
} from 'lucide-react';
import { MathText } from '@/components/MathText';
import { loadAttempt } from '@/legacy/attemptData';

const C = {
  blue: '#1D4ED8',
  blueDark: '#1E3A8A',
  blueSoft: '#EFF6FF',
  blueLine: '#BFDBFE',
  ink: '#0F172A',
  muted: '#64748B',
  line: '#E2E8F0',
  green: '#16A34A',
  greenSoft: '#F0FDF4',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  violet: '#7C3AED',
  violetSoft: '#F5F3FF',
  slate: '#94A3B8',
};

const STATUS = {
  correct: { label: 'Correct', color: C.green, soft: C.greenSoft, icon: CheckCircle2 },
  partial: { label: 'Partially correct', color: C.violet, soft: C.violetSoft, icon: PieChart },
  incorrect: { label: 'Incorrect', color: C.red, soft: C.redSoft, icon: XCircle },
  unattempted: { label: 'Not attempted', color: C.slate, soft: '#F8FAFC', icon: MinusCircle },
};

function statusOf(q) {
  const r = q.userResponse;
  if (!r || !r.is_answered) return 'unattempted';
  if (r.is_correct) return 'correct';
  if (r.is_partial) return 'partial';
  return 'incorrect';
}

const TYPE_LABEL = {
  mcq: 'Single correct',
  multiple_correct: 'One or more correct',
  numerical: 'Numerical answer',
};

function fmtSecs(s) {
  const n = Math.round(Number(s) || 0);
  if (n < 60) return `${n}s`;
  return `${Math.floor(n / 60)}m ${n % 60}s`;
}

function fmtMarks(m) {
  const n = Number(m) || 0;
  return n > 0 ? `+${n}` : `${n}`;
}

export default function TestSolution({ attemptId, onNavigateToAnalysis, embedded = false }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [sections, setSections] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [sectionFilter, setSectionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    if (!attemptId) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const { attempt: a, sections: secs, questions: qs, options, solutions, responses } = await loadAttempt(attemptId);
        if (cancelled) return;
        const byQ = Object.fromEntries(responses.map(r => [r.question_id, r]));
        setAttempt(a);
        setSections(secs);
        setQuestions(qs.map((q, i) => {
          const r = byQ[q.id];
          return {
            ...q,
            number: i + 1,
            options: options.filter(o => o.question_id === q.id),
            solution: solutions.find(s => s.question_id === q.id) || null,
            userResponse: r || null,
            selectedLabels: r?.selected_option_label || '',
            numericalAnswer: r?.numerical_answer || '',
            isMarked: Boolean(r?.is_marked_for_review),
            timeSpent: r?.time_spent_seconds || 0,
            marksObtained: r?.marks_obtained || 0,
          };
        }));
      } catch (e) {
        console.error(e);
        if (!cancelled) setError(e.message || 'Failed to load solutions');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [attemptId]);

  const counts = useMemo(() => {
    const c = { correct: 0, partial: 0, incorrect: 0, unattempted: 0, marked: 0 };
    questions.forEach(q => {
      c[statusOf(q)]++;
      if (q.isMarked) c.marked++;
    });
    return c;
  }, [questions]);

  const visible = useMemo(() => questions.filter(q =>
    (sectionFilter === 'all' || q.contest_section_id === sectionFilter) &&
    (statusFilter === 'all' || (statusFilter === 'marked' ? q.isMarked : statusOf(q) === statusFilter))
  ), [questions, sectionFilter, statusFilter]);

  // Keep the open question inside the current filter.
  useEffect(() => {
    if (visible.length && !visible.some(q => q.number - 1 === current)) {
      setCurrent(visible[0].number - 1);
    }
  }, [visible, current]);

  const q = questions[current];
  const posInVisible = visible.findIndex(v => v.number - 1 === current);

  const go = (delta) => {
    const next = visible[posInVisible + delta];
    if (next) setCurrent(next.number - 1);
  };

  const backToAnalysis = () => {
    if (onNavigateToAnalysis) onNavigateToAnalysis();
    else router.push(`/results/${attemptId}`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] bg-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-100 mx-auto mb-4" style={{ borderTopColor: C.blue }} />
          <p className="text-slate-500 font-medium">Loading solutions...</p>
        </div>
      </div>
    );
  }

  if (error || !q) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] bg-white p-6">
        <div className="text-center max-w-md">
          <p className="text-lg font-bold" style={{ color: C.ink }}>Could not load solutions</p>
          <p className="text-sm mt-2" style={{ color: C.muted }}>{error || 'This test has no questions.'}</p>
          <button onClick={backToAnalysis} className="mt-6 px-5 py-2.5 rounded-lg text-white font-semibold text-sm" style={{ backgroundColor: C.blue }}>
            Back to analysis
          </button>
        </div>
      </div>
    );
  }

  const locked = Boolean(attempt?.solutions_locked);
  const st = STATUS[statusOf(q)];
  const StIcon = st.icon;
  const sectionName = sections.find(s => s.id === q.contest_section_id)?.section_name;
  const othersAttempted = Number(q.others_attempted || 0);
  const othersCorrectPct = othersAttempted ? Math.round((Number(q.others_correct || 0) / othersAttempted) * 100) : null;

  const palette = (
    <div className="space-y-5">
      <div className="rounded-xl border p-4 bg-white" style={{ borderColor: C.line }}>
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: C.muted }}>Your score</p>
        <p className="mt-1 text-3xl font-extrabold" style={{ color: C.blueDark }}>
          {Number(attempt?.score ?? 0)}<span className="text-base font-semibold" style={{ color: C.muted }}> / {Number(attempt?.max_score ?? 0)}</span>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          {['correct', 'partial', 'incorrect', 'unattempted'].map(k => (
            <button
              key={k}
              onClick={() => setStatusFilter(statusFilter === k ? 'all' : k)}
              className="flex items-center justify-between rounded-lg px-2.5 py-2 border text-left transition"
              style={{
                borderColor: statusFilter === k ? STATUS[k].color : C.line,
                backgroundColor: statusFilter === k ? STATUS[k].soft : '#fff',
              }}
            >
              <span className="flex items-center gap-1.5" style={{ color: C.ink }}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUS[k].color }} />
                {STATUS[k].label}
              </span>
              <span className="font-bold" style={{ color: STATUS[k].color }}>{counts[k]}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider" style={{ color: C.muted }}>
          Questions {visible.length !== questions.length && `(${visible.length} shown)`}
        </p>
        <div className="grid grid-cols-6 gap-2">
          {visible.map(v => {
            const s = STATUS[statusOf(v)];
            const active = v.number - 1 === current;
            return (
              <button
                key={v.id}
                onClick={() => { setCurrent(v.number - 1); setPaletteOpen(false); }}
                className="relative h-9 rounded-lg text-xs font-bold transition hover:scale-105"
                style={{
                  backgroundColor: statusOf(v) === 'unattempted' ? '#fff' : s.color,
                  color: statusOf(v) === 'unattempted' ? C.muted : '#fff',
                  border: `1.5px solid ${statusOf(v) === 'unattempted' ? C.line : s.color}`,
                  boxShadow: active ? `0 0 0 2px #fff, 0 0 0 4px ${C.blue}` : 'none',
                }}
                aria-label={`Question ${v.number}`}
              >
                {v.number}
                {v.isMarked && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-white" style={{ backgroundColor: C.violet }} />}
              </button>
            );
          })}
        </div>
        {visible.length === 0 && <p className="text-sm" style={{ color: C.muted }}>No questions match this filter.</p>}
        <p className="mt-3 flex items-center gap-1.5 text-[11px]" style={{ color: C.muted }}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: C.violet }} /> Dot = marked for review
        </p>
      </div>
    </div>
  );

  return (
    <div className={`flex flex-col bg-white ${embedded ? 'h-full' : 'h-screen'}`} style={{ color: C.ink }}>
      {/* Header */}
      {!embedded && (
        <header className="flex flex-wrap items-center gap-3 px-4 sm:px-6 py-3 text-white shrink-0" style={{ background: `linear-gradient(90deg, ${C.blueDark}, ${C.blue})` }}>
          <button onClick={backToAnalysis} className="flex items-center gap-2 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-2 text-sm font-semibold transition">
            <ArrowLeft size={16} /> Analysis
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-100">Solutions</p>
            <h1 className="truncate text-base sm:text-lg font-bold">{attempt?.title}</h1>
          </div>
          <span className="hidden sm:flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold">
            <BarChart3 size={16} /> {Number(attempt?.score ?? 0)} / {Number(attempt?.max_score ?? 0)}
          </span>
          <button onClick={() => setPaletteOpen(true)} className="lg:hidden flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold">
            <LayoutGrid size={16} /> Questions
          </button>
        </header>
      )}

      {/* Filters */}
      <div className="flex items-center gap-2 overflow-x-auto border-b px-4 sm:px-6 py-2.5 shrink-0" style={{ borderColor: C.line, backgroundColor: C.blueSoft }}>
        {[{ id: 'all', section_name: 'All questions' }, ...sections].map(s => {
          const active = sectionFilter === s.id;
          return (
            <button
              key={s.id}
              onClick={() => setSectionFilter(s.id)}
              className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold border transition"
              style={{
                backgroundColor: active ? C.blue : '#fff',
                color: active ? '#fff' : C.blue,
                borderColor: active ? C.blue : C.blueLine,
              }}
            >
              {s.section_name}
            </button>
          );
        })}
        <button
          onClick={() => setStatusFilter(statusFilter === 'marked' ? 'all' : 'marked')}
          className="ml-auto whitespace-nowrap flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition"
          style={{
            backgroundColor: statusFilter === 'marked' ? C.violet : '#fff',
            color: statusFilter === 'marked' ? '#fff' : C.violet,
            borderColor: statusFilter === 'marked' ? C.violet : '#DDD6FE',
          }}
        >
          <Flag size={12} /> Marked ({counts.marked})
        </button>
        {embedded && (
          <button onClick={() => setPaletteOpen(true)} className="lg:hidden whitespace-nowrap flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border" style={{ color: C.blue, borderColor: C.blueLine, backgroundColor: '#fff' }}>
            <LayoutGrid size={12} /> Questions
          </button>
        )}
      </div>

      {locked && (
        <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 text-sm border-b shrink-0" style={{ backgroundColor: '#FEFCE8', borderColor: '#FDE68A', color: '#854D0E' }}>
          <Lock size={15} /> The contest is still live. Correct answers and solutions unlock when it ends.
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Question */}
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6">
            {/* Question header */}
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold" style={{ color: C.blueDark }}>Question {q.number}</h2>
              <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ backgroundColor: C.blueSoft, color: C.blue }}>
                {TYPE_LABEL[q.question_type] || 'Question'}
              </span>
              <span className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold" style={{ backgroundColor: st.soft, color: st.color }}>
                <StIcon size={14} /> {st.label} · {fmtMarks(q.marksObtained)} marks
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs" style={{ color: C.muted }}>
              {sectionName && <span>{sectionName}</span>}
              {q.chapter && <span>· {q.chapter}</span>}
              {q.topic && <span>· {q.topic}</span>}
              {q.difficulty && <span className="capitalize">· {q.difficulty}</span>}
              <span>· +{q.positive_marks}{q.negative_marks ? ` / ${q.negative_marks}` : ''}</span>
            </div>

            {/* Question body */}
            <div className="mt-5 rounded-2xl border bg-white p-5 legacy-light" style={{ borderColor: C.line }}>
              <div className="text-[15px] leading-relaxed">
                <MathText text={q.question_text || ''} />
              </div>
              {q.question_image_url && (
                <img src={q.question_image_url} alt={`Figure for question ${q.number}`} className="mt-4 rounded-lg border max-h-[420px] max-w-full h-auto" style={{ borderColor: C.line }} />
              )}
            </div>

            {/* Answers */}
            {q.question_type !== 'numerical' ? (
              <div className="mt-5 space-y-3">
                {q.options.map(o => {
                  const picked = q.selectedLabels.includes(o.option_label);
                  const right = !locked && o.is_correct;
                  let border = C.line, bg = '#fff', tag = null;
                  if (right && picked) { border = C.green; bg = C.greenSoft; tag = { text: 'Your answer · Correct', color: C.green }; }
                  else if (right) { border = C.green; bg = C.greenSoft; tag = { text: 'Correct answer', color: C.green }; }
                  else if (picked && !locked) { border = C.red; bg = C.redSoft; tag = { text: 'Your answer', color: C.red }; }
                  else if (picked) { border = C.blue; bg = C.blueSoft; tag = { text: 'Your answer', color: C.blue }; }
                  return (
                    <div key={o.id} className="flex items-start gap-3 rounded-xl border-2 p-4 legacy-light" style={{ borderColor: border, backgroundColor: bg }}>
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold"
                        style={{ backgroundColor: right ? C.green : picked ? (locked ? C.blue : C.red) : C.blueSoft, color: right || picked ? '#fff' : C.blue }}
                      >
                        {o.option_label}
                      </span>
                      <div className="min-w-0 flex-1 text-[15px]">
                        {o.option_text && <MathText text={o.option_text} />}
                        {o.option_image_url && <img src={o.option_image_url} alt={`Option ${o.option_label}`} className="mt-1 max-h-48 max-w-full h-auto" />}
                      </div>
                      {tag && (
                        <span className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ color: tag.color, backgroundColor: '#fff', border: `1px solid ${tag.color}` }}>
                          {tag.text}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border-2 p-4" style={{ borderColor: q.userResponse?.is_correct ? C.green : q.numericalAnswer ? C.red : C.line, backgroundColor: q.userResponse?.is_correct ? C.greenSoft : q.numericalAnswer ? C.redSoft : '#fff' }}>
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: C.muted }}>Your answer</p>
                  <p className="mt-1 font-mono text-2xl font-bold">{q.numericalAnswer || '—'}</p>
                </div>
                <div className="rounded-xl border-2 p-4" style={{ borderColor: C.green, backgroundColor: C.greenSoft }}>
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: C.muted }}>Correct answer</p>
                  <p className="mt-1 font-mono text-2xl font-bold" style={{ color: C.green }}>{locked ? 'Locked' : (q.numerical_answer ?? '—')}</p>
                </div>
              </div>
            )}

            {/* Time and how others did */}
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: C.line }}>
                <Clock size={18} style={{ color: C.blue }} />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: C.muted }}>Your time</p>
                  <p className="font-bold">{fmtSecs(q.timeSpent)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: C.line }}>
                <Clock size={18} style={{ color: C.muted }} />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: C.muted }}>Average time</p>
                  <p className="font-bold">{q.others_avg_time ? fmtSecs(q.others_avg_time) : '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: C.line }}>
                <Users size={18} style={{ color: C.muted }} />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: C.muted }}>Students correct</p>
                  <p className="font-bold">{othersCorrectPct === null ? '—' : `${othersCorrectPct}% of ${othersAttempted}`}</p>
                </div>
              </div>
            </div>

            {/* Solution */}
            <section className="mt-5 rounded-2xl border p-5 legacy-light" style={{ borderColor: C.blueLine, backgroundColor: C.blueSoft }}>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wider" style={{ color: C.blueDark }}>Solution</h3>
              {locked ? (
                <p className="text-sm" style={{ color: C.muted }}>Unlocks when the contest ends.</p>
              ) : q.solution?.solution_text || q.solution?.solution_image_url || q.solution?.solution_video_url ? (
                <>
                  {q.solution.solution_text && <div className="text-[15px] leading-relaxed"><MathText text={q.solution.solution_text} /></div>}
                  {q.solution.solution_image_url && <img src={q.solution.solution_image_url} alt="Solution" className="mt-3 rounded-lg max-w-full h-auto" />}
                  {q.solution.solution_video_url && (
                    <video controls className="mt-3 w-full rounded-lg" src={q.solution.solution_video_url} />
                  )}
                </>
              ) : (
                <p className="text-sm" style={{ color: C.muted }}>No written solution for this question yet.</p>
              )}
            </section>

            {/* Prev / next */}
            <div className="mt-6 flex items-center justify-between gap-3 pb-6">
              <button
                onClick={() => go(-1)}
                disabled={posInVisible <= 0}
                className="flex items-center gap-1.5 rounded-lg border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-40"
                style={{ borderColor: C.blueLine, color: C.blue, backgroundColor: '#fff' }}
              >
                <ChevronLeft size={16} /> Previous
              </button>
              <span className="text-xs" style={{ color: C.muted }}>{posInVisible + 1} of {visible.length}</span>
              <button
                onClick={() => go(1)}
                disabled={posInVisible >= visible.length - 1}
                className="flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-40"
                style={{ backgroundColor: C.blue }}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </main>

        {/* Question palette (desktop) */}
        <aside className="hidden lg:block w-80 shrink-0 overflow-y-auto border-l p-5" style={{ borderColor: C.line, backgroundColor: '#F8FAFC' }}>
          {palette}
        </aside>
      </div>

      {/* Question palette (mobile) */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 lg:hidden" onClick={() => setPaletteOpen(false)}>
          <div className="absolute right-0 top-0 h-full w-80 max-w-[90vw] overflow-y-auto bg-[#F8FAFC] p-5" onClick={e => e.stopPropagation()}>
            <button onClick={() => setPaletteOpen(false)} className="mb-3 ml-auto block" style={{ color: C.muted }} aria-label="Close"><X /></button>
            {palette}
          </div>
        </div>
      )}
    </div>
  );
}
