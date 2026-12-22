'use client';

// Solutions screen laid out exactly like the NTA-style exam window, with the student's answer,
// the correct answer and the written solution shown below the options.
// All results come from the server (loadAttempt); nothing is scored in the browser.
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronUp, Info } from 'lucide-react';
import { MathText } from '@/components/MathText';
import { loadAttempt } from '@/legacy/attemptData';

const BLUE = '#5B86C5';
const BLUE_DARK = '#2F5FA7';
const SHIELD = 'polygon(0% 0%, 100% 0%, 100% 75%, 50% 100%, 0% 75%)';

// Palette colours, matching the exam window's badges.
const STATUS = {
  correct: { label: 'Correct', bg: '#3CB44B', fg: '#FFFFFF', shield: true },
  incorrect: { label: 'Incorrect', bg: '#E4572E', fg: '#FFFFFF', shield: true },
  partial: { label: 'Partially Correct', bg: '#F2B705', fg: '#FFFFFF', shield: true },
  unattempted: { label: 'Not Attempted', bg: '#F2F2F2', fg: '#4A4A4A', shield: false },
};

function statusOf(q) {
  const r = q.userResponse;
  if (!r || !r.is_answered) return 'unattempted';
  if (r.is_correct) return 'correct';
  if (r.is_partial) return 'partial';
  return 'incorrect';
}

function fmtSecs(s) {
  const n = Math.round(Number(s) || 0);
  if (n < 60) return `${n}s`;
  return `${Math.floor(n / 60)}m ${n % 60}s`;
}

function Badge({ status, children, size = 26, marked = false }) {
  const s = STATUS[status];
  return (
    <span
      className="relative inline-flex items-center justify-center font-bold shrink-0"
      style={{
        width: size, height: size, fontSize: size > 30 ? 16 : 12, backgroundColor: s.bg, color: s.fg,
        clipPath: s.shield ? SHIELD : 'none', borderRadius: s.shield ? '4px 4px 0 0' : '6px',
        border: s.shield ? 'none' : '1px solid #BDBDBD'
      }}
    >
      {children}
      {marked && (
        <span className="absolute rounded-full" style={{ width: 9, height: 9, top: 2, right: 2, backgroundColor: '#5A2CA0', border: '1.5px solid #fff' }} />
      )}
    </span>
  );
}

export default function TestSolution({ attemptId, onNavigateToAnalysis }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [sections, setSections] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);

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
            marksObtained: r?.marks_obtained || 0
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
    const c = { correct: 0, incorrect: 0, partial: 0, unattempted: 0 };
    questions.forEach(q => { c[statusOf(q)]++; });
    return c;
  }, [questions]);

  const backToAnalysis = () => {
    if (onNavigateToAnalysis) onNavigateToAnalysis();
    else router.push(`/results/${attemptId}`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderColor: BLUE }} />
          <div className="text-xl text-gray-600">Loading solutions...</div>
        </div>
      </div>
    );
  }

  const q = questions[current];
  if (error || !q) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white p-6">
        <div className="text-center max-w-md">
          <p className="text-lg font-bold text-gray-800">Could not load solutions</p>
          <p className="text-sm mt-2 text-gray-500">{error || 'This test has no questions.'}</p>
          <button onClick={backToAnalysis} className="mt-6 px-5 py-2 rounded text-white text-sm font-medium" style={{ backgroundColor: BLUE_DARK }}>
            Back to Analysis
          </button>
        </div>
      </div>
    );
  }

  const locked = Boolean(attempt?.solutions_locked);
  const activeSectionId = q.contest_section_id;
  const sectionQuestions = questions.filter(x => x.contest_section_id === activeSectionId);
  const posInSection = sectionQuestions.findIndex(x => x.id === q.id);
  const st = statusOf(q);
  const isNumerical = q.question_type === 'numerical';
  const multiple = q.question_type === 'multiple_correct';
  const marks = Number(q.marksObtained) || 0;
  const othersAttempted = Number(q.others_attempted || 0);
  const othersCorrectPct = othersAttempted ? Math.round((Number(q.others_correct || 0) / othersAttempted) * 100) : null;

  const goTo = (i) => { if (i >= 0 && i < questions.length) setCurrent(i); };
  const goToSection = (sectionId) => {
    const i = questions.findIndex(x => x.contest_section_id === sectionId);
    if (i !== -1) setCurrent(i);
  };

  const resultText = st === 'correct' ? 'Correct' : st === 'partial' ? 'Partially Correct' : st === 'incorrect' ? 'Incorrect' : 'Not Attempted';
  const resultColor = st === 'correct' ? '#2E7D32' : st === 'partial' ? '#B7791F' : st === 'incorrect' ? '#C62828' : '#616161';

  return (
    <div className="flex h-screen bg-white font-sans overflow-hidden">
      <div className="flex flex-col flex-1 min-w-0">
        {/* Top strip */}
        <div className="bg-white border-b border-gray-300 flex items-center px-3 py-0.5 flex-shrink-0">
          <button
            onClick={backToAnalysis}
            className="text-white px-3 py-1 text-xs font-medium hover:opacity-90"
            style={{ backgroundColor: BLUE_DARK, borderRadius: '4px 4px 0 0' }}
          >
            ← Back to Analysis
          </button>
          <div className="text-white px-3 py-1 text-xs font-medium ml-2" style={{ backgroundColor: BLUE, borderRadius: '4px 4px 0 0' }}>
            Question Paper (Section Wise) · Solutions
          </div>
        </div>

        {/* Section tabs + score */}
        <div className="bg-white border-b border-gray-300 flex items-center justify-between px-3 py-1 flex-shrink-0">
          <div className="flex items-center overflow-x-auto">
            <span className="text-xs font-medium text-gray-700 mr-2">Section</span>
            {sections.map((section) => {
              const active = section.id === activeSectionId;
              return (
                <button
                  key={section.id}
                  onClick={() => goToSection(section.id)}
                  className="flex items-center gap-1 px-3 py-1 font-semibold whitespace-nowrap"
                  style={{
                    fontSize: '10px',
                    backgroundColor: active ? BLUE : '#EAF1FB',
                    color: active ? '#FFFFFF' : '#2F6FB2',
                    border: active ? 'none' : `1px solid ${BLUE}`,
                    borderRadius: 0
                  }}
                >
                  {section.section_name.toUpperCase()}
                  <Info size={12} className="opacity-70" />
                </button>
              );
            })}
          </div>
          <div className="text-xs font-bold flex-shrink-0 ml-4" style={{ color: '#333333' }}>
            Score: {Number(attempt?.score ?? 0)} / {Number(attempt?.max_score ?? 0)}
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-1 text-white flex-shrink-0 text-xs" style={{ backgroundColor: BLUE }}>
          <span>Marks for this question: +{q.positive_marks}{q.negative_marks ? ` / ${q.negative_marks}` : ''}</span>
          <span>View in: English</span>
        </div>

        {locked && (
          <div className="px-5 py-2 text-xs flex-shrink-0" style={{ backgroundColor: '#FFF8E1', color: '#6D4C00' }}>
            The contest is still live. Correct answers and solutions will be shown when it ends.
          </div>
        )}

        {/* Question */}
        <div className="flex-1 overflow-auto p-6 bg-white">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
            <span className="text-sm font-bold" style={{ color: '#333333' }}>
              Question {posInSection + 1}:
              <span className="ml-2 font-normal text-gray-500">(Question {q.number} of {questions.length})</span>
            </span>
            <span className="text-xs font-bold px-2 py-1 rounded" style={{ color: resultColor, backgroundColor: '#F5F5F5' }}>
              {resultText} · Marks: {marks > 0 ? `+${marks}` : marks}
            </span>
          </div>

          <div className="text-base mb-6 leading-relaxed legacy-light" style={{ fontSize: '14px', color: '#000000', lineHeight: '1.6' }}>
            <MathText text={q.question_text || ''} />
          </div>

          {q.question_image_url && (
            <div className="my-4">
              <img src={q.question_image_url} alt="Question" className="rounded shadow-sm" style={{ maxWidth: '100%', maxHeight: '420px', height: 'auto' }} />
            </div>
          )}

          {!isNumerical ? (
            <div className="space-y-3">
              {multiple && <p className="text-xs text-gray-500">One or more options may be correct.</p>}
              {q.options.map((option) => {
                const picked = q.selectedLabels.includes(option.option_label);
                const right = !locked && option.is_correct;
                let border = '#D1D5DB';
                let bg = '#FFFFFF';
                let tag = null;
                if (right && picked) { border = '#3CB44B'; bg = '#EEF9F0'; tag = { text: '✓ Your answer · Correct', color: '#2E7D32' }; }
                else if (right) { border = '#3CB44B'; bg = '#EEF9F0'; tag = { text: '✓ Correct answer', color: '#2E7D32' }; }
                else if (picked && !locked) { border = '#E4572E'; bg = '#FDEEEA'; tag = { text: '✗ Your answer', color: '#C62828' }; }
                else if (picked) { border = BLUE; bg = '#EAF1FB'; tag = { text: 'Your answer', color: BLUE_DARK }; }
                return (
                  <label
                    key={option.id}
                    className="flex items-start p-4 border-2 rounded-lg cursor-default"
                    style={{ borderColor: border, backgroundColor: bg }}
                  >
                    <input
                      type={multiple ? 'checkbox' : 'radio'}
                      checked={picked}
                      readOnly
                      disabled
                      className="mt-1 mr-3 w-4 h-4"
                    />
                    <div className="flex-1 legacy-light">
                      <span className="font-bold mr-2" style={{ fontSize: '16px' }}>{option.option_label}.</span>
                      {option.option_text && (
                        <span style={{ fontSize: '16px', color: '#000000', display: 'inline-block', verticalAlign: 'top' }}>
                          <MathText text={option.option_text} />
                        </span>
                      )}
                      {option.option_image_url && (
                        <img src={option.option_image_url} alt={`Option ${option.option_label}`} className="mt-2 rounded shadow-sm" style={{ maxWidth: '300px', maxHeight: '200px', height: 'auto' }} />
                      )}
                    </div>
                    {tag && (
                      <span className="ml-3 shrink-0 text-xs font-bold" style={{ color: tag.color }}>{tag.text}</span>
                    )}
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3 max-w-md">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Your answer:</label>
                <div
                  className="px-4 py-2 border-2 rounded font-mono"
                  style={{
                    width: '250px', fontSize: '14px',
                    borderColor: st === 'correct' ? '#3CB44B' : q.numericalAnswer ? '#E4572E' : '#D0D0D0',
                    backgroundColor: st === 'correct' ? '#EEF9F0' : q.numericalAnswer ? '#FDEEEA' : '#FFFFFF'
                  }}
                >
                  {q.numericalAnswer || 'Not answered'}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Correct answer:</label>
                <div className="px-4 py-2 border-2 rounded font-mono" style={{ width: '250px', fontSize: '14px', borderColor: '#3CB44B', backgroundColor: '#EEF9F0', color: '#2E7D32' }}>
                  {locked ? 'Shown when the contest ends' : (q.numerical_answer ?? '—')}
                </div>
              </div>
            </div>
          )}

          {/* Solution, right after the options */}
          <div className="mt-6 rounded-lg border" style={{ borderColor: '#C9D8EE' }}>
            <div className="px-4 py-2 text-sm font-bold text-white" style={{ backgroundColor: BLUE, borderRadius: '6px 6px 0 0' }}>
              Solution
            </div>
            <div className="p-4 legacy-light" style={{ backgroundColor: '#F5F9FF', fontSize: '14px', color: '#000000', lineHeight: '1.6' }}>
              {locked ? (
                <p className="text-gray-600">The solution will be shown when the contest ends.</p>
              ) : q.solution?.solution_text || q.solution?.solution_image_url || q.solution?.solution_video_url ? (
                <>
                  {q.solution.solution_text && <MathText text={q.solution.solution_text} />}
                  {q.solution.solution_image_url && <img src={q.solution.solution_image_url} alt="Solution" className="mt-3 rounded" style={{ maxWidth: '100%', height: 'auto' }} />}
                  {q.solution.solution_video_url && <video controls className="mt-3 w-full rounded" src={q.solution.solution_video_url} />}
                </>
              ) : (
                <p className="text-gray-600">Solution not available for this question.</p>
              )}
            </div>
          </div>

          <p className="mt-4 text-xs text-gray-500">
            Time you spent: {fmtSecs(q.timeSpent)}
            {q.others_avg_time ? ` · Average time: ${fmtSecs(q.others_avg_time)}` : ''}
            {othersCorrectPct !== null ? ` · ${othersCorrectPct}% of ${othersAttempted} students got it right` : ''}
          </p>
        </div>

        {/* Bottom bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200 flex-shrink-0">
          <button
            onClick={backToAnalysis}
            className="px-3 py-2 bg-white rounded hover:bg-blue-50 font-medium text-xs"
            style={{ border: `2px solid ${BLUE}`, color: BLUE }}
          >
            Back to Analysis
          </button>
          <div className="flex gap-2">
            <button
              onClick={() => goTo(current - 1)}
              disabled={current === 0}
              className="px-3 py-2 text-white rounded font-medium disabled:opacity-50 text-xs"
              style={{ backgroundColor: BLUE_DARK }}
            >
              Previous
            </button>
            <button
              onClick={() => goTo(current + 1)}
              disabled={current === questions.length - 1}
              className="px-3 py-2 text-white rounded font-medium disabled:opacity-50 text-xs"
              style={{ backgroundColor: BLUE_DARK }}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Right palette, same as the exam window */}
      <div id="solution-palette" className="hidden md:block overflow-y-auto border-l h-screen" style={{ width: '300px', backgroundColor: '#EAF6FA', borderLeftColor: '#D0D0D0' }}>
        <div style={{ padding: '12px', fontFamily: '"Segoe UI", Arial, Helvetica, sans-serif' }}>
          <div className="p-3 bg-white rounded-lg shadow-sm" style={{ border: '1px solid #E0E0E0', marginBottom: '16px' }}>
            <div style={{ fontSize: '11px', color: '#666666', marginBottom: '4px' }}>{attempt?.title}</div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: BLUE_DARK }}>
              Score: {Number(attempt?.score ?? 0)} / {Number(attempt?.max_score ?? 0)}
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2" style={{ gap: '8px 12px' }}>
            {['correct', 'incorrect', 'partial', 'unattempted'].map(k => (
              <div key={k} className="flex items-center" style={{ gap: '6px' }}>
                <Badge status={k}>{counts[k]}</Badge>
                <span style={{ fontSize: '11px', color: '#333333', fontWeight: 500 }}>{STATUS[k].label}</span>
              </div>
            ))}
            <div className="col-span-2 flex items-center" style={{ gap: '6px' }}>
              <span className="rounded-full" style={{ width: 10, height: 10, backgroundColor: '#5A2CA0' }} />
              <span style={{ fontSize: '11px', color: '#333333', fontWeight: 500 }}>Marked for review</span>
            </div>
          </div>

          <div className="px-2 py-1.5 mb-2 text-white font-bold" style={{ backgroundColor: BLUE, fontSize: '12px' }}>
            {sections.find(s => s.id === activeSectionId)?.section_name}
          </div>
          <div className="mb-2" style={{ fontSize: '12px', fontWeight: 600, color: '#333333' }}>Choose a Question</div>

          <div className="grid grid-cols-4" style={{ gap: '8px', marginBottom: '16px' }}>
            {sectionQuestions.map((x, i) => {
              const globalIndex = questions.findIndex(y => y.id === x.id);
              return (
                <button
                  key={x.id}
                  onClick={() => goTo(globalIndex)}
                  className={`justify-self-center rounded-md hover:opacity-90 ${globalIndex === current ? 'ring-2 ring-offset-1 ring-blue-500' : ''}`}
                  aria-label={`Question ${x.number}`}
                >
                  <Badge status={statusOf(x)} size={52} marked={x.isMarked}>{i + 1}</Badge>
                </button>
              );
            })}
          </div>

          <div className="flex justify-center">
            <button
              onClick={() => { const el = document.getElementById('solution-palette'); if (el) el.scrollTop = 0; }}
              className="flex items-center justify-center text-white rounded-full shadow-md hover:opacity-90"
              style={{ width: '40px', height: '40px', backgroundColor: BLUE }}
              aria-label="Scroll to top"
            >
              <ChevronUp size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
