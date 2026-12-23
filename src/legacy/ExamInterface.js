'use client';

import MathRenderer from '@/legacy/MathRenderer';
import { MathText } from '@/components/MathText';
import { useState, useEffect, useRef, memo, useMemo, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/legacy/supabase';
import './nta-exam.css';

// Server question types -> the names the original screen uses.
const TYPE_MAP = { single: 'mcq', multiple: 'multiple_correct', integer: 'numerical', numerical: 'numerical' };
const TYPE_LABEL = { single: 'Single Correct', multiple: 'Multiple Correct', integer: 'Numerical', numerical: 'Numerical' };
const SUBJECT_ORDER = { Physics: 0, Chemistry: 1, Mathematics: 2 };

// Turn the server's paper into the shapes the original screen was written for.
function adaptPaper(paper) {
  const sectionIds = {};
  const sections = [];
  const questions = paper.questions.map((q) => {
    // Contest papers name their sections; otherwise group like the NTA screen: "Chemistry Single Correct".
    const name = q.section || `${q.subject || 'General'} ${TYPE_LABEL[q.type] || 'Single Correct'}`;
    if (!sectionIds[name]) {
      sectionIds[name] = `sec-${sections.length + 1}`;
      sections.push({
        id: sectionIds[name], section_name: name, instructions: q.section_instructions || '',
        subject: q.subject, type: q.type, explicit: Boolean(q.section), questions: []
      });
    }
    const adapted = {
      id: q.id,
      question_text: q.text,
      question_image_url: q.image_url,
      question_type: TYPE_MAP[q.type] || 'mcq',
      server_type: q.type,
      subject: q.subject,
      positive_marks: q.positive_marks,
      negative_marks: q.negative_marks,
      partial_marking: q.partial_marking,
      section_instructions: q.section_instructions,
      contest_section_id: sectionIds[name],
      options: (q.options || []).map((o) => ({
        id: `${q.id}-${o.label}`,
        option_label: o.label,
        option_text: o.text,
        option_image_url: o.image_url
      })),
      response: q.response
    };
    sections.find((s) => s.id === adapted.contest_section_id).questions.push(adapted);
    return adapted;
  });
  // Grouped sections are ordered Physics, Chemistry, Mathematics, then by type, and the
  // questions follow the section order so Save & Next walks through a section before the next.
  if (!sections.some((s) => s.explicit)) {
    const typeRank = { single: 0, multiple: 1, integer: 2, numerical: 2 };
    const rank = (s) => (SUBJECT_ORDER[s.subject] ?? 9) * 10 + (typeRank[s.type] ?? 5);
    sections.sort((a, b) => rank(a) - rank(b));
  }
  sections.forEach((s, i) => { s.section_order = i; });
  return { sections, questions: sections.flatMap((s) => s.questions) };
}

// What the server stores for a question, from the screen's answer value.
function toServerAnswer(question, value) {
  if (!question) return { labels: [], num: '' };
  if (question.question_type === 'numerical') return { labels: [], num: value ? String(value).trim() : '' };
  if (!value) return { labels: [], num: '' };
  return { labels: String(value).split('').sort(), num: '' };
}

export default function ExamInterface() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();

  const testId = params?.testId;
  const testType = searchParams.get('type');

  const [testConfig, setTestConfig] = useState(null);
  const [sections, setSections] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  const [attemptId, setAttemptId] = useState(null);
  const [answers, setAnswers] = useState({});
  const [markedForReview, setMarkedForReview] = useState({});
  const [visited, setVisited] = useState({});

  const [timeLeft, setTimeLeft] = useState(0);
  const [totalTime, setTotalTime] = useState(0);

  const [loading, setLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [numericalInput, setNumericalInput] = useState('');

  const [questions, setQuestions] = useState([]);
  const [profileName, setProfileName] = useState('');
  const [watermark, setWatermark] = useState('');
  const [panel, setPanel] = useState(null); // 'instructions' | 'paper'
  const tabsRef = useRef(null);
  const paneRef = useRef(null);
  const sideRef = useRef(null);

  const deadlineRef = useRef(0);
  const offsetRef = useRef(0);          // server clock - client clock
  const enteredAtRef = useRef(0);       // when the current question was opened
  const pendingRef = useRef(new Map()); // question id -> save waiting to reach the server
  const flushingRef = useRef(false);
  const submittedRef = useRef(false);

  const activeSection = useMemo(() => {
    if (sections.length === 0 || !questions[currentQuestionIndex]) return 0;
    const currentQuestion = questions[currentQuestionIndex];
    const sectionIndex = sections.findIndex(s => s.id === currentQuestion.contest_section_id);
    return sectionIndex !== -1 ? sectionIndex : 0;
  }, [sections, questions, currentQuestionIndex]);

  const currentQuestion = questions[currentQuestionIndex];

  // Candidate name for the profile box and a faint email watermark across the question pane.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data: prof } = await supabase.from('profiles').select('full_name, username').eq('id', user.id).maybeSingle();
      if (cancelled) return;
      setProfileName(prof?.full_name || prof?.username || user.email?.split('@')[0] || '');
      const mark = (user.email || '').replace(/[<>&"']/g, '');
      if (mark) {
        const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='200'><text x='20' y='120' transform='rotate(-24 160 100)' font-family='Arial' font-size='13' fill='rgba(0,0,0,0.045)'>${mark}</text></svg>`;
        setWatermark(`url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Each question opens at the top of the pane.
  useEffect(() => {
    if (paneRef.current) paneRef.current.scrollTop = 0;
  }, [currentQuestionIndex]);

  // ------------------------------------------------------------------ load
  useEffect(() => {
    if (!testId) return;
    let cancelled = false;

    const initializeTest = async () => {
      try {
        // ?type=contest -> contest id, ?type=practice -> practice test id, ?type=attempt -> attempt id.
        let aid = testId;
        if (testType !== 'attempt') {
          const fn = testType === 'practice' ? 'start_practice_attempt' : 'start_contest_attempt';
          const arg = testType === 'practice' ? { p_practice_test: testId } : { p_contest: testId };
          const { data, error } = await supabase.rpc(fn, arg);
          if (error) throw error;
          aid = data;
        }

        const { data: paper, error } = await supabase.rpc('get_attempt_paper', { p_attempt: aid });
        if (error) throw error;
        if (cancelled) return;
        if (paper.attempt.status === 'submitted') {
          router.replace(`/results/${aid}`);
          return;
        }

        const { sections: secs, questions: qs } = adaptPaper(paper);
        const ans = {}, marked = {}, seen = {};
        qs.forEach((q) => {
          const r = q.response;
          if (!r) return;
          seen[q.id] = true;
          if (r.status === 'marked' || r.status === 'answered_marked') marked[q.id] = true;
          if (q.question_type === 'numerical') {
            if (r.numerical_value) ans[q.id] = r.numerical_value;
          } else if (r.selected_labels?.length) {
            ans[q.id] = r.selected_labels.slice().sort().join('');
          }
        });
        if (qs[0]) seen[qs[0].id] = true;

        offsetRef.current = new Date(paper.attempt.server_now).getTime() - Date.now();
        deadlineRef.current = new Date(paper.attempt.deadline_at).getTime();
        const total = Math.round((deadlineRef.current - new Date(paper.attempt.started_at).getTime()) / 1000);
        const left = Math.max(0, Math.floor((deadlineRef.current - (Date.now() + offsetRef.current)) / 1000));

        setAttemptId(aid);
        setTestConfig({ id: aid, title: paper.attempt.title, instructions: paper.instructions, is_ranked: paper.attempt.is_ranked });
        setSections(secs);
        setQuestions(qs);
        setAnswers(ans);
        setMarkedForReview(marked);
        setVisited(seen);
        setTotalTime(total);
        setTimeLeft(left);
        setNumericalInput(qs[0]?.question_type === 'numerical' ? (ans[qs[0].id] || '') : '');
        enteredAtRef.current = Date.now();
        setLoading(false);
        setIsInitialized(true);
      } catch (error) {
        console.error('Error initializing test:', error);
        if (!cancelled) {
          alert('Error loading test: ' + (error.message || error));
          router.push('/dashboard/ai-prep');
        }
      }
    };

    initializeTest();
    return () => { cancelled = true; };
  }, [testId, testType, router]);

  // ------------------------------------------------------------------ saving
  const flush = useCallback(async () => {
    if (flushingRef.current || !attemptId) return;
    flushingRef.current = true;
    try {
      while (pendingRef.current.size > 0) {
        const [qid, save] = pendingRef.current.entries().next().value;
        pendingRef.current.delete(qid);
        const { error } = await supabase.rpc('save_response', {
          p_attempt: attemptId,
          p_question: qid,
          p_selected_labels: save.labels,
          p_numerical_value: save.num,
          p_marked: save.marked,
          p_time_delta_seconds: Math.round(save.delta),
          p_new_visit: save.newVisit
        });
        if (error) {
          if (/time is over|already submitted/.test(error.message)) {
            pendingRef.current.clear();
            return;
          }
          const newer = pendingRef.current.get(qid);
          pendingRef.current.set(qid, newer ? { ...newer, delta: newer.delta + save.delta, newVisit: newer.newVisit || save.newVisit } : save);
          return;
        }
      }
    } finally {
      flushingRef.current = false;
    }
  }, [attemptId]);

  const queueSave = useCallback((question, value, marked, extra = {}) => {
    if (!question) return;
    const { labels, num } = toServerAnswer(question, value);
    const prev = pendingRef.current.get(question.id);
    pendingRef.current.set(question.id, {
      labels, num, marked: Boolean(marked),
      delta: (prev?.delta || 0) + (extra.delta || 0),
      newVisit: Boolean(prev?.newVisit) || Boolean(extra.newVisit)
    });
    flush();
  }, [flush]);

  const takeElapsed = useCallback(() => {
    const now = Date.now();
    const secs = (now - enteredAtRef.current) / 1000;
    enteredAtRef.current = now;
    return Math.min(secs, 900);
  }, []);

  // The first question counts as visited once the paper is open.
  useEffect(() => {
    if (!isInitialized || !questions[0] || !attemptId) return;
    const first = questions[0];
    if (!first.response) queueSave(first, answers[first.id], markedForReview[first.id], { newVisit: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized, attemptId]);

  // Retry failed saves every 5 s.
  useEffect(() => {
    const t = setInterval(() => pendingRef.current.size && flush(), 5000);
    return () => clearInterval(t);
  }, [flush]);

  // Value currently on screen for the open question (numerical answers live in the input box).
  const currentValue = () => {
    if (!currentQuestion) return undefined;
    if (currentQuestion.question_type === 'numerical') return numericalInput.trim() || undefined;
    return answers[currentQuestion.id];
  };

  // Save the open question (with the time spent on it) before moving away.
  const leaveCurrent = () => {
    if (!currentQuestion) return;
    const value = currentValue();
    if (currentQuestion.question_type === 'numerical') {
      setAnswers(prev => {
        const next = { ...prev };
        if (value) next[currentQuestion.id] = value; else delete next[currentQuestion.id];
        return next;
      });
    }
    queueSave(currentQuestion, value, markedForReview[currentQuestion.id], { delta: takeElapsed() });
  };

  const openQuestion = (index) => {
    const target = questions[index];
    if (!target) return;
    setCurrentQuestionIndex(index);
    setVisited(prev => ({ ...prev, [target.id]: true }));
    setNumericalInput(target.question_type === 'numerical' ? (answers[target.id] || '') : '');
    queueSave(target, answers[target.id], markedForReview[target.id], { newVisit: true });
  };

  // ------------------------------------------------------------------ submit
  const doSubmit = useCallback(async (auto) => {
    if (submittedRef.current || !attemptId) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      for (let i = 0; i < 20 && (pendingRef.current.size > 0 || flushingRef.current); i++) {
        await new Promise(r => setTimeout(r, 250));
      }
      const { error } = await supabase.rpc('submit_attempt', { p_attempt: attemptId });
      if (error) throw error;
      router.replace(`/results/${attemptId}`);
    } catch (error) {
      submittedRef.current = false;
      console.error('Submission error:', error);
      alert('❌ Error submitting test:\n\n' + (error.message || error) + (auto ? '' : '\n\nYour answers are saved. Please try again.'));
      setSubmitting(false);
    }
  }, [attemptId, router]);

  // ------------------------------------------------------------------ timer (kept by the server)
  useEffect(() => {
    if (!isInitialized) return;
    const tick = () => {
      const left = Math.max(0, Math.floor((deadlineRef.current - (Date.now() + offsetRef.current)) / 1000));
      setTimeLeft(left);
      if (left <= 0) doSubmit(true);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [isInitialized, doSubmit]);


  const getCurrentSectionQuestions = useMemo(() => {
    if (sections.length === 0) return questions;
    if (!sections[activeSection]) return [];
    const currentSection = sections[activeSection];
    return questions.filter(q => q.contest_section_id === currentSection.id);
  }, [sections, activeSection, questions]);

  const getQuestionStatus = (question) => {
    const questionId = question.id;
    const isAnswered = answers[questionId] !== undefined && answers[questionId] !== '';
    const isMarked = markedForReview[questionId];
    const isVisited = visited[questionId];

    if (isAnswered && isMarked) return 'answered-marked';
    if (isAnswered) return 'answered';
    if (isMarked) return 'marked';
    if (isVisited && !isAnswered) return 'not-answered';
    return 'not-visited';
  };

  // ------------------------------------------------------------------ actions
  const handleAnswerSelect = (optionLabel) => {
    if (!currentQuestion) return;
    const prev = answers[currentQuestion.id] || '';
    let next;
    if (currentQuestion.question_type === 'multiple_correct') {
      next = prev.includes(optionLabel) ? prev.replace(optionLabel, '') : (prev + optionLabel).split('').sort().join('');
    } else {
      next = prev === optionLabel ? '' : optionLabel;
    }
    setAnswers(a => {
      const copy = { ...a };
      if (next) copy[currentQuestion.id] = next; else delete copy[currentQuestion.id];
      return copy;
    });
    queueSave(currentQuestion, next, markedForReview[currentQuestion.id], { delta: takeElapsed() });
  };

  const handleSaveAndNext = () => {
    leaveCurrent();
    if (currentQuestionIndex < questions.length - 1) openQuestion(currentQuestionIndex + 1);
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    setAnswers(prev => {
      const copy = { ...prev };
      delete copy[currentQuestion.id];
      return copy;
    });
    if (currentQuestion.question_type === 'numerical') setNumericalInput('');
    queueSave(currentQuestion, '', markedForReview[currentQuestion.id], { delta: takeElapsed() });
  };

  const handleMarkForReview = () => {
    if (!currentQuestion) return;
    const newMarkedState = !markedForReview[currentQuestion.id];
    setMarkedForReview(prev => ({ ...prev, [currentQuestion.id]: newMarkedState }));
    const value = currentValue();
    if (currentQuestion.question_type === 'numerical') {
      setAnswers(prev => {
        const next = { ...prev };
        if (value) next[currentQuestion.id] = value; else delete next[currentQuestion.id];
        return next;
      });
    }
    queueSave(currentQuestion, value, newMarkedState, { delta: takeElapsed() });
    if (currentQuestionIndex < questions.length - 1) openQuestion(currentQuestionIndex + 1);
  };

  const handleQuestionClick = (globalIndex) => {
    if (globalIndex === currentQuestionIndex) return;
    leaveCurrent();
    openQuestion(globalIndex);
  };

  const handleSectionChange = (sectionIndex) => {
    const selectedSection = sections[sectionIndex];
    if (!selectedSection) return;
    const newIndex = questions.findIndex(q => q.contest_section_id === selectedSection.id);
    if (newIndex === -1 || newIndex === currentQuestionIndex) return;
    leaveCurrent();
    openQuestion(newIndex);
  };

  // Start this attempt over: every answer is cleared and the timer restarts (server-side).
  const handleResetTest = async () => {
    if (!attemptId) return;
    const ok = window.confirm('Reset the test?\n\nAll your answers will be cleared and the timer will start again from the full duration.');
    if (!ok) return;
    pendingRef.current.clear();
    setSubmitting(true);
    for (let i = 0; i < 20 && flushingRef.current; i++) {
      await new Promise(r => setTimeout(r, 250));
    }
    const { error } = await supabase.rpc('reset_attempt', { p_attempt: attemptId });
    if (error) {
      setSubmitting(false);
      alert('Could not reset the test: ' + error.message);
      return;
    }
    window.location.reload();
  };

  const handleSubmitTest = async () => {
    const confirmSubmit = window.confirm('Are you sure you want to submit the test?');
    if (!confirmSubmit) return;
    leaveCurrent();
    await doSubmit(false);
  };

  const isLastQuestionOfLastSection = () => {
    if (sections.length === 0) {
      return currentQuestionIndex === questions.length - 1;
    }
    const isLastSection = activeSection === sections.length - 1;
    if (!isLastSection) return false;
    const sectionQuestions = getCurrentSectionQuestions;
    const currentQuestionInSection = sectionQuestions.findIndex(q => q.id === currentQuestion?.id);
    return currentQuestionInSection === sectionQuestions.length - 1;
  };

  if (loading || !isInitialized) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#5B86C5] mx-auto mb-4"></div>
          <div className="text-xl text-gray-600">Loading test...</div>
        </div>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).filter(qId => {
    const hasAnswer = answers[qId] !== '' && answers[qId] !== undefined;
    const isMarked = markedForReview[qId];
    return hasAnswer && !isMarked;
  }).length;

  const notAnsweredCount = Object.keys(visited).filter(qId => {
    const hasAnswer = answers[qId] && answers[qId] !== '';
    const isMarked = markedForReview[qId];
    return !hasAnswer && !isMarked;
  }).length;

  const notVisitedCount = questions.length - Object.keys(visited).length;

  const markedOnlyCount = Object.keys(markedForReview).filter(qId => {
    const isMarked = markedForReview[qId];
    const hasAnswer = answers[qId] && answers[qId] !== '';
    return isMarked && !hasAnswer;
  }).length;

  const answeredMarkedCount = Object.keys(answers).filter(qId => {
    const hasAnswer = answers[qId] && answers[qId] !== '';
    const isMarked = markedForReview[qId];
    return hasAnswer && isMarked;
  }).length;

  const sectionQs = getCurrentSectionQuestions;
  const posInSection = currentQuestion ? sectionQs.findIndex(q => q.id === currentQuestion.id) + 1 : 0;
  const section = sections[activeSection];
  const typeLabel = currentQuestion ? TYPE_LABEL[currentQuestion.server_type] || 'Single Correct' : '';
  const negMarks = currentQuestion ? Math.abs(Number(currentQuestion.negative_marks) || 0) : 0;

  const scrollTabs = (dir) => { if (tabsRef.current) tabsRef.current.scrollBy({ left: dir * 220, behavior: 'smooth' }); };
  const scrollQuestionDown = () => {
    const el = paneRef.current;
    if (el) el.scrollTo({ top: el.scrollTop + el.clientHeight - 80 > el.scrollHeight - el.clientHeight ? el.scrollHeight : el.scrollTop + el.clientHeight - 80, behavior: 'smooth' });
  };
  const handleBack = () => {
    if (currentQuestionIndex === 0) return;
    leaveCurrent();
    openQuestion(currentQuestionIndex - 1);
  };

  return (
    <div className="nta">
      <div className="nta-topbar">
        <div className="nta-topbar-title">{(testConfig?.series || testConfig?.title || 'JEEGPT Test Series').toUpperCase()}</div>
        <div className="nta-topbar-links">
          <button type="button" onClick={() => setPanel('instructions')}><span className="nta-dot nta-dot-blue">i</span>Instructions</button>
          <button type="button" onClick={() => setPanel('paper')}><span className="nta-dot nta-dot-green">&#9636;</span>Question Paper</button>
        </div>
      </div>

      <div className="nta-body">
        <div className="nta-main">
          <div className="nta-pillrow">
            <div className="nta-pill">{testConfig?.title || 'Test'}<span className="nta-info nta-info-white">i</span></div>
          </div>

          <div className="nta-sectionhead">
            <span className="nta-sections-label">Sections</span>
            <span className="nta-timeleft">Time Left : {formatClock(timeLeft)}</span>
          </div>
          <div className="nta-tabs-wrap">
            <button type="button" className="nta-tab-arrow" onClick={() => scrollTabs(-1)} aria-label="Previous sections">&#8249;</button>
            <div className="nta-tabs" ref={tabsRef}>
              {sections.map((sec, index) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleSectionChange(index)}
                  className={`nta-tab ${activeSection === index ? 'nta-tab-active' : ''}`}
                >
                  {sec.section_name}
                  <span className={`nta-info ${activeSection === index ? 'nta-info-white' : 'nta-info-blue'}`}>i</span>
                </button>
              ))}
            </div>
            <button type="button" className="nta-tab-arrow" onClick={() => scrollTabs(1)} aria-label="More sections">&#8250;</button>
          </div>

          {currentQuestion && (
            <div className="nta-typestrip">
              <span>Question Type: <b>{typeLabel}</b></span>
              <span>
                Marks for correct answer: <b className="nta-green">{Number(currentQuestion.positive_marks)}</b>
                <span className="nta-sep">|</span>
                Negative Marks: <b className="nta-red">{negMarks ? `-${negMarks.toFixed(1)}` : '0'}</b>
              </span>
            </div>
          )}

          <div className="nta-pane" ref={paneRef} style={watermark ? { backgroundImage: watermark } : undefined}>
            {currentQuestion ? (
              <MathRenderer key={currentQuestion.id}>
                <div className="nta-qrow">
                  <span className="nta-qno">Question No. {posInSection}</span>
                  <span className="nta-qid">#q{posInSection}</span>
                  <button type="button" className="nta-down" onClick={scrollQuestionDown} aria-label="Scroll down">&#8595;</button>
                </div>

                {section && <SectionInstructions section={section} />}

                <div className="nta-question">
                  <MathText text={currentQuestion.question_text || ''} />
                </div>

                {currentQuestion.question_image_url && (
                  <div className="nta-qimage">
                    <img
                      src={currentQuestion.question_image_url}
                      alt="Question"
                      onError={(e) => e.target.style.display = 'none'}
                    />
                  </div>
                )}

                {(currentQuestion.question_type === 'mcq' || currentQuestion.question_type === 'multiple_correct') && (
                  <QuestionOptions
                    question={currentQuestion}
                    selectedAnswer={answers[currentQuestion.id]}
                    onSelect={handleAnswerSelect}
                  />
                )}

                {currentQuestion.question_type === 'numerical' && (
                  <NumericalInput value={numericalInput} onChange={setNumericalInput} />
                )}
              </MathRenderer>
            ) : (
              <div className="nta-empty">No questions available</div>
            )}
          </div>

          <div className="nta-actions">
            <div className="nta-actions-left">
              <button type="button" className="nta-btn" onClick={handleMarkForReview}>Mark for Review &amp; Next</button>
              <button type="button" className="nta-btn" onClick={handleClearResponse}>Clear Response</button>
              <button type="button" className="nta-btn" onClick={handleBack} disabled={currentQuestionIndex === 0}>Back</button>
            </div>
            <div className="nta-actions-right">
              <button type="button" className="nta-btn nta-btn-blue" onClick={handleSaveAndNext} disabled={isLastQuestionOfLastSection()}>Save &amp; Next</button>
              <button type="button" className="nta-btn nta-btn-blue" onClick={handleSubmitTest} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit'}</button>
            </div>
          </div>
        </div>

        <aside className="nta-side" ref={sideRef}>
          <div className="nta-profile">
            <div className="nta-avatar">
              <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="#8a8a8a" /><path d="M3.5 21c0-4.4 3.8-7.2 8.5-7.2s8.5 2.8 8.5 7.2z" fill="#8a8a8a" /></svg>
            </div>
            <div className="nta-name">{profileName || 'Candidate'}</div>
          </div>

          <div className="nta-legend">
            <div className="nta-legend-item"><span className="nta-badge nta-answered">{answeredCount}</span>Answered</div>
            <div className="nta-legend-item"><span className="nta-badge nta-notanswered">{notAnsweredCount}</span>Not Answered</div>
            <div className="nta-legend-item"><span className="nta-badge nta-notvisited">{notVisitedCount}</span>Not Visited</div>
            <div className="nta-legend-item"><span className="nta-badge nta-marked">{markedOnlyCount}</span>Marked for Review</div>
            <div className="nta-legend-item nta-legend-wide">
              <span className="nta-badge nta-marked nta-answeredmarked">{answeredMarkedCount}</span>
              Answered &amp; Marked for Review (will also be evaluated)
            </div>
          </div>

          <div className="nta-side-section">{section?.section_name || currentQuestion?.subject || 'Section'}</div>
          <div className="nta-choose">Choose a Question</div>

          <div className="nta-palette">
            {sectionQs.map((question, i) => {
              const globalIndex = questions.findIndex(q => q.id === question.id);
              const status = getQuestionStatus(question);
              const cls = {
                'answered': 'nta-answered',
                'not-answered': 'nta-notanswered',
                'marked': 'nta-marked',
                'answered-marked': 'nta-marked nta-answeredmarked',
                'not-visited': 'nta-notvisited'
              }[status];
              return (
                <button
                  key={question.id}
                  type="button"
                  onClick={() => handleQuestionClick(globalIndex)}
                  className={`nta-badge nta-badge-lg ${cls} ${currentQuestionIndex === globalIndex ? 'nta-current' : ''}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {panel && (
        <div className="nta-modal-bg" onClick={() => setPanel(null)}>
          <div className="nta-modal" onClick={(e) => e.stopPropagation()}>
            <div className="nta-modal-head">
              <span>{panel === 'instructions' ? 'Instructions' : 'Question Paper'}</span>
              <button type="button" onClick={() => setPanel(null)} aria-label="Close">&#10005;</button>
            </div>
            <div className="nta-modal-body">
              {panel === 'instructions' ? (
                <>
                  {testConfig?.instructions ? <MathText text={testConfig.instructions} /> : (
                    <ul className="nta-ul">
                      <li>The clock is set at the server. The countdown timer at the top right shows the time left to complete the test. When it reaches zero, the test ends by itself.</li>
                      <li>Click a question number in the palette to go to that question directly.</li>
                      <li>Click <b>Save &amp; Next</b> to save your answer and go to the next question.</li>
                      <li>Click <b>Mark for Review &amp; Next</b> to mark the question for review and go to the next one. An answered question that is marked for review will also be evaluated.</li>
                      <li>Click <b>Clear Response</b> to remove the answer to the current question.</li>
                    </ul>
                  )}
                  {sections.map((sec) => <SectionInstructions key={sec.id} section={sec} />)}
                  {!testConfig?.is_ranked && (
                    <button type="button" className="nta-btn nta-btn-red" onClick={handleResetTest} disabled={submitting}>Reset Test</button>
                  )}
                </>
              ) : (
                sections.map((sec) => (
                  <div key={sec.id} className="nta-paper-section">
                    <div className="nta-side-section">{sec.section_name}</div>
                    {sec.questions.map((q, i) => (
                      <div key={q.id} className="nta-paper-q">
                        <div className="nta-qno">Question No. {i + 1}</div>
                        <MathText text={q.question_text || ''} />
                        {q.question_image_url && <img src={q.question_image_url} alt="" style={{ maxWidth: '100%' }} />}
                        {q.options.length > 0 && (
                          <ol className="nta-paper-opts">
                            {q.options.map((o) => (
                              <li key={o.id}>
                                <span>({o.option_label})</span>
                                <div>{o.option_text && <MathText text={o.option_text} />}{o.option_image_url && <img src={o.option_image_url} alt="" />}</div>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// "179:47" style clock, as on the NTA screen.
function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// The bordered box above each question: section name, maximum marks and marking scheme.
function SectionInstructions({ section }) {
  const qs = section.questions;
  const max = qs.reduce((sum, q) => sum + (Number(q.positive_marks) || 0), 0);
  const first = qs[0] || {};
  const pos = Number(first.positive_marks) || 4;
  const neg = Math.abs(Number(first.negative_marks) || 0);
  const kind = first.server_type;
  const count = qs.length;
  return (
    <div className="nta-instr">
      <div className="nta-instr-title">{section.section_name} (Maximum Marks: {max})</div>
      {section.instructions ? (
        <MathText text={section.instructions} />
      ) : (
        <>
          <ul className="nta-ul">
            <li>This section contains <b>{count}</b> question{count === 1 ? '' : 's'}.</li>
            {kind === 'single' && <li>Each question has 4 options A, B, C, D. <b>ONLY ONE</b> of these 4 options is the correct answer.</li>}
            {kind === 'single' && <li>For each question, choose the option corresponding to the correct answer.</li>}
            {kind === 'multiple' && <li>Each question has 4 options A, B, C, D. <b>ONE OR MORE THAN ONE</b> of these 4 options is (are) the correct answer(s).</li>}
            {kind === 'multiple' && <li>For each question, choose the option(s) corresponding to (all) the correct answer(s).</li>}
            {(kind === 'integer' || kind === 'numerical') && <li>The answer to each question is a <b>NUMERICAL VALUE</b>.</li>}
            {(kind === 'integer' || kind === 'numerical') && <li>For each question, enter the correct numerical value of the answer in the place designated to enter the answer.</li>}
            <li>Answer to each question will be evaluated <u>according to the following marking scheme</u>:</li>
          </ul>
          <div className="nta-scheme">
            {kind === 'single' && <div>Full Marks : <b>+{pos}</b> If <b>ONLY</b> the correct option is chosen</div>}
            {kind === 'multiple' && <div>Full Marks : <b>+{pos}</b> If <b>ONLY</b> (all) the correct option(s) is(are) chosen</div>}
            {(kind === 'integer' || kind === 'numerical') && <div>Full Marks : <b>+{pos}</b> If <b>ONLY</b> the correct numerical value is entered</div>}
            {neg > 0 ? (
              <>
                <div>Zero Marks : <b>0</b> If the question is unanswered</div>
                <div>Negative Marks : <b>-{neg}</b> In all other cases.</div>
              </>
            ) : (
              <div>Zero Marks : <b>0</b> In all other cases.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

const QuestionOptions = memo(function QuestionOptions({ question, selectedAnswer, onSelect }) {
  const options = question.options || [];
  const multiple = question.question_type === 'multiple_correct';

  if (!options.length) {
    return <div className="nta-empty">No options available</div>;
  }

  return (
    <div className="nta-options">
      {options.map((option) => {
        const checked = multiple ? (selectedAnswer || '').includes(option.option_label) : selectedAnswer === option.option_label;
        return (
          <label key={option.id} className="nta-option">
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={`question-${question.id}`}
              checked={checked}
              onChange={() => onSelect(option.option_label)}
            />
            <div className="nta-option-body">
              {option.option_text && <MathText text={option.option_text} />}
              {option.option_image_url && (
                <img
                  src={option.option_image_url}
                  alt={`Option ${option.option_label}`}
                  onError={(e) => e.target.style.display = 'none'}
                />
              )}
            </div>
          </label>
        );
      })}
    </div>
  );
});

const NumericalInput = memo(function NumericalInput({ value, onChange }) {
  return (
    <div className="nta-numerical">
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.\-]/g, ''))}
        placeholder="Enter your answer"
        aria-label="Numerical answer"
      />
    </div>
  );
});
