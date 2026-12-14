import { db } from "./db";

/**
 * In-Class Arena (live quiz). The lecturer's projector screen and students' phones both poll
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
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export const LETTERS = ["A", "B", "C", "D"];
/** Seconds of grace after the timer, for slow classroom Wi-Fi. */
export const GRACE = 1.5;
/** Correct answer: 500 points, plus up to 500 more for speed. */
export const score = (ms: number, limit: number) => 500 + Math.round(500 * Math.max(0, 1 - ms / (limit * 1000)));

export type Room = { id: number; class_code: string; title: string; status: "lobby" | "question" | "reveal" | "ended" | "closed"; q_ids: number[]; q_index: number; q_started_at: string | null; cp_given: boolean };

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
