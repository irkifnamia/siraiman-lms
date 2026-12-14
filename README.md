# SIR AIMAN LMS

Mobile-first learning management app for Sir Aiman's mathematics classes (Kolej Matrikulasi Kedah, 2026/2027 Sem 2).

**Stack:** Next.js 15 (App Router, Server Actions) · Neon Postgres · Google Drive (file storage) · Vercel · Tailwind v4

## Features
- **Students database** – classes F3T1, H7T5, J1T2; SPM/DM grades; search, filter, add/edit, CSV import/export
- **Announcements** – per class or all, pinning
- **Learning plan** – weekly topics with status (planned / ongoing / done)
- **Tasks & submission** – tutorials, quizzes, assignments; upload to Drive or paste a link; resubmit until marked
- **Mark & return** – per-student mark + feedback, bulk return, paper submissions, CSV export
- **Gradebook** – class × task matrix with averages
- **Attendance** – P / L / A / E per session with history
- **Resources** – notes, slides, past papers, videos
- **In-Class Arena** – live quiz for the classroom: questions on the projector, students answer on their phones, speed scoring, live leaderboard, one-tap class points for the top 3. Question bank per chapter with math ($...$, KaTeX). No realtime service: screens poll `/api/arena`
- **Student portal** – home, tasks, plan, marks, attendance, PIN change, Arena

## In-Class Arena (how to run a game)
1. Admin → **In-Class Arena** → *Question bank*: add multiple-choice questions (2–4 options, tick the correct one, set the time).
2. *Play*: choose class, chapter and number of questions → **Open projector screen** (use full screen on the classroom PC/tablet).
3. Students open **Arena** (or tap the yellow *Live game* banner on Home) and **Join**. Only the chosen class sees the game.
4. **Start game**. Each question reveals by itself when time is up or everyone has answered; tap **Next question**.
5. At the end, set points for 1st/2nd/3rd/everyone else and tap **Give class points** (once per game; they go in as lecturer key-ins, so they count in the current reward round). **Close game** hides it from students.

## Login
- Lecturer: password in `ADMIN_PASSWORD`
- Student: matric number + PIN (default = last 4 digits of matric)

## Environment
See `.env.example`. Schema is in `db/schema.sql`.

## Google Drive (optional)
Create an OAuth Web client (scope `drive.file`), redirect URI `https://<app>/api/google/callback`, set
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL`, then Admin → Settings → Connect Google Drive.

## Running a second app (e.g. MADAM ZAHIRAH LMS)
The same code runs as several apps. Each app is its own Vercel project with its own Neon database,
admin password and Google Drive connection; only the `NEXT_PUBLIC_*` branding variables differ
(see `.env.example`). `NEXT_PUBLIC_THEME=pink` gives the pink & black theme, and
`NEXT_PUBLIC_LOGO_DIR=brand-zahirah` uses the logo set in `public/brand-zahirah/`.
Fixes pushed to `main` reach every app on its next deploy.
