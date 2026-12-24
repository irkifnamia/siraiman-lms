-- SIR AIMAN LMS schema (Neon Postgres)

CREATE TABLE IF NOT EXISTS semesters (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,          -- e.g. 2026-2027 SEM 2
  is_current BOOLEAN NOT NULL DEFAULT false,
  start_date DATE,
  end_date DATE
);

CREATE TABLE IF NOT EXISTS classes (
  code TEXT PRIMARY KEY,              -- e.g. F3T1
  semester_id INT REFERENCES semesters(id),
  subject TEXT DEFAULT 'Mathematics',
  schedule TEXT
);

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  matric TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  nickname TEXT,
  class_code TEXT REFERENCES classes(code) ON UPDATE CASCADE,
  system TEXT,                        -- SDS / SES
  spm_addmath TEXT,
  spm_math TEXT,
  dm015 TEXT,
  dm025 TEXT,
  email TEXT,
  phone TEXT,
  notes TEXT,
  pin_hash TEXT,                      -- null = default PIN (last 4 of matric)
  active BOOLEAN NOT NULL DEFAULT true,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Intervention tags set by the lecturer on the Student database (options in lib/tags.ts).
ALTER TABLE students ADD COLUMN IF NOT EXISTS pka TEXT;    -- Booster / Aim A / CoMath
ALTER TABLE students ADD COLUMN IF NOT EXISTS zone1 TEXT;  -- Zone 1.0: Blue / Green / Yellow / Red
ALTER TABLE students ADD COLUMN IF NOT EXISTS zone2 TEXT;  -- Zone 2.0
ALTER TABLE students ADD COLUMN IF NOT EXISTS zone3 TEXT;  -- Zone 3.0

CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  class_code TEXT,                    -- null = all classes
  pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS learning_plan (
  id SERIAL PRIMARY KEY,
  week INT NOT NULL,
  start_date DATE,
  topic TEXT NOT NULL,
  subtopics TEXT,
  objectives TEXT,
  activities TEXT,
  resource_url TEXT,
  lecture TEXT,  -- lecture subtopics: lecturer only
  status TEXT NOT NULL DEFAULT 'planned', -- planned / ongoing / done
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS assignments (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  kind TEXT NOT NULL DEFAULT 'Tutorial', -- Tutorial / Quiz / Assignment / Project
  class_code TEXT,                    -- null = all classes
  due_at TIMESTAMPTZ,
  max_mark NUMERIC NOT NULL DEFAULT 100,
  attachment_url TEXT,
  published BOOLEAN NOT NULL DEFAULT true,
  protected BOOLEAN NOT NULL DEFAULT false, -- attachment shown only in the in-app viewer (no download, watermarked)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS scheme_url TEXT;  -- marking scheme (lecturer only)
-- Student work comes in three categories: Assessment, Task and CP (class points).
-- category 'assessment' = an assessment run in the app like a task (submission, scheme, marking, return).
-- Assessments run outside the app (marks keyed in only) live in the assessments table below.
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'task'; -- task / assessment
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS weight NUMERIC;                       -- % of course mark (assessments, optional)
-- CP rules for task submissions (lib/cp.ts). 2 = closes 30 min after the deadline, late -20, none -50 (Mini Task 2 on, default).
-- 1 = old rules: never closes, late within 1 day -20, none or more than 1 day late -30. Existing tasks were set to 1 when this was added.
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS cp_rules SMALLINT NOT NULL DEFAULT 2;
-- Task targeting (lib/target.ts): a task can also go only to students with a given zone or PKA (NULL = any).
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS target_pka TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS target_zone1 TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS target_zone2 TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS target_zone3 TEXT;

CREATE TABLE IF NOT EXISTS submissions (
  id SERIAL PRIMARY KEY,
  assignment_id INT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  file_url TEXT,
  file_name TEXT,
  note TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'submitted', -- submitted / returned
  mark NUMERIC,
  feedback TEXT,
  returned_at TIMESTAMPTZ,
  annotations JSONB,                  -- tablet ink (lib/ink.ts format)
  marked_file_url TEXT,               -- drive:<id> of the _marked.pdf
  UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS attendance (
  id SERIAL PRIMARY KEY,
  class_code TEXT NOT NULL,
  session_date DATE NOT NULL,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'P',   -- P present, A absent, L late, E excused
  UNIQUE (session_date, student_id, class_code)
);

CREATE TABLE IF NOT EXISTS resources (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  category TEXT DEFAULT 'Notes',
  class_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_code);
CREATE INDEX IF NOT EXISTS idx_sub_assignment ON submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_sub_student ON submissions(student_id);

-- Info requests: lecturer asks chosen students for information
CREATE TABLE IF NOT EXISTS info_requests (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  fields JSONB NOT NULL DEFAULT '[]',   -- [{id,label,type,required,options[]}]
  target_classes TEXT[],                -- null/empty + no students = everyone
  target_students INT[],
  due_at TIMESTAMPTZ,
  open BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS info_responses (
  id SERIAL PRIMARY KEY,
  request_id INT NOT NULL REFERENCES info_requests(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  answers JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (request_id, student_id)
);

-- Assessments run outside the app: the lecturer only keys in marks (AMAT, UPS, PSPM, group work...).
-- Assessments run in the app are rows in assignments with category = 'assessment'.
CREATE TABLE IF NOT EXISTS assessments (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'Individual assignment',
  class_code TEXT,                     -- null = all classes
  max_mark NUMERIC NOT NULL DEFAULT 100,
  weight NUMERIC,                      -- % contribution to course mark (optional)
  held_on DATE,
  published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS assessment_marks (
  id SERIAL PRIMARY KEY,
  assessment_id INT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  mark NUMERIC,
  grp TEXT,                            -- group name for group work
  remark TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, student_id)
);

-- Weekly teaching timetable (day 0=Sun..6=Sat, minutes from midnight, MYT)
CREATE TABLE IF NOT EXISTS timetable_slots (
  id SERIAL PRIMARY KEY,
  day SMALLINT NOT NULL CHECK (day BETWEEN 0 AND 6),
  start_min INT NOT NULL,
  end_min INT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'Tutorial',   -- Tutorial / Lecture / Other
  label TEXT NOT NULL,                     -- e.g. F3T1, J1 Lecture
  class_codes TEXT[] NOT NULL DEFAULT '{}',-- app classes that attend (students see these)
  venue TEXT
);

-- Lecturer absence & replacement classes
CREATE TABLE IF NOT EXISTS absences (
  id SERIAL PRIMARY KEY,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL DEFAULT 'Leave',
  note TEXT,
  notify BOOLEAN NOT NULL DEFAULT true,   -- show notices to affected classes
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS absence_sessions (   -- one row per missed class (snapshot of the timetable slot)
  id SERIAL PRIMARY KEY,
  absence_id INT NOT NULL REFERENCES absences(id) ON DELETE CASCADE,
  slot_id INT REFERENCES timetable_slots(id) ON DELETE SET NULL,
  session_date DATE NOT NULL,
  start_min INT NOT NULL, end_min INT NOT NULL,
  kind TEXT, label TEXT NOT NULL, class_codes TEXT[] NOT NULL DEFAULT '{}', venue TEXT,
  outcome TEXT NOT NULL DEFAULT 'replace',  -- replace / covered / selfstudy / cancelled
  covered_by TEXT,
  repl_date DATE, repl_start INT, repl_end INT, repl_venue TEXT,
  repl_done BOOLEAN NOT NULL DEFAULT false
);

-- Student absence notes (reason + supporting document, reviewed by lecturer)
CREATE TABLE IF NOT EXISTS absence_notes (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL,
  detail TEXT,
  file_url TEXT,
  file_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending',   -- pending / accepted / rejected
  remark TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  by_lecturer BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS absence_notes_student ON absence_notes(student_id);

-- Class points: requests (class involvement) and lecturer key-ins. Task/assessment CP is computed (lib/cp.ts).
CREATE TABLE IF NOT EXISTS cp_entries (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  points INT NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'manual',      -- request / manual
  status TEXT NOT NULL DEFAULT 'approved',  -- pending / approved / rejected
  class_date DATE,
  remark TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);
ALTER TABLE assessment_marks ADD COLUMN IF NOT EXISTS sub_status TEXT; -- top5 / late / none (for CP)

-- Marks-only assessments can hold a points result instead of a mark (e.g. PSPM: grade point 0-4 with its grade).
-- Points items show "label · value", rank by value when picked, and stay out of the overall average %.
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS scale TEXT NOT NULL DEFAULT 'mark'; -- mark / points
ALTER TABLE assessment_marks ADD COLUMN IF NOT EXISTS label TEXT;                     -- points: grade shown with the value

-- Official results of past semesters, shown on the student's My info page (not in Assessments or leaderboards).
-- Assessments are only for the current semester; a finished semester's Trial and PSPM move here.
CREATE TABLE IF NOT EXISTS student_results (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  sem TEXT NOT NULL,                   -- e.g. SEM 1
  pngs NUMERIC,                        -- semester grade point average (PNGS)
  gabungan TEXT,                       -- combined PSPM grades, e.g. 3A 1A-
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, sem)
);
ALTER TABLE student_results ADD COLUMN IF NOT EXISTS course TEXT;          -- this subject's course that semester, e.g. SM015
ALTER TABLE student_results ADD COLUMN IF NOT EXISTS trial_mark NUMERIC;   -- Trial exam mark /100
ALTER TABLE student_results ADD COLUMN IF NOT EXISTS trial_grade TEXT;     -- Trial grade (from the mark, matriculation bands)
ALTER TABLE student_results ADD COLUMN IF NOT EXISTS pspm_grade TEXT;      -- PSPM grade for the course
ALTER TABLE student_results ADD COLUMN IF NOT EXISTS pspm_ng NUMERIC;      -- PSPM grade point (NG) 0-4

-- Reward days: top CP student in each class. winners = snapshot taken when the lecturer records them:
-- { "<class>": { names: [...], ids: [...], total, tied?: [names before the Showdown], settled?: { room, at } } }.
-- More than one name and no "settled" = an open tie, settled with a Reward Showdown (arena mode 'showdown').
CREATE TABLE IF NOT EXISTS reward_dates (
  id SERIAL PRIMARY KEY,
  date DATE NOT NULL UNIQUE,
  note TEXT,
  given BOOLEAN NOT NULL DEFAULT false,
  winners JSONB,
  kind TEXT NOT NULL DEFAULT 'round', -- round (CP earned in the round) / final (total CP)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Lecturer overrides for automatic CP lines (task / assessment). points replaces the computed value.
CREATE TABLE IF NOT EXISTS cp_adjust (
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  src TEXT NOT NULL,          -- task / assessment
  item_id INT NOT NULL,
  points INT NOT NULL,
  note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, src, item_id)
);

-- In-Class Arena (live quiz). lib/arena.ts also creates these on first use.
CREATE TABLE IF NOT EXISTS arena_questions (
  id SERIAL PRIMARY KEY,
  chapter TEXT NOT NULL,
  question TEXT NOT NULL,          -- $...$ for math (KaTeX)
  options JSONB NOT NULL,          -- ["...", "...", up to 4]
  answer INT NOT NULL,             -- index into options
  time_limit INT NOT NULL DEFAULT 20,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS arena_rooms (
  id SERIAL PRIMARY KEY,
  class_code TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'lobby', -- lobby / question / reveal / ended / closed
  q_ids INT[] NOT NULL,
  q_index INT NOT NULL DEFAULT 0,
  q_started_at TIMESTAMPTZ,
  cp_given BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS arena_players (
  room_id INT NOT NULL REFERENCES arena_rooms(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, student_id)
);
CREATE TABLE IF NOT EXISTS arena_answers (
  room_id INT NOT NULL REFERENCES arena_rooms(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  q_index INT NOT NULL,
  choice INT NOT NULL,
  correct BOOLEAN NOT NULL,
  ms INT NOT NULL,
  points INT NOT NULL,             -- 500 + up to 500 for speed; 0 if wrong
  PRIMARY KEY (room_id, student_id, q_index)
);

-- Review workflow + Bridge Builder (also created by lib/arena.ts on first use).
ALTER TABLE arena_questions ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved'; -- pending / approved / draft / rejected
ALTER TABLE arena_questions ADD COLUMN IF NOT EXISTS source TEXT;                              -- 'claude' = drafted by Claude
CREATE TABLE IF NOT EXISTS arena_puzzles (
  id SERIAL PRIMARY KEY,
  chapter TEXT NOT NULL,
  problem TEXT NOT NULL,
  steps JSONB NOT NULL,            -- working steps in order
  wrongs JSONB NOT NULL DEFAULT '[]', -- wrong steps (common mistakes)
  status TEXT NOT NULL DEFAULT 'approved',
  source TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'quiz'; -- quiz / bridge (q_ids = puzzle ids for bridge) / tug / showdown (reward tie-break; duel holds the finalists and the reward id)
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS target INT NOT NULL DEFAULT 3;     -- bridges to win
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS teams INT NOT NULL DEFAULT 4;
-- Answer-key fixes (lib/arenaFix.ts): {"<q_index>": {"answer": n | null}} (null = cancelled; duel rounds 1000 + round),
-- the last revealed question, and Tarik Tali's pull per round ({d, na, nb}) so a fix can move the rope again exactly.
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS fixes JSONB NOT NULL DEFAULT '{}';
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS revealed INT;
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS pulls JSONB NOT NULL DEFAULT '[]';
ALTER TABLE arena_players ADD COLUMN IF NOT EXISTS team INT;
ALTER TABLE arena_players ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ NOT NULL DEFAULT now();
CREATE TABLE IF NOT EXISTS arena_teams (
  id SERIAL PRIMARY KEY,
  room_id INT NOT NULL REFERENCES arena_rooms(id) ON DELETE CASCADE,
  team_no INT NOT NULL,
  pos INT NOT NULL DEFAULT 0,      -- which bridge (index into the room's puzzles)
  laid INT NOT NULL DEFAULT 0,     -- planks laid on the current bridge
  cracks INT NOT NULL DEFAULT 0,
  built INT NOT NULL DEFAULT 0,
  collapses INT NOT NULL DEFAULT 0,
  cards JSONB NOT NULL DEFAULT '[]', -- [{t, k}] k = step index, -1 = wrong
  used INT[] NOT NULL DEFAULT '{}',
  deal JSONB NOT NULL DEFAULT '{}',  -- {cardIndex: student_id}
  event JSONB,
  ver INT NOT NULL DEFAULT 0,      -- optimistic lock
  finished_at TIMESTAMPTZ,
  UNIQUE (room_id, team_no)
);

-- Tarik Tali (also created by lib/arena.ts on first use). arena_rooms.mode = 'tug'; arena_players.team = 0 Kiri / 1 Kanan.
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS rope INT NOT NULL DEFAULT 0;      -- -100 (Kiri wins) … +100 (Kanan wins)
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS last_pull INT NOT NULL DEFAULT 0;
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS duel JSONB; -- Tarik Tali champion duel (status 'duel'); duel answers use q_index 1000+round, 0 points

-- Difficulty levels (also created by lib/arena.ts on first use).
ALTER TABLE arena_questions ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT 'medium'; -- easy / medium / hard
ALTER TABLE arena_puzzles ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT 'medium';
ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS level TEXT; -- setup pick: mix / easy / medium / hard / easy-medium / medium-hard

-- Marking scheme (lecturer only) and Mark with Claude drafts
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS scheme_url TEXT;  -- drive:<id> or link; used by the Scheme button and Mark with Claude
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS ai_status TEXT;   -- null / draft (Claude's mark, not yet checked) / checked / error
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS ai_detail JSONB;  -- Claude's breakdown {breakdown[], scheme_total, raw_total, notes, confidence, quality, format, model, at} or {error}
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS annotated_returned_at TIMESTAMPTZ; -- when the marked PDF was returned (students see marked_file_url only then)
UPDATE submissions SET annotated_returned_at = returned_at WHERE status = 'returned' AND marked_file_url IS NOT NULL AND annotated_returned_at IS NULL;
CREATE TABLE IF NOT EXISTS scheme_access (                         -- marking scheme returned to a student
  assignment_id INT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id    INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  granted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (assignment_id, student_id));
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS review_tag TEXT; -- null / unclear / missing / blank / no_access / wrong_file (lib/reviewTags.ts): check this one yourself

-- Personal deadlines (20 Dec 2026): the lecturer reopens a task for chosen students with their own new deadline
-- (e.g. internet problems). Their closing time, late and not-submitted CP follow it (lib/cp.ts, lib/submit.ts).
CREATE TABLE IF NOT EXISTS task_extensions (
  assignment_id INT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  due_at TIMESTAMPTZ NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (assignment_id, student_id)
);
-- Submitted by the lecturer for a student: submitted_by = 'admin' and cp_points = the CP he chose (0 = none), replacing the automatic line.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS cp_points INT;
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS submitted_by TEXT;

-- Several attachments per task / in-app assessment (20 Dec 2026): [{ref, name}]; attachment_url keeps the first ref (lib/attachments.ts).
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb;
UPDATE assignments SET attachments = jsonb_build_array(jsonb_build_object('ref', attachment_url, 'name', 'Attachment'))
  WHERE attachment_url IS NOT NULL AND attachments = '[]'::jsonb;
