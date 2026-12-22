-- EduNext v2 schema.
--
-- Security model
--   * Answer keys live in question_keys, which no client can read. Scoring, reviews and
--     leaderboards go through SECURITY DEFINER functions that check who is asking.
--   * Every attempt has a server-side deadline; responses after it are rejected.
--   * Admins are rows in public.admins (granted with SQL only), checked by is_admin().

-- ---------------------------------------------------------------------------------------------
-- Profiles and admins
-- ---------------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null check (username ~ '^[a-zA-Z0-9_.]{3,24}$'),
  full_name text not null default '' check (char_length(full_name) <= 80),
  avatar_url text,
  target_exam text,
  created_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- New user -> profile with a unique username derived from metadata or email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'username', split_part(coalesce(new.email, 'user'), '@', 1)),
    '[^a-zA-Z0-9_.]', '', 'g'));
  if char_length(base) < 3 then base := base || 'user'; end if;
  base := left(base, 18);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := base || n::text;
  end loop;
  insert into public.profiles (id, username, full_name, avatar_url)
  values (
    new.id,
    candidate,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 80),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- Content: exams, contests (papers), sections, questions
-- ---------------------------------------------------------------------------------------------
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  description text not null default '',
  icon text not null default '📘',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.contests (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete restrict,
  slug text unique not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  title text not null,
  contest_number int,
  description text not null default '',
  instructions text not null default '',
  duration_minutes int not null check (duration_minutes between 1 and 600),
  -- Live window. Both null = an always-open paper (past papers, mocks).
  start_time timestamptz,
  end_time timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_time is null or start_time is null or end_time > start_time)
);

create table public.contest_sections (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests (id) on delete cascade,
  name text not null,
  subject text not null,
  section_order int not null default 0,
  instructions text not null default ''
);

create type public.question_type as enum ('single', 'multiple', 'integer', 'numerical');
create type public.difficulty as enum ('easy', 'medium', 'hard');

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid references public.contests (id) on delete cascade,
  section_id uuid references public.contest_sections (id) on delete set null,
  question_number int,
  subject text not null,
  chapter text not null default '',
  topic text not null default '',
  difficulty public.difficulty not null default 'medium',
  question_type public.question_type not null,
  text text not null,                -- Markdown with $...$ / $$...$$ LaTeX
  image_url text,
  positive_marks numeric not null default 4 check (positive_marks > 0),
  negative_marks numeric not null default 0 check (negative_marks >= 0),
  partial_marking boolean not null default false,  -- JEE Advanced multi-correct scheme
  source text not null default '',
  tags text[] not null default '{}',
  -- 'public': usable in practice any time; 'contest': only inside its contest until it ends.
  visibility text not null default 'contest' check (visibility in ('public', 'contest', 'draft')),
  created_at timestamptz not null default now()
);
create index on public.questions (contest_id, question_number);
create index on public.questions (subject, chapter);

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  label text not null check (label ~ '^[A-H]$'),
  text text not null default '',
  image_url text,
  unique (question_id, label)
);

-- Never readable by clients (no SELECT policy except admins).
create table public.question_keys (
  question_id uuid primary key references public.questions (id) on delete cascade,
  correct_labels text[] not null default '{}',
  answer_min numeric,   -- integer / numerical: accepted range [answer_min, answer_max]
  answer_max numeric,
  check (answer_min is null or answer_max is null or answer_max >= answer_min)
);

create table public.question_solutions (
  question_id uuid primary key references public.questions (id) on delete cascade,
  solution_text text not null default '',
  solution_image_url text,
  solution_video_url text
);

-- ---------------------------------------------------------------------------------------------
-- Practice tests, attempts, responses
-- ---------------------------------------------------------------------------------------------
create table public.practice_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  filters jsonb not null default '{}',
  question_ids uuid[] not null,
  duration_minutes int not null check (duration_minutes between 1 and 600),
  created_at timestamptz not null default now()
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  contest_id uuid references public.contests (id) on delete cascade,
  practice_test_id uuid references public.practice_tests (id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  is_ranked boolean not null default false,  -- first attempt made during the live window
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  score numeric,
  max_score numeric,
  correct int,
  partial int,
  incorrect int,
  unattempted int,
  time_spent_seconds int,
  check ((contest_id is null) <> (practice_test_id is null))
);
create index on public.attempts (user_id, started_at desc);
create index on public.attempts (contest_id, status, is_ranked);

create table public.responses (
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  selected_labels text[] not null default '{}',
  numerical_value text,
  status text not null default 'not_answered'
    check (status in ('not_answered', 'answered', 'marked', 'answered_marked')),
  time_spent_seconds int not null default 0 check (time_spent_seconds >= 0),
  visits int not null default 0,
  is_correct boolean,
  marks numeric,
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  calls int not null default 0,
  primary key (user_id, day)
);

-- ---------------------------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.exams enable row level security;
alter table public.contests enable row level security;
alter table public.contest_sections enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.question_keys enable row level security;
alter table public.question_solutions enable row level security;
alter table public.practice_tests enable row level security;
alter table public.attempts enable row level security;
alter table public.responses enable row level security;
alter table public.ai_usage enable row level security;

-- Profiles: anyone signed in may see usernames (leaderboards); you may edit only yours.
create policy "profiles readable by signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "admins see admins" on public.admins
  for select to authenticated using ((select public.is_admin()));

-- Catalogue: published content is public, admins see and edit everything.
create policy "active exams are public" on public.exams
  for select using (is_active or (select public.is_admin()));
create policy "admins manage exams" on public.exams
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "published contests are public" on public.contests
  for select using (is_published or (select public.is_admin()));
create policy "admins manage contests" on public.contests
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "sections of published contests are public" on public.contest_sections
  for select using (
    (select public.is_admin())
    or exists (select 1 from public.contests c where c.id = contest_id and c.is_published));
create policy "admins manage sections" on public.contest_sections
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Question text is only served through get_attempt_questions / review functions, so that a
-- live contest's questions cannot be read before it starts. Admins can read directly.
create policy "admins manage questions" on public.questions
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins manage options" on public.question_options
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins manage keys" on public.question_keys
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins manage solutions" on public.question_solutions
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "own practice tests" on public.practice_tests
  for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own practice tests" on public.practice_tests
  for delete to authenticated using (user_id = (select auth.uid()));

-- Attempts and responses: read your own; all writes go through functions.
create policy "own attempts" on public.attempts
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "own responses" on public.responses
  for select to authenticated using (
    exists (select 1 from public.attempts a where a.id = attempt_id
            and (a.user_id = (select auth.uid()) or (select public.is_admin()))));

create policy "own ai usage" on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()));

-- Storage bucket for question images: public read, admin write.
insert into storage.buckets (id, name, public)
values ('question-images', 'question-images', true)
on conflict (id) do nothing;

create policy "admins upload question images" on storage.objects
  for insert to authenticated with check (bucket_id = 'question-images' and (select public.is_admin()));
create policy "admins update question images" on storage.objects
  for update to authenticated using (bucket_id = 'question-images' and (select public.is_admin()));
create policy "admins delete question images" on storage.objects
  for delete to authenticated using (bucket_id = 'question-images' and (select public.is_admin()));
