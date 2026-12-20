# SIR AIMAN LMS

Mobile-first learning management app for Sir Aiman's mathematics classes (Kolej Matrikulasi Kedah, 2026/2027 Sem 2).

**Stack:** Next.js 15 (App Router, Server Actions) · Neon Postgres · Google Drive (file storage) · Vercel · Tailwind v4

## Features
- **Students database** – classes F3T1, H7T5, J1T2; SPM/DM grades; search, filter, add/edit, CSV import/export
- **Student database (intervention)** – Admin → Student database (`app/admin/database`, logic in `lib/studentDb.ts`): one row per student with background grades, latest semester results from `student_results` (read with `to_jsonb`, so extra columns such as trial and PSPM show when present; labels from `lib/semLabels.ts`), this semester's assessment and task average %, tasks submitted/late/missing, CP and rule-based flags (`FLAG_RULES`). One column per task and per assessment (`itemCells`/`Cell` in `lib/studentDb.ts`: mark %, points, sent, missing, open, pending, N/A via `reaches()` targeting; sort key `i:t<id>` / `i:a<id>`; CSV has the same columns). Every column sortable (`SORTS`), table in `components/DbTable.tsx` (own scroll box, frozen header + Student column, show/hide columns saved in localStorage `lms-db-hidden-cols`), filterable, CSV export (`/api/export?type=database`). Lecturer-set intervention tags per student: PKA (Booster / Aim A / CoMath) and Zone 1.0–3.0 (Blue / Green / Yellow / Red) in `students.pka`, `zone1`–`zone3`, options in `lib/tags.ts`, saved by `saveStudentTag` from dropdowns (`components/TagSelect.tsx`). Students see their own SM015 grade, PKA and zones in the My status card on Home and My info (`components/MyStatus.tsx`, `myStatus` in `lib/queries.ts`). Each student's record page (`/admin/database/[id]`) adds per-item marks with class averages, CP by source, absence reports and private intervention notes (`students.notes`). Admin only; no schema change.
- **Announcements** – per class or all, pinning
- **Learning plan** – weekly topics with status (planned / ongoing / done)
- **Three categories of student work** – **Assessment**, **Task** and **CP** (class points), each with its own leaderboard (Admin → Analysis tabs, student Performance page, Gradebook switch). `lib/work.ts` holds the categories.
- **Tasks & submission** – mini tasks, zone tasks, ole-ole and others (`assignments.category = 'task'`; types in `TASK_KINDS`, `lib/work.ts`, icons in `KIND`, `components/ui.tsx`; the type is a label only); upload to Drive or paste a link; resubmit until marked. **Closing time and CP rules** (`assignments.cp_rules`, `lib/cp.ts`): rules 2 (Mini Task 2 onward, and the default for new tasks) closes submission 30 min after the deadline (`CP2.closeMin`; `lib/submit.ts` refuses submit and resubmit after it, checked again on the insert), late within those 30 min −20, no submission −50 (`CP2.none`); the student sees "Late · N min to close", then "Closed" / "Submission closed". Rules 1 (older tasks) never closes: late ≤1 day −20, not submitted or >1 day late −30. Both: first 5 on time per class +20. **Targeting** (`lib/target.ts`): besides class (`class_code`, NULL = all classes) a task can filter by zone and PKA (`assignments.target_zone1`–`target_zone3`, `target_pka`, NULL = any) against the student's `students.zone1`–`zone3`, `pka`; `REACH_SQL(a, s)` is the one condition used everywhere a task meets students (student task list and page, submit, file and protected-view access, CP in `lib/cp.ts`, roster, CSV, student database counts; Gradebook shows n/a via `reaches`). A student with no value for a filtered tag is not reached. Admin rosters also keep anyone who already has a submission. The New task form (`components/AssignmentForm.tsx`) has no Category switch: Tasks → New makes a task, Assessments → New → In the app (`/admin/assignments/new?cat=assessment`) makes an in-app assessment; targeting is tasks only. **Assessments give no CP** (positive or negative): `lib/cp.ts` leaves `category = 'assessment'` out of the automatic lines and has no marks-only lines (old `assessment_marks.sub_status` values are ignored; the mark sheet no longer sets them). CP breakdowns show Tasks, Class and Added only.
- **Assessments** – types AMAT, UPS, Individual assignment, Group assignment, Ultimate Spark, Others (`ASSESSMENT_KINDS`, `lib/work.ts`; "Group assignment" turns on group marking in `MarkSheet`), each in one of two modes chosen at Admin → Assessments → New: **in the app** (a row in `assignments` with `category = 'assessment'`: same submission, closing time, scheme, marking and return as a task but no CP; students see it under Tasks → Assessments) or **marks only** (`assessments` + `assessment_marks`: the lecturer keys in or pastes marks out of `max_mark`; the mark sheet shows each saved mark's % and students see `% · mark/max` on Performance; a blank mark (no row or `mark` NULL) shows as Pending / "– Pending" and counts in no average). Leaderboards combine both modes (`lib/analysis.ts` `markedRows(_, 'assessment')`, items keyed `t<id>` / `a<id>`). A marks-only assessment can be a **points** item (`assessments.scale = 'points'`, e.g. PSPM NG 0–4 with its grade in `assessment_marks.label`): shown as "A- · 3.67", ranked by value when picked, left out of every overall average % (`isPoints` in `lib/stats.ts`).
- **Semester results** – past semesters' official results in `student_results` (one row per student per semester: `course`, `trial_mark`, `trial_grade` (from the mark, `gradeOf`), `pspm_grade`, `pspm_ng`, `gabungan`, `pngs`). Shown everywhere with labels named after the course (`lib/semLabels.ts`): "SM015 TRIAL", "SM015" (grade and NG), "GRED ALL SEM 1" (the Gabungan PSPM), "PNGS 1". The Students list shows the last semester's course grade. Lecturer edits them on the student's page; the student sees them on My info. Assessments and leaderboards hold the current semester only.
- **Mark & return** – per-student mark + feedback, bulk return, paper submissions, CSV export
- **Mark with Claude** – after the deadline, Claude drafts a mark and feedback for every unmarked submission against the marking scheme (tasks and in-app assessments); the lecturer checks each draft before Return
- **Gradebook** – class × item matrix with averages, Assessments / Tasks switch
- **Attendance** – P / L / A / E per session with history
- **Resources** – notes, slides, past papers, videos
- **Class Clash** – live class games on the projector, played on students' phones; no realtime service (screens poll `/api/arena`). Three modes: **Quiz** (speed scoring, live leaderboard, CP for the top 3), **Tarik Tali** (two random teams answer the same quiz questions; each reveal moves the rope by the difference in average points per member, last question double, win at the line or ahead at the end; a tie goes to a **champion duel** (one chosen player per team, sudden-death question, right beats wrong, then faster); CP +15 winners / +5 others; `lib/tug.ts`, `components/Tug.tsx`) and **Bridge Builder** (team race: each problem's working steps + wrong steps are dealt as cards across a team's phones; right step = plank, wrong/too early = crack, 3 cracks = collapse; first team to N bridges wins; CP per team place, default 30/15/8/4; aim for 12–14 cards per bridge so a team of 6 gets 2+ cards each). A fourth mode, **Reward Showdown** (`mode = 'showdown'`, `lib/showdown.ts`, `components/Showdown.tsx`), is started from Rewards → **Settle tie** when students share #1 in a class: only the tied students answer, wrong (or slowest if all right) is out, the last one standing is saved as the class's only winner (`reward_dates.winners[cls].settled`). Quiz bank and Bridge bank with a review workflow (waiting review / approved / draft / rejected; only approved items are used) and a difficulty level on every item (easy / medium / hard, `level` column, default medium; `lib/levels.ts`). Game setup picks a level (mix / easy / medium / hard / easy + medium / medium + hard, saved in `arena_rooms.level`; the Tarik Tali duel keeps to it). The add/edit forms fold away (`Collapsible` in `components/ArenaForms.tsx`). Math with $...$ (KaTeX)
- **Navigation** – side menu on desktop; phone bottom bar from `components/nav.ts` (`mobileNav`: lecturer = Dashboard, Tasks, Assessments, Lesson plan, Analysis; students = first 4 items) plus More for the rest (`moreNav`)
- **Guide (Panduan)** – `/guide` for students, `/admin/guide` for the lecturer (`components/Guide.tsx`). **Update it whenever a feature changes.**
- **Student portal** – home, tasks, plan, marks, attendance, PIN change, Class Clash

## Class Clash
How to run a game is in the in-app Guide (`components/Guide.tsx`). Code: `lib/arena.ts` (tables, created on first use, plus the one-time Chapter 2 starter set from `lib/arenaSeed.ts`, loaded as *waiting review* in the DM025 app only), `lib/bridge.ts` (Bridge Builder rules), `app/api/arena/route.ts` (polling API), `components/ArenaHost.tsx`, `ArenaPlay.tsx`, `Bridge.tsx`, `Showdown.tsx`, `lib/showdown.ts` (reward tie-break).

## Login
- Lecturer: password in `ADMIN_PASSWORD`
- Student: matric number + PIN (default = last 4 digits of matric)

## Environment
See `.env.example`. Schema is in `db/schema.sql`.

## Google Drive (optional)
Create an OAuth Web client (scope `drive.file`), redirect URI `https://<app>/api/google/callback`, set
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL`, then Admin → Settings → Connect Google Drive.

## Mark with Claude (optional)
Set `ANTHROPIC_API_KEY` in Vercel (an Anthropic API key from console.anthropic.com; usage is billed to that account).
Optional `ANTHROPIC_MODEL` (default `claude-opus-5-5`). Without the key the task page shows a notice instead of the button.
Needs Google Drive connected (submissions and the scheme are read from Drive). One request per submission
(`app/api/ai-mark/[aid]/route.ts`, logic in `lib/aiMark.ts`), three at a time from the browser (`components/AiMarkButton.tsx`).
Sent to Claude: the marking scheme, the task's attachment (question paper) if it is a Drive file, the student's file, the task title
and full mark. No student name, matric number or note. Results go into `submissions.mark` / `feedback` with
`ai_status = 'draft'` and Claude's per-question breakdown in `ai_detail`; saving or returning in the marker sets `checked`.
Works with PDFs, JPG/PNG photos and Google Drive/Docs links the lecturer's Drive can open; other links are left for manual marking.

## Running a second app (e.g. MADAM ZAHIRAH LMS)
The same code runs as several apps. Each app is its own Vercel project with its own Neon database,
admin password and Google Drive connection; only the `NEXT_PUBLIC_*` branding variables differ
(see `.env.example`). `NEXT_PUBLIC_THEME=pink` gives the pink & black theme, and
`NEXT_PUBLIC_LOGO_DIR=brand-zahirah` uses the logo set in `public/brand-zahirah/`.
Fixes pushed to `main` reach every app on its next deploy.
