'use client';
// LOCAL PREVIEW ONLY (NEXT_PUBLIC_DEMO=1): a fake Supabase client that serves the bundled
// JEE Advanced 2023 paper with made-up answers, so screens can be checked without a network.
// It is never used in the deployed site.
import paper from '@/data/papers/jee-advanced-2023-paper-1.json';

const CONTEST_ID = '20000000-0000-0000-0000-000000000001';
const ATTEMPT_ID = '30000000-0000-0000-0000-000000000001';
const USER = { id: '10000000-0000-0000-0000-000000000001', email: 'guest@example.com', user_metadata: { full_name: 'Guest' } };
const session = { user: USER, access_token: 'demo' };

const sectionName = Object.fromEntries(paper.sections.map(s => [s.key, s.name]));
const sectionInstr = Object.fromEntries(paper.sections.map(s => [s.key, s.instructions]));
const questions = paper.questions.map((q, i) => ({ ...q, id: `q-${String(i + 1).padStart(3, '0')}`, index: i + 1 }));

// Deterministic fake answers: mix of correct, partial, wrong and skipped.
function fakeAnswer(q, i) {
  const mode = i % 5;
  if (mode === 4) return { labels: [], num: null, is_correct: null, marks: 0 };
  if (q.question_type === 'integer' || q.question_type === 'numerical') {
    const right = String(q.answer_min ?? (q.accepted_values || [0])[0]);
    return mode === 2 ? { labels: [], num: '7', is_correct: false, marks: 0 } : { labels: [], num: right, is_correct: true, marks: q.positive_marks };
  }
  const correct = q.correct_labels || [];
  if (mode === 2) {
    const wrong = ['A', 'B', 'C', 'D'].find(l => !correct.includes(l)) || 'A';
    return { labels: [wrong], num: null, is_correct: false, marks: -q.negative_marks };
  }
  if (mode === 3 && q.question_type === 'multiple' && correct.length > 1) {
    return { labels: [correct[0]], num: null, is_correct: false, marks: 1 };
  }
  return { labels: correct, num: null, is_correct: true, marks: q.positive_marks };
}

const answers = questions.map(fakeAnswer);
const score = answers.reduce((n, a) => n + a.marks, 0);

const review = {
  attempt: {
    id: ATTEMPT_ID, title: paper.contest.title || 'JEE Advanced 2023 · Paper 1', contest_id: CONTEST_ID, practice_test_id: null,
    started_at: new Date(Date.now() - 3 * 3600e3).toISOString(), submitted_at: new Date().toISOString(),
    score, max_score: 180,
    correct: answers.filter(a => a.is_correct).length,
    partial: answers.filter(a => a.is_correct === false && a.marks > 0).length,
    incorrect: answers.filter(a => a.is_correct === false && a.marks <= 0).length,
    unattempted: answers.filter(a => a.is_correct === null).length,
    time_spent_seconds: 9840, is_ranked: false, contest_state: 'open', solutions_locked: false,
    rank: null, ranked_participants: null, percentile: null
  },
  questions: questions.map((q, i) => ({
    id: q.id, index: q.index, subject: q.subject, chapter: q.chapter, topic: q.topic, difficulty: q.difficulty,
    section: sectionName[q.section_key], type: q.question_type, text: q.text, image_url: q.image_url || null,
    positive_marks: q.positive_marks, negative_marks: q.negative_marks,
    options: (q.options || []).map(o => ({ label: o.label, text: o.text, image_url: o.image_url || null })),
    selected_labels: answers[i].labels, numerical_value: answers[i].num, time_spent_seconds: 60 + (i * 37) % 300,
    visits: 1 + (i % 3), marked: i % 7 === 0, marks: answers[i].marks, is_correct: answers[i].is_correct,
    correct_labels: q.correct_labels || null, answer_min: q.answer_min ?? null, answer_max: q.answer_max ?? null,
    accepted_values: q.accepted_values || null, solution_text: q.solution_text, solution_image_url: null, solution_video_url: null,
    others_attempted: 40, others_correct: 10 + (i * 7) % 30, others_avg_time: 120 + (i * 13) % 200
  }))
};

const paperRpc = {
  attempt: { id: ATTEMPT_ID, status: 'in_progress', title: review.attempt.title, contest_id: CONTEST_ID, practice_test_id: null,
    started_at: new Date().toISOString(), deadline_at: new Date(Date.now() + 3 * 3600e3).toISOString(),
    server_now: new Date().toISOString(), is_ranked: false },
  instructions: null,
  questions: questions.map(q => ({
    id: q.id, index: q.index, subject: q.subject, section: sectionName[q.section_key], section_instructions: sectionInstr[q.section_key],
    type: q.question_type, text: q.text, image_url: q.image_url || null, positive_marks: q.positive_marks,
    negative_marks: q.negative_marks, partial_marking: q.partial_marking,
    options: (q.options || []).map(o => ({ label: o.label, text: o.text, image_url: o.image_url || null })), response: null
  }))
};

const contests = [
  { id: CONTEST_ID, slug: 'jee-advanced-2023-paper-1', title: review.attempt.title, contest_number: 1,
    description: 'Full JEE Advanced 2023 Paper 1 under exam conditions.', exam_slug: 'jee-advanced', exam_name: 'JEE Advanced',
    exam_icon: '🎯', duration_minutes: 180, start_time: null, end_time: null, state: 'open', question_count: 51,
    total_marks: 180, subjects: ['Mathematics', 'Physics', 'Chemistry'], my_status: 'submitted', my_best_score: score, my_last_attempt: ATTEMPT_ID },
  { id: '20000000-0000-0000-0000-000000000002', slug: 'mock-1', title: 'Weekly Mock #1', contest_number: 2,
    description: 'Mixed practice paper.', exam_slug: 'jee-advanced', exam_name: 'JEE Advanced', exam_icon: '🎯',
    duration_minutes: 180, start_time: '2026-11-01T04:30:00Z', end_time: '2026-11-01T07:30:00Z', state: 'ended',
    question_count: 51, total_marks: 180, subjects: [], my_status: 'submitted', my_best_score: 92, my_last_attempt: ATTEMPT_ID }
];

const heat = {};
for (let i = 0; i < 60; i += 1) {
  const d = new Date(Date.now() - i * 86400e3).toLocaleDateString('en-CA');
  heat[d] = (i * 7) % 5 === 0 ? 0 : (i * 3) % 9;
}

const rpcs = {
  my_dashboard: () => ({
    xp: 1240, league: 'Gold', league_progress: 62, streak: 4, tests_taken: 3, questions_attempted: 140, accuracy: 61, heatmap: heat,
    subjects: [{ subject: 'Mathematics', attempted: 50, correct: 31, accuracy: 62 }, { subject: 'Physics', attempted: 45, correct: 30, accuracy: 67 }, { subject: 'Chemistry', attempted: 45, correct: 24, accuracy: 53 }],
    difficulties: [], weak_chapters: [{ subject: 'Chemistry', chapter: 'Haloalkanes', attempted: 6, accuracy: 17 }, { subject: 'Physics', chapter: 'Optics', attempted: 8, accuracy: 38 }, { subject: 'Mathematics', chapter: 'Probability', attempted: 5, accuracy: 40 }],
    recent: []
  }),
  list_contests: () => contests,
  contest_participants: () => [{ contest_id: CONTEST_ID, participants: 41 }],
  get_attempt_review: () => review,
  get_attempt_paper: () => paperRpc,
  start_contest_attempt: () => ATTEMPT_ID,
  start_practice_attempt: () => ATTEMPT_ID,
  save_response: () => null,
  submit_attempt: () => null,
  contest_standings: () => [
    { rank: 1, username: 'aarav', full_name: 'Aarav S', score: 150, max_score: 180, correct: 38, partial: 3, incorrect: 4, unattempted: 6, time_spent_seconds: 10400, is_me: false },
    { rank: 2, username: 'guest', full_name: 'Guest', score, max_score: 180, correct: review.attempt.correct, partial: review.attempt.partial, incorrect: review.attempt.incorrect, unattempted: review.attempt.unattempted, time_spent_seconds: 9840, is_me: true },
    { rank: 3, username: 'sneha', full_name: 'Sneha M', score: 77, max_score: 180, correct: 20, partial: 2, incorrect: 12, unattempted: 17, time_spent_seconds: 10700, is_me: false }
  ],
  practice_filters_v2: () => ({ total: 51, subjects: ['Chemistry', 'Mathematics', 'Physics'],
    chapters: questions.map(q => ({ subject: q.subject, chapter: q.chapter })), topics: questions.map(q => ({ chapter: q.chapter, topic: q.topic })),
    sources: ['JEE Advanced 2023 Paper 1'], tags: ['jee-advanced', '2023'] }),
  my_practice_progress: () => ({
    tests: [{ id: ATTEMPT_ID, test_id: 'p1', test_number: 1, test_name: 'Physics drill', created_at: new Date().toISOString(), total_questions: 20,
      correct_answers: 12, incorrect_answers: 5, unattempted: 3, score: 40, max_score: 72, time_spent_seconds: 2400,
      filters: { subjects: ['Physics'], chapters: [], topics: [], sources: [], tags: [], difficulties: [], types: [] }, duration_minutes: 60 }],
    subjects: [{ subject: 'Physics', solved: 17, correct: 12, incorrect: 5, unattempted: 3 }],
    difficulties: { medium: { solved: 10, correct: 7, incorrect: 3, unattempted: 1 }, easy: { solved: 7, correct: 5, incorrect: 2, unattempted: 2 } }
  }),
  create_practice_test_v2: () => 'p1',
  email_for_login: () => null,
  is_admin: () => false
};

function query(rows) {
  const q = {
    select: () => q, order: () => q, eq: () => q, in: () => q, limit: () => q, not: () => q,
    update: () => q, insert: () => q, maybeSingle: () => Promise.resolve({ data: rows[0] || null, error: null }),
    single: () => Promise.resolve({ data: rows[0] || null, error: null }),
    then: (res, rej) => Promise.resolve({ data: rows, error: null }).then(res, rej)
  };
  return q;
}

export const demoClient = {
  auth: {
    getUser: async () => ({ data: { user: USER }, error: null }),
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signInAnonymously: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ error: null }),
  },
  rpc: async (name, args) => {
    const fn = rpcs[name];
    if (!fn) return { data: null, error: { message: `demo: no rpc ${name}` } };
    return { data: fn(args), error: null };
  },
  from: (table) => query(table === 'exams' ? [{ id: 'e1', name: 'JEE Advanced' }] : table === 'profiles' ? [{ id: USER.id, username: 'guest', full_name: 'Guest', avatar_url: null }] : []),
};
