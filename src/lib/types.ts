export type QuestionType = "single" | "multiple" | "integer" | "numerical";
export type ContestState = "open" | "upcoming" | "live" | "ended";

export interface ContestSummary {
  id: string;
  slug: string;
  title: string;
  contest_number: number | null;
  description: string;
  exam_slug: string;
  exam_name: string;
  exam_icon: string;
  duration_minutes: number;
  start_time: string | null;
  end_time: string | null;
  state: ContestState;
  question_count: number;
  total_marks: number;
  subjects: string[];
  my_status: "in_progress" | "submitted" | null;
  my_best_score: number | null;
  my_last_attempt: string | null;
}

export interface Option {
  label: string;
  text: string;
  image_url: string | null;
}

export interface PaperQuestion {
  id: string;
  index: number;
  subject: string;
  section: string | null;
  section_instructions: string | null;
  type: QuestionType;
  text: string;
  image_url: string | null;
  positive_marks: number;
  negative_marks: number;
  partial_marking: boolean;
  options: Option[];
  response: {
    selected_labels: string[];
    numerical_value: string | null;
    status: ResponseStatus;
    time_spent_seconds: number;
  } | null;
}

export type ResponseStatus = "not_answered" | "answered" | "marked" | "answered_marked";

export interface Paper {
  attempt: {
    id: string;
    status: "in_progress" | "submitted";
    title: string;
    contest_id: string | null;
    practice_test_id: string | null;
    started_at: string;
    deadline_at: string;
    server_now: string;
    is_ranked: boolean;
  };
  instructions: string | null;
  questions: PaperQuestion[];
}

export interface ReviewQuestion {
  id: string;
  index: number;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  section: string | null;
  type: QuestionType;
  text: string;
  image_url: string | null;
  positive_marks: number;
  negative_marks: number;
  options: Option[];
  selected_labels: string[];
  numerical_value: string | null;
  time_spent_seconds: number;
  visits: number;
  marked: boolean;
  marks: number | null;
  is_correct: boolean | null;
  correct_labels: string[] | null;
  answer_min: number | null;
  answer_max: number | null;
  accepted_values?: number[] | null;
  solution_text: string | null;
  solution_image_url: string | null;
  solution_video_url: string | null;
  others_attempted: number;
  others_correct: number;
  others_avg_time: number | null;
}

export interface Review {
  attempt: {
    id: string;
    title: string;
    contest_id: string | null;
    practice_test_id: string | null;
    started_at: string;
    submitted_at: string;
    score: number;
    max_score: number;
    correct: number;
    partial: number;
    incorrect: number;
    unattempted: number;
    time_spent_seconds: number;
    is_ranked: boolean;
    contest_state: ContestState;
    solutions_locked: boolean;
    rank: number | null;
    ranked_participants: number | null;
    percentile: number | null;
  };
  questions: ReviewQuestion[];
}

export interface Dashboard {
  xp: number;
  league: string;
  league_progress: number;
  streak: number;
  tests_taken: number;
  questions_attempted: number;
  accuracy: number | null;
  heatmap: Record<string, number>;
  subjects: { subject: string; attempted: number; correct: number; accuracy: number | null }[];
  difficulties: { difficulty: string; attempted: number; correct: number; accuracy: number | null }[];
  weak_chapters: { subject: string; chapter: string; attempted: number; accuracy: number | null }[];
  recent: {
    id: string;
    status: "in_progress" | "submitted";
    started_at: string;
    title: string;
    kind: "contest" | "practice";
    score: number | null;
    max_score: number | null;
    is_ranked: boolean;
    deadline_at: string;
    contest_id: string | null;
    practice_test_id: string | null;
  }[];
}
