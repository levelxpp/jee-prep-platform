# JEEGPT · OnlyAdvanced

**Live site:** [jeegpt.vercel.app](https://jeegpt.vercel.app)

A JEE Advanced preparation platform: timed mock tests on real past papers, JEE Advanced partial marking, detailed analysis, live leaderboards, custom practice and AI practice.

Built with **Next.js 16 (App Router)**, **Supabase** (Postgres, Auth, Storage, row level security) and **Gemini** for the optional AI features.

## Features

| Area | What it does |
|---|---|
| **Exam interface** | NTA-style screen: subject tabs, question palette with the five JEE states, mark for review, clear response, on-screen numeric keypad, full screen, tab-switch warning. Answers auto-save with retry when the network drops. |
| **Server-side timer** | The deadline lives in the database. Answers after it are rejected and the paper auto-submits. Refreshing or changing the clock does not add time. |
| **Exact marking** | Single correct, multiple correct with JEE Advanced partial marking (+4/+3/+2/+1/−2), integer and numerical answers, value ranges and several accepted answers. |
| **Analysis** | Score, rank and percentile; subject, chapter and difficulty breakdowns; accuracy radar; time per question; question-by-question review with solutions and "% of students who got it". |
| **AI mentor** | A Gemini-written review of each attempt and AI-generated practice questions (per-user daily quota). |
| **Contests** | Scheduled live contests (ranked, keys hidden until the end, live leaderboard) and always-open papers. Late attempts count as practice. |
| **Practice builder** | Timed tests from the question pool by subject, chapter, difficulty and type. |
| **Dashboard** | League and XP, daily streak, activity heatmap, subject accuracy, weakest chapters, score trend. |
| **Admin panel** | Exams, contests (schedule and publish), sections, a question editor with live LaTeX preview and image upload, and one-click import of whole papers from JSON. |
| **Content** | JEE Advanced 2023 Paper 1 (all 51 questions with figures, the final answer key and solution notes) ships as an importable paper. |

## Security model

The browser only ever has the public (publishable) Supabase key, so the database protects itself:

- **Row level security on every table.** Students can read only their own attempts and responses. Only admins (rows in `public.admins`) can write content.
- **Answer keys never reach the browser.** They are in `question_keys`, which has no student read policy. Questions of a contest are served only through `get_attempt_paper()` after the contest starts.
- **Scoring happens in Postgres.** `submit_attempt()` scores with `score_answer()`; clients cannot insert or update attempts or responses directly. `save_response()` checks ownership, the deadline, that the question belongs to the attempt and that options are valid.
- **No answer sharing during live contests.** Reviews hide keys and solutions until the contest ends.
- **AI keys stay on the server.** `GEMINI_API_KEY` is only read in route handlers, and each user gets a daily quota stored in the database.
- **Safe rendering.** Question text is Markdown plus KaTeX with raw HTML disabled; redirects after sign-in accept only same-site paths.

Supabase's security advisor flags the `SECURITY DEFINER` functions as callable by signed-in users. That is intended: they are the API, and each one checks `auth.uid()` itself.

## Project structure

```
src/app/                 pages (App Router)
  (auth)/                login, signup, forgot password
  (app)/                 dashboard, contests, results, leaderboard, practice, ai-practice, history, profile, admin
  attempt/[id]/          the exam screen (full screen, no navigation)
  api/ai/                Gemini routes (insights, questions)
  auth/callback/         email links and Google OAuth
src/components/          UI, exam, results and admin components
src/data/papers/         importable papers (JSON)
src/proxy.ts             session refresh + redirect for signed-out users
supabase/migrations/     schema, RLS and the exam engine (SQL)
supabase/tests/          engine tests (run on a local Postgres)
scripts/paper-seed/      how the JEE Advanced 2023 paper was transcribed and its figures cropped
public/questions/        question figures
```

## Running locally

```bash
npm install
cp .env.example .env.local     # fill in your Supabase URL and publishable key
npm run dev
```

## Deploying (Supabase + Vercel)

1. **Supabase**: create a project and run the files in `supabase/migrations/` in order in the SQL editor (the hosted project for this repo already has them).
2. **Auth settings** (Supabase dashboard → Authentication):
   - URL configuration: set *Site URL* to your Vercel URL and add `https://YOUR-APP.vercel.app/auth/callback` to *Redirect URLs*.
   - Email: Supabase's built-in mailer sends only a few emails per hour. For a demo, turn off *Confirm email*, or connect your own SMTP.
   - Google sign-in (optional): enable the Google provider with your Google OAuth client ID and secret.
3. **Vercel**: import the GitHub repo and add the environment variables from `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and optionally `GEMINI_API_KEY`). Deploy.
4. **Make yourself admin**: sign up on the site, then run in the SQL editor:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
   ```
5. Open **Admin → Import** and import *JEE Advanced 2023 · Paper 1*.

## Testing the database engine

The SQL tests run against a plain Postgres with a small stand-in for Supabase's `auth` schema:

```bash
createdb edunext_test
psql -d edunext_test -f supabase/tests/local_stub.sql
for f in supabase/migrations/*.sql; do psql -d edunext_test -f "$f"; done
psql -d edunext_test -f supabase/tests/engine_test.sql      # prints ALL ENGINE TESTS PASSED
```

They cover the marking rules, RLS (students cannot read keys, questions or other students' attempts), deadlines, live-contest key locking, ranking, practice pools, the dashboard and the AI quota.

## Credits

JEE Advanced 2023 questions are from the official paper published by IIT Guwahati at jeeadv.ac.in and are included for practice.
