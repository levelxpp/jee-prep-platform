'use client';

import MathRenderer from '@/legacy/MathRenderer';
import { MathText } from '@/components/MathText';
import { useState, useEffect, useRef, memo, useMemo, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/legacy/supabase';
import { ChevronUp, Info } from 'lucide-react';

// Server question types -> the names the original screen uses.
const TYPE_MAP = { single: 'mcq', multiple: 'multiple_correct', integer: 'numerical', numerical: 'numerical' };

// Turn the server's paper into the shapes the original screen was written for.
function adaptPaper(paper) {
  const sectionIds = {};
  const sections = [];
  const questions = paper.questions.map((q) => {
    const name = q.section || q.subject || 'Questions';
    if (!sectionIds[name]) {
      sectionIds[name] = `sec-${sections.length + 1}`;
      sections.push({ id: sectionIds[name], section_name: name, section_order: sections.length, questions: [] });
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
  return { sections, questions };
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
  const [language, setLanguage] = useState('English');
  const [numericalInput, setNumericalInput] = useState('');

  const [questions, setQuestions] = useState([]);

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

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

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

  return (
    <div className="flex h-screen bg-white font-sans overflow-hidden">
      <div className="flex flex-col flex-1 min-w-0">
        <div className="bg-white border-b border-gray-300 flex items-center px-3 py-0.5 flex-shrink-0">
          <div className="bg-[#5B86C5] text-white px-3 py-1 text-xs font-medium" style={{ borderRadius: '4px 4px 0 0' }}>
            Question Paper(Section Wise)
          </div>
        </div>

        <div className="bg-white border-b border-gray-300 flex items-center justify-between px-3 py-1 flex-shrink-0">
          <div className="flex items-center overflow-x-auto" style={{ gap: '0px' }}>
            <span className="text-xs font-medium text-gray-700 mr-2">Section</span>
            
            {sections.length > 0 ? (
              sections.map((section, index) => (
                <button
                key={section.id}
  onClick={() => {


    handleSectionChange(index);
  }}
  className="flex items-center gap-1 px-3 py-1 text-xs font-semibold transition-all whitespace-nowrap"
  style={{ 
    fontSize: '10px',
    backgroundColor: activeSection === index ? '#5B86C5' : '#EAF1FB',
    color: activeSection === index ? '#FFFFFF' : '#2F6FB2',
    border: activeSection === index ? 'none' : '1px solid #5B86C5',
    borderRadius: '0px'
  }}
>
  {section.section_name.toUpperCase()}
  <Info size={12} className="opacity-70" />
</button>
              ))
            ) : (
              currentQuestion && (
                <div
                  className="flex items-center gap-1 px-3 py-1 text-xs font-semibold"
                  style={{ 
                    fontSize: '10px',
                    backgroundColor: '#5B86C5',
                    color: '#FFFFFF',
                    borderRadius: '0px'
                  }}
                >
                  {currentQuestion.subject?.toUpperCase() || 'SUBJECT'}
                </div>
              )
            )}
          </div>

          <div className="text-xs font-bold flex-shrink-0 ml-4" style={{ color: '#333333' }}>
            Time Left: {formatTime(timeLeft)}
          </div>
        </div>

        <div className="flex items-center justify-end px-5 py-1 text-white flex-shrink-0" style={{ backgroundColor: '#5B86C5' }}>
          <div className="flex items-center gap-2">
            <span className="text-xs">View in:</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="px-2 py-0.5 rounded text-xs border-none outline-none cursor-pointer bg-white text-black"
            >
              <option value="English">English</option>
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6 bg-white">
          {currentQuestion ? (
            <MathRenderer key={currentQuestion.id}>
            <div>
              <div className="mb-4">
                <span className="text-sm text-gray-600">
                  Question {currentQuestionIndex + 1} of {questions.length}
                </span>
              </div>

              {currentQuestion.section_instructions && currentQuestionIndex === questions.findIndex(q => q.contest_section_id === currentQuestion.contest_section_id) && (
                <div className="mb-4 rounded border border-[#C9D8EE] bg-[#F5F9FF] p-3 text-xs" style={{ color: '#333333' }}>
                  <MathText text={currentQuestion.section_instructions} />
                </div>
              )}

              <div 
                className="text-base mb-6 leading-relaxed legacy-light"
                style={{ fontSize: '14px', color: '#000000', lineHeight: '1.6' }}
              >
                <MathText text={currentQuestion.question_text || ''} />
              </div>

              {currentQuestion.question_image_url && (
                <div className="my-4">
                  <img 
                    src={currentQuestion.question_image_url} 
                    alt="Question"
                    className="rounded shadow-sm"
                    style={{ maxWidth: '100%', maxHeight: '420px', height: 'auto' }}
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
                <NumericalInput
                  value={numericalInput}
                  onChange={setNumericalInput}
                />
              )}
            </div>
            </MathRenderer>
          ) : (
            <div className="text-center text-gray-500 py-12">No questions available</div>
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200 flex-shrink-0">
          <div className="flex gap-2">
            <button
              onClick={handleMarkForReview}
              className="px-3 py-2 bg-white rounded hover:bg-blue-50 font-medium text-xs"
              style={{ border: '2px solid #5B86C5', color: '#5B86C5' }}
            >
              Mark for Review & Next
            </button>
            <button
              onClick={handleClearResponse}
              className="px-3 py-2 bg-white rounded hover:bg-gray-50 font-medium text-xs"
              style={{ border: '2px solid #757575', color: '#757575' }}
            >
              Clear Response
            </button>

            {!testConfig?.is_ranked && (
              <button
                onClick={handleResetTest}
                disabled={submitting}
                className="px-3 py-2 bg-white rounded hover:bg-red-50 font-medium text-xs disabled:opacity-50"
                style={{ border: '2px solid #C62828', color: '#C62828' }}
              >
                Reset Test
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleSaveAndNext}
              disabled={isLastQuestionOfLastSection()}
              className="px-3 py-2 text-white rounded font-medium disabled:opacity-50 text-xs"
              style={{ backgroundColor: '#5B86C5' }}
            >
              Save & Next
            </button>
            <button
              onClick={handleSubmitTest}
              disabled={submitting}
              className="px-3 py-2 text-white rounded font-medium disabled:opacity-50 text-xs"
              style={{ backgroundColor: '#2F5FA7' }}
            >
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-y-auto border-l h-screen" style={{ width: '300px', backgroundColor: '#EAF6FA', borderLeftColor: '#D0D0D0' }}>
        <div style={{ padding: '12px', fontFamily: '"Segoe UI", Arial, Helvetica, sans-serif' }}>
          
          <div className="p-3 bg-white rounded-lg shadow-sm" style={{ border: '1px solid #E0E0E0', marginBottom: '16px' }}>
            <div style={{ fontSize: '11px', color: '#666666', marginBottom: '4px' }}>
              Your photograph appears here
            </div>
            <div style={{ fontSize: '11px', color: '#1E88E5', cursor: 'pointer' }}>
              Profile
            </div>
          </div>

          <div className="mb-4">
            <div className="flex" style={{ gap: '12px', marginBottom: '6px' }}>
              <div className="flex items-center" style={{ gap: '6px' }}>
                <div 
                  className="flex items-center justify-center text-white font-bold"
                  style={{ 
                    width: '26px', 
                    height: '26px',
                    backgroundColor: '#3CB44B',
                    fontSize: '12px',
                    fontWeight: '700',
                    clipPath: 'polygon(0% 0%, 100% 0%, 100% 75%, 50% 100%, 0% 75%)',
                    borderRadius: '4px 4px 0 0'
                  }}
                >
                  {answeredCount}
                </div>
                <span style={{ fontSize: '11px', color: '#333333', fontWeight: '500' }}>Answered</span>
              </div>

              <div className="flex items-center" style={{ gap: '6px' }}>
                <div 
                  className="flex items-center justify-center text-white font-bold"
                  style={{ 
                    width: '26px', 
                    height: '26px',
                    backgroundColor: '#E4572E',
                    fontSize: '12px',
                    fontWeight: '700',
                    clipPath: 'polygon(0% 0%, 100% 0%, 100% 75%, 50% 100%, 0% 75%)',
                    borderRadius: '4px 4px 0 0'
                  }}
                >
                  {notAnsweredCount}
                </div>
                <span style={{ fontSize: '11px', color: '#333333', fontWeight: '500' }}>Not Answered</span>
              </div>
            </div>

            <div className="flex" style={{ gap: '12px', marginBottom: '6px' }}>
              <div className="flex items-center" style={{ gap: '6px' }}>
                <div 
                  className="flex items-center justify-center font-bold"
                  style={{ 
                    width: '26px', 
                    height: '26px',
                    backgroundColor: '#F2F2F2',
                    color: '#4A4A4A',
                    fontSize: '12px',
                    fontWeight: '700',
                    borderRadius: '4px',
                    border: '1px solid #BDBDBD'
                  }}
                >
                  {notVisitedCount}
                </div>
                <span style={{ fontSize: '11px', color: '#333333', fontWeight: '500' }}>Not Visited</span>
              </div>

              <div className="flex items-center" style={{ gap: '6px' }}>
                <div 
                  className="flex items-center justify-center text-white font-bold"
                  style={{ 
                    width: '26px', 
                    height: '26px',
                    backgroundColor: '#5A2CA0',
                    fontSize: '12px',
                    fontWeight: '700',
                    borderRadius: '50%'
                  }}
                >
                  {markedOnlyCount}
                </div>
                <span style={{ fontSize: '11px', color: '#333333', fontWeight: '500' }}>Marked for Review</span>
              </div>
            </div>

            <div className="flex items-center" style={{ gap: '6px' }}>
              <div 
                className="relative flex items-center justify-center text-white font-bold"
                style={{ 
                  width: '26px', 
                  height: '26px',
                  backgroundColor: '#5A2CA0',
                  fontSize: '12px',
                  fontWeight: '700',
                  borderRadius: '50%'
                }}
              >
                {answeredMarkedCount}
                <div 
                  className="absolute flex items-center justify-center rounded-full"
                  style={{
                    width: '10px',
                    height: '10px',
                    backgroundColor: '#00C853',
                    bottom: '1px',
                    right: '1px',
                    fontSize: '7px',
                    fontWeight: 'bold',
                    color: 'white'
                  }}
                >
                  ✓
                </div>
              </div>
              <div style={{ fontSize: '10px', color: '#333333', fontWeight: '500', lineHeight: '1.3' }}>
                Answered & Marked for Review
                <div style={{ fontSize: '9px', color: '#666666', fontWeight: '400' }}>
                  (will be considered for evaluation)
                </div>
              </div>
            </div>
          </div>

          {sections.length > 0 ? (
            <div 
              className="text-white font-bold"
              style={{ 
                backgroundColor: '#5B86C5',
                fontSize: '15px',
                fontWeight: '700',
                padding: '10px 12px',
                marginBottom: '8px',
                height: '36px',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              {sections[activeSection]?.section_name || 'Section'}
            </div>
          ) : (
            currentQuestion && (
              <div 
                className="text-white font-bold"
                style={{ 
                  backgroundColor: '#5B86C5',
                  fontSize: '15px',
                  fontWeight: '700',
                  padding: '10px 12px',
                  marginBottom: '8px',
                  height: '36px',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                {currentQuestion.subject || 'Subject'}
              </div>
            )
          )}

          <div 
            style={{ 
              fontSize: '13px', 
              fontWeight: '600', 
              color: '#222222',
              marginBottom: '8px'
            }}
          >
            Choose a Question
          </div>



          {/* ✅ MAIN FIX: Use getCurrentSectionQuestions instead of questions */}
          <div className="grid grid-cols-4" style={{ gap: '8px 8px', marginBottom: '16px' }}>
            {getCurrentSectionQuestions.map((question, sectionIndex) => {
              const globalIndex = questions.findIndex(q => q.id === question.id);
              const status = getQuestionStatus(question);
              const isAnsweredMarked = status === 'answered-marked';
              const isCurrentQuestion = currentQuestionIndex === globalIndex;

              let bgColor = '#F2F2F2';
              let textColor = '#4A4A4A';
              let useShield = false;
              
              if (status === 'answered') {
                bgColor = '#3CB44B';
                textColor = '#FFFFFF';
                useShield = true;
              } else if (status === 'not-answered') {
                bgColor = '#E4572E';
                textColor = '#FFFFFF';
                useShield = true;
              } else if (status === 'marked' || status === 'answered-marked') {
                bgColor = '#5A2CA0';
                textColor = '#FFFFFF';
                useShield = true;
              } else if (status === 'not-visited') {
                bgColor = '#F2F2F2';
                textColor = '#4A4A4A';
                useShield = false;
              }

              return (
                <button
                  key={question.id}
                  onClick={() => handleQuestionClick(globalIndex)}
                  className={`relative flex items-center justify-center font-bold transition-all hover:opacity-90 ${
                    isCurrentQuestion ? 'ring-2 ring-offset-1 ring-blue-500' : ''
                  }`}
                  style={{
                    width: '52px',
                    height: '52px',
                    fontSize: '16px',
                    fontWeight: '700',
                    borderRadius: '6px',
                    backgroundColor: bgColor,
                    color: textColor,
                    border: '1px solid #BDBDBD',
                    clipPath: useShield ? 'polygon(0% 0%, 100% 0%, 100% 75%, 50% 100%, 0% 75%)' : 'none'
                  }}
                >
                  {sectionIndex + 1}
                  {isAnsweredMarked && (
                    <div 
                      className="absolute flex items-center justify-center rounded-full"
                      style={{
                        width: '16px',
                        height: '16px',
                        backgroundColor: '#00C853',
                        bottom: '4px',
                        right: '4px',
                        fontSize: '10px',
                        fontWeight: 'bold',
                        color: 'white'
                      }}
                    >
                      ✓
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex justify-center">
            <button 
              onClick={() => {
                const palette = document.querySelector('[style*="width: 300px"]');
                if (palette) palette.scrollTop = 0;
              }}
              className="flex items-center justify-center text-white rounded-full transition-all shadow-md hover:opacity-90"
              style={{ 
                width: '40px', 
                height: '40px',
                backgroundColor: '#5B86C5'
              }}
            >
              <ChevronUp size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


// ✅ FIXED: QuestionOptions component with key prop to prevent blink
const QuestionOptions = memo(function QuestionOptions({ question, selectedAnswer, onSelect }) {
  const options = question.options || [];
  const multiple = question.question_type === 'multiple_correct';

  if (!options.length) {
    return <div className="text-red-500 text-sm py-2">No options available</div>;
  }

  return (
    <MathRenderer>
      <div className="space-y-3">
        {multiple && <p className="text-xs text-gray-500">One or more options may be correct. Select all that apply.</p>}
        {options.map((option) => {
          const checked = multiple ? (selectedAnswer || '').includes(option.option_label) : selectedAnswer === option.option_label;
          return (
            <label
              key={option.id}
              className={`flex items-start p-4 border-2 rounded-lg cursor-pointer transition-all ${
                checked
                  ? 'border-[#5B86C5] bg-[#EAF1FB]'
                  : 'border-gray-300 hover:border-gray-400 bg-white'
              }`}
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={`question-${question.id}`}
                checked={checked}
                onChange={() => onSelect(option.option_label)}
                className="mt-1 mr-3 w-4 h-4 cursor-pointer"
              />
              <div className="flex-1 legacy-light">
                <span className="font-bold mr-2" style={{ fontSize: '16px' }}>
                  {option.option_label}.
                </span>
                {option.option_text && (
                  <span style={{ fontSize: '16px', color: '#000000', display: 'inline-block', verticalAlign: 'top' }}>
                    <MathText text={option.option_text} />
                  </span>
                )}
                {option.option_image_url && (
                  <img 
                    src={option.option_image_url} 
                    alt={`Option ${option.option_label}`}
                    className="mt-2 rounded shadow-sm"
                    style={{ maxWidth: '300px', maxHeight: '200px', height: 'auto' }}
                    onError={(e) => e.target.style.display = 'none'}
                  />
                )}
              </div>
            </label>
          );
        })}
      </div>
    </MathRenderer>
  );
});

const NumericalInput = memo(function NumericalInput({ value, onChange }) {
  return (
    <div className="mt-4">
      <label className="block text-sm font-medium mb-2 text-gray-700">
Enter your numerical answer:
</label>
<input
type="text"
value={value}
onChange={(e) => onChange(e.target.value)}
placeholder="Type your answer"
className="px-4 py-2 border-2 border-gray-300 rounded focus:outline-none"
style={{ fontSize: '14px', width: '250px' }}
onFocus={(e) => e.target.style.borderColor = '#5B86C5'}
onBlur={(e) => e.target.style.borderColor = '#D0D0D0'}
/>
</div>
);
});

