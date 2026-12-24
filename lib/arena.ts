import { db } from "./db";
import { BRAND } from "./brand";
import { SEED_CHAPTER, SEED_PUZZLES, SEED_QUESTIONS } from "./arenaSeed";
import { SEED_PUZZLES_V1_STEPS } from "./arenaSeedV1";
import { levelPick } from "./levels";

/**
 * Class Clash (live quiz). The lecturer's projector screen and students' phones both poll
 * /api/arena, so no realtime service is needed. Tables are created on first use, so every app
 * that runs this code (e.g. MADAM ZAHIRAH LMS) gets them without a manual migration.
 */
let ready: Promise<void> | null = null;
export function ensureArena() {
  ready ??= (async () => {
    const q = db();
    await q`CREATE TABLE IF NOT EXISTS arena_questions (
      id SERIAL PRIMARY KEY,
      chapter TEXT NOT NULL,
      question TEXT NOT NULL,
      options JSONB NOT NULL,
      answer INT NOT NULL,
      time_limit INT NOT NULL DEFAULT 20,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await q`CREATE TABLE IF NOT EXISTS arena_rooms (
      id SERIAL PRIMARY KEY,
      class_code TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'lobby',
      q_ids INT[] NOT NULL,
      q_index INT NOT NULL DEFAULT 0,
      q_started_at TIMESTAMPTZ,
      cp_given BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await q`CREATE TABLE IF NOT EXISTS arena_players (
      room_id INT NOT NULL REFERENCES arena_rooms(id) ON DELETE CASCADE,
      student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (room_id, student_id))`;
    await q`CREATE TABLE IF NOT EXISTS arena_answers (
      room_id INT NOT NULL REFERENCES arena_rooms(id) ON DELETE CASCADE,
      student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      q_index INT NOT NULL,
      choice INT NOT NULL,
      correct BOOLEAN NOT NULL,
      ms INT NOT NULL,
      points INT NOT NULL,
      PRIMARY KEY (room_id, student_id, q_index))`;
    // Review workflow: approved (used in games) / pending (drafted, waiting for review) / draft / rejected.
    await q`ALTER TABLE arena_questions ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved'`;
    await q`ALTER TABLE arena_questions ADD COLUMN IF NOT EXISTS source TEXT`;
    // Bridge Builder: puzzles (ordered working steps + wrong steps) and teams.
    await q`CREATE TABLE IF NOT EXISTS arena_puzzles (
      id SERIAL PRIMARY KEY,
      chapter TEXT NOT NULL,
      problem TEXT NOT NULL,
      steps JSONB NOT NULL,
      wrongs JSONB NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'approved',
      source TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'quiz'`;
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS target INT NOT NULL DEFAULT 3`;
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS teams INT NOT NULL DEFAULT 4`;
    await q`ALTER TABLE arena_players ADD COLUMN IF NOT EXISTS team INT`;
    // Tarik Tali: rope position (-100 Kiri … +100 Kanan) and the last round's pull.
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS rope INT NOT NULL DEFAULT 0`;
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS last_pull INT NOT NULL DEFAULT 0`;
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS duel JSONB`; // Tarik Tali tie-breaker
    await q`ALTER TABLE arena_players ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ NOT NULL DEFAULT now()`;
    // Difficulty: every quiz question and bridge is easy / medium / hard; a game can be set to a level.
    await q`ALTER TABLE arena_questions ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT 'medium'`;
    await q`ALTER TABLE arena_puzzles ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT 'medium'`;
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS level TEXT`; // the setup's level pick (null = mix)
    // Answer-key fixes made during or after a game: {"<q_index>": {"answer": n | null}} (null = question cancelled),
    // and the last question index that was revealed (so a fix knows which rounds have been played).
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS fixes JSONB NOT NULL DEFAULT '{}'`;
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS revealed INT`;
    await q`ALTER TABLE arena_rooms ADD COLUMN IF NOT EXISTS pulls JSONB NOT NULL DEFAULT '[]'`; // Tarik Tali: each round's pull
    await q`CREATE TABLE IF NOT EXISTS arena_teams (
      id SERIAL PRIMARY KEY,
      room_id INT NOT NULL REFERENCES arena_rooms(id) ON DELETE CASCADE,
      team_no INT NOT NULL,
      pos INT NOT NULL DEFAULT 0,
      laid INT NOT NULL DEFAULT 0,
      cracks INT NOT NULL DEFAULT 0,
      built INT NOT NULL DEFAULT 0,
      collapses INT NOT NULL DEFAULT 0,
      cards JSONB NOT NULL DEFAULT '[]',
      used INT[] NOT NULL DEFAULT '{}',
      deal JSONB NOT NULL DEFAULT '{}',
      event JSONB,
      ver INT NOT NULL DEFAULT 0,
      finished_at TIMESTAMPTZ,
      UNIQUE (room_id, team_no))`;
    await seedOnce();
    await upgradeBridgesV2();
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

/** Load the Chapter 2 starter set once, as 'pending' for review (Sir Aiman's mathematics app only). */
async function seedOnce() {
  if (BRAND.course !== "DM025") return;
  const q = db();
  // Claim the seed atomically so two servers starting at once can't both insert it.
  const claim = await q`INSERT INTO settings(key, value) VALUES ('arena_seed_ch2', ${new Date().toISOString()}) ON CONFLICT (key) DO NOTHING RETURNING key`;
  if (!claim.length) return;
  for (let i = 0; i < SEED_QUESTIONS.length; i++) {
    const [question, opts, answer, time] = SEED_QUESTIONS[i];
    // Spread the correct answer over A–D by rotating the options.
    const shift = i % opts.length;
    const rotated = opts.map((_, k) => opts[(k - shift + opts.length) % opts.length]);
    await q`INSERT INTO arena_questions(chapter, question, options, answer, time_limit, status, source)
      VALUES (${SEED_CHAPTER}, ${question}, ${JSON.stringify(rotated)}::jsonb, ${(answer + shift) % opts.length}, ${time}, 'pending', 'claude')`;
  }
  for (const [problem, steps, wrongs] of SEED_PUZZLES)
    await q`INSERT INTO arena_puzzles(chapter, problem, steps, wrongs, status, source)
      VALUES (${SEED_CHAPTER}, ${problem}, ${JSON.stringify(steps)}::jsonb, ${JSON.stringify(wrongs)}::jsonb, 'pending', 'claude')`;
}

/**
 * Dec 2026: the starter bridges grew from 7–8 to 13–14 cards. Replace the old ones once, but only
 * those still exactly as first drafted (never overwrite the lecturer's own edits). An approved one
 * goes back to "Waiting review", because its content changed.
 */
async function upgradeBridgesV2() {
  if (BRAND.course !== "DM025") return;
  const q = db();
  const claim = await q`INSERT INTO settings(key, value) VALUES ('arena_seed_ch2_v2', ${new Date().toISOString()}) ON CONFLICT (key) DO NOTHING RETURNING key`;
  if (!claim.length) return;
  for (const [problem, steps, wrongs] of SEED_PUZZLES) {
    const old = SEED_PUZZLES_V1_STEPS[problem];
    if (!old) continue;
    await q`UPDATE arena_puzzles SET steps = ${JSON.stringify(steps)}::jsonb, wrongs = ${JSON.stringify(wrongs)}::jsonb,
        status = CASE WHEN status = 'approved' THEN 'pending' ELSE status END
      WHERE source = 'claude' AND problem = ${problem} AND steps = ${JSON.stringify(old)}::jsonb`;
  }
}

export const STATUSES = ["pending", "approved", "draft", "rejected"] as const;
export type Status = (typeof STATUSES)[number];

export * from "./levels";
/** The levels a room's game uses (a room saved before levels existed uses all of them). */
export const roomLevels = (r: { level?: string | null }) => [...levelPick(r.level ?? "mix").levels] as string[];


export const LETTERS = ["A", "B", "C", "D"];
/** Seconds of grace after the timer, for slow classroom Wi-Fi. */
export const GRACE = 1.5;
/** Correct answer: 500 points, plus up to 500 more for speed. */
export const score = (ms: number, limit: number) => 500 + Math.round(500 * Math.max(0, 1 - ms / (limit * 1000)));

export type Room = { id: number; class_code: string; title: string; status: "lobby" | "question" | "reveal" | "duel" | "ended" | "closed"; mode: "quiz" | "bridge" | "tug" | "showdown"; level: string | null; target: number; teams: number; rope: number; last_pull: number; duel: any; q_ids: number[]; q_index: number; q_started_at: string | null; cp_given: boolean; fixes?: Fixes | null; revealed?: number | null; pulls?: ({ d: number; na: number; nb: number } | null)[] | null };

/** The lecturer's answer-key fixes for one game, keyed by question index (duel rounds use 1000 + round). */
export type Fixes = Record<string, { answer: number | null }>;
/** The answer that counts in this game: the fix if there is one (null = cancelled), otherwise the bank's. */
export const answerFor = (r: { fixes?: Fixes | null }, key: number, bank: number): number | null => {
  const f = r.fixes?.[String(key)];
  return f ? f.answer : bank;
};
/** "answer" (a different right answer), "cancel" (no points for anyone) or null (as in the bank). */
export const fixKind = (r: { fixes?: Fixes | null }, key: number) => {
  const f = r.fixes?.[String(key)];
  return !f ? null : f.answer === null ? ("cancel" as const) : ("answer" as const);
};
/** Re-mark one question of a game for every answer, from each answer's own saved time. */
export async function remark(roomId: number, key: number, answer: number | null, limit: number, scored = true) {
  const rows = (await db()`SELECT student_id, choice, ms FROM arena_answers WHERE room_id = ${roomId} AND q_index = ${key}`) as { student_id: number; choice: number; ms: number }[];
  if (!rows.length) return 0;
  const ok = rows.map((x) => answer !== null && x.choice === answer);
  const pts = rows.map((x, i) => (ok[i] && scored ? score(x.ms, limit) : 0));
  await db()`UPDATE arena_answers a SET correct = u.ok, points = u.pts
    FROM unnest(${rows.map((x) => x.student_id)}::int[], ${ok}::boolean[], ${pts}::int[]) AS u(sid, ok, pts)
    WHERE a.room_id = ${roomId} AND a.q_index = ${key} AND a.student_id = u.sid`;
  return rows.length;
}
/** Save a fix for one question of a game, and (if asked) in the Quiz bank too. */
export async function saveFix(roomId: number, key: number, qid: number, answer: number | null, bank: boolean) {
  await db()`UPDATE arena_rooms SET fixes = coalesce(fixes, '{}'::jsonb) || jsonb_build_object(${String(key)}::text, jsonb_build_object('answer', ${answer}::int))
    WHERE id = ${roomId}`;
  if (!bank) return;
  if (answer === null) await db()`UPDATE arena_questions SET status = 'pending' WHERE id = ${qid} AND status = 'approved'`;
  else await db()`UPDATE arena_questions SET answer = ${answer} WHERE id = ${qid}`;
}
/** Last question index that has been revealed (games from before Dec 24 2026 didn't record it). */
export const lastRevealed = (r: Room) =>
  r.revealed ?? (r.status === "reveal" || r.status === "duel" || (r.mode === "tug" && Math.abs(r.rope) >= 100) ? r.q_index : r.q_index - 1);

export async function getRoom(id: number): Promise<Room | null> {
  await ensureArena();
  return ((await db()`SELECT * FROM arena_rooms WHERE id = ${id}`)[0] as Room) ?? null;
}
/** The live game for a class, if any (the newest one that hasn't been closed). */
export async function openRoomFor(cls: string): Promise<Room | null> {
  await ensureArena();
  return ((await db()`SELECT * FROM arena_rooms WHERE class_code = ${cls} AND status <> 'closed' ORDER BY id DESC LIMIT 1`)[0] as Room) ?? null;
}
export async function questionAt(r: Room) {
  const id = r.q_ids[r.q_index];
  return (await db()`SELECT id, question, options, answer, time_limit FROM arena_questions WHERE id = ${id}`)[0] as
    { id: number; question: string; options: string[]; answer: number; time_limit: number } | undefined;
}
/** Total score and rank of every player in a room. */
export async function leaderboard(roomId: number) {
  return (await db()`SELECT p.student_id, s.nickname, coalesce(sum(a.points),0)::int AS score,
      count(a.*) FILTER (WHERE a.correct)::int AS correct,
      rank() OVER (ORDER BY coalesce(sum(a.points),0) DESC)::int AS rank
    FROM arena_players p JOIN students s ON s.id = p.student_id
    LEFT JOIN arena_answers a ON a.room_id = p.room_id AND a.student_id = p.student_id
    WHERE p.room_id = ${roomId}
    GROUP BY p.student_id, s.nickname ORDER BY score DESC, s.nickname`) as { student_id: number; nickname: string; score: number; correct: number; rank: number }[];
}
