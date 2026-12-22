'use client';
// Loads one finished attempt from the server (get_attempt_review) and reshapes it into the
// rows the original analysis and solution screens were written for. Correctness and marks
// come from the server; nothing is re-scored in the browser.
import { supabase } from '@/legacy/supabase';

const TYPE_MAP = { single: 'mcq', multiple: 'multiple_correct', integer: 'numerical', numerical: 'numerical' };

function correctAnswerText(q) {
  if (q.accepted_values && q.accepted_values.length) return q.accepted_values.join(' or ');
  if (q.answer_min === null || q.answer_min === undefined) return null;
  if (q.answer_max === null || q.answer_max === undefined || Number(q.answer_max) === Number(q.answer_min)) return String(q.answer_min);
  return `${q.answer_min} to ${q.answer_max}`;
}

export async function loadAttempt(attemptId) {
  const { data: review, error } = await supabase.rpc('get_attempt_review', { p_attempt: attemptId });
  if (error) throw error;

  const a = review.attempt;
  const sectionsMap = {};
  const sections = [];
  const questions = [];
  const options = [];
  const solutions = [];
  const responses = [];
  const correctAnswersMap = {};

  review.questions.forEach((q) => {
    const name = q.section || q.subject || 'Questions';
    let sec = Object.values(sectionsMap).find((s) => s.section_name === name);
    if (!sec) {
      sec = { id: `sec-${sections.length + 1}`, section_name: name, section_order: sections.length, questions: [] };
      sectionsMap[sec.id] = sec;
      sections.push(sec);
    }

    const question = {
      id: q.id,
      question_text: q.text,
      question_image_url: q.image_url,
      question_type: TYPE_MAP[q.type] || 'mcq',
      server_type: q.type,
      subject: q.subject,
      chapter: q.chapter,
      topic: q.topic,
      difficulty: q.difficulty,
      positive_marks: Number(q.positive_marks),
      negative_marks: -Number(q.negative_marks || 0),
      contest_section_id: sec.id,
      numerical_answer: correctAnswerText(q),
      others_attempted: q.others_attempted,
      others_correct: q.others_correct,
      others_avg_time: q.others_avg_time
    };
    sec.questions.push(question);
    questions.push(question);

    const correct = q.correct_labels || [];
    if (correct.length) correctAnswersMap[q.id] = correct;
    (q.options || []).forEach((o, i) => {
      options.push({
        id: `${q.id}-${o.label}`,
        question_id: q.id,
        option_label: o.label,
        option_text: o.text,
        option_image_url: o.image_url,
        option_order: i + 1,
        is_correct: correct.includes(o.label)
      });
    });

    if (q.solution_text || q.solution_image_url || q.solution_video_url) {
      solutions.push({
        question_id: q.id,
        solution_text: q.solution_text,
        solution_image_url: q.solution_image_url,
        solution_video_url: q.solution_video_url
      });
    }

    const labels = (q.selected_labels || []).slice().sort().join('');
    const answered = q.is_correct !== null;
    responses.push({
      question_id: q.id,
      is_answered: answered,
      is_attempted: answered,
      is_marked_for_review: Boolean(q.marked),
      selected_option_label: labels || null,
      final_selected_option_label: labels || null,
      numerical_answer: q.numerical_value,
      final_numerical_answer: q.numerical_value,
      time_spent_seconds: q.time_spent_seconds || 0,
      marks_obtained: Number(q.marks || 0),
      is_correct: q.is_correct === true,
      is_partial: q.is_correct === false && Number(q.marks || 0) > 0,
      visit_number: 1,
      total_visits: q.visits || 1
    });
  });

  return { review, attempt: a, sections, sectionsMap, questions, options, solutions, responses, correctAnswersMap };
}

// Standings for a paper: each student's first finished attempt, best first.
export async function loadStandings(contestId) {
  const { data, error } = await supabase.rpc('contest_standings', { p_contest: contestId });
  if (error) throw error;
  return data || [];
}
