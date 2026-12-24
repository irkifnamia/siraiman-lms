import { db } from "./db";
import { answerFor, ensureArena, GRACE, remark, saveFix, type Room } from "./arena";

/**
 * Reward Showdown: settles a tie for a class's reward (two or more students with the same top CP in a round).
 * It's a Class Clash game (mode 'showdown') shown on the projector. The whole class can watch on their phones,
 * but only the tied students (the finalists) answer. Each round is one sudden-death question from the approved
 * Quiz bank:
 *   - wrong (or no) answers are out, as long as at least one finalist got it right;
 *   - if every finalist still in got it right, the slowest is out;
 *   - if nobody got it right, nobody is out and another question comes.
 * The last finalist standing is saved as the class's only winner for that reward day. No CP is given.
 *
 * State lives in arena_rooms: q_ids grows by one question per round, q_index is the current round,
 * duel (JSONB) holds the finalists and the outcome. Answers are stored with 0 points.
 */
export type Finalist = { sid: number; name: string; out: number | null }; // out: the round they went out in (0 = not here)
export type Showdown = {
  rewardId: number;
  label: string; // e.g. "Round 1"
  total: number; // the tied CP
  finalists: Finalist[];
  result: { outs: number[]; why: "wrong" | "slowest" | "none" } | null;
  winner: { sid: number; name: string } | null;
  saved: boolean;
};
export type Winners = Record<string, { names: string[]; ids?: number[]; total: number; tied?: string[]; settled?: { room: number; at: string } }>;

/** Classes in a recorded reward whose #1 is shared and hasn't been settled by a Showdown yet. */
export const openTies = (w: Winners | null | undefined) =>
  Object.entries(w ?? {}).filter(([, x]) => x.names.length > 1 && !x.settled).map(([c]) => c);

const sd = (r: Room) => r.duel as Showdown;
const still = (s: Showdown) => s.finalists.filter((f) => f.out === null);

/** Open a Showdown for one tied class of a recorded reward day. Any older open game for that class is closed. */
export async function createShowdown(rewardId: number, cls: string, chapter: string, label: string) {
  await ensureArena();
  const row = (await db()`SELECT winners FROM reward_dates WHERE id = ${rewardId} AND given`)[0];
  const w = (row?.winners as Winners | null)?.[cls];
  if (!w) return { error: "Record this round's winners first." };
  if (w.settled) return { error: `${cls}'s tie was already settled.` };
  if (w.names.length < 2) return { error: `${cls} has only one winner.` };
  // Older snapshots only kept nicknames: find each student in the class.
  let ids = w.ids;
  if (!ids || ids.length !== w.names.length) {
    const rows = (await db()`SELECT id, nickname FROM students WHERE class_code = ${cls} AND nickname = ANY(${w.names}::text[])`) as { id: number; nickname: string }[];
    if (rows.length !== w.names.length) return { error: `Couldn't match the tied names to students in ${cls}. Check that their nicknames are different.` };
    ids = w.names.map((n) => rows.find((r) => r.nickname === n)!.id);
  }
  const state: Showdown = {
    rewardId, label, total: w.total, result: null, winner: null, saved: false,
    finalists: w.names.map((name, i) => ({ sid: ids![i], name, out: null })),
  };
  await db()`UPDATE arena_rooms SET status = 'closed' WHERE class_code = ${cls} AND status <> 'closed'`;
  const r = await db()`INSERT INTO arena_rooms(class_code, title, q_ids, mode, teams, duel)
    VALUES (${cls}, ${chapter || "Mixed chapters"}, '{}'::int[], 'showdown', 0, ${JSON.stringify(state)}::jsonb) RETURNING id`;
  return { id: r[0].id as number };
}

/** Lobby only: mark a finalist as not here (they're out before it starts), or back in. */
export async function toggleAbsent(room: Room, sid: number) {
  if (room.status !== "lobby") return "The Showdown has started.";
  const s = sd(room);
  const f = s.finalists.find((x) => x.sid === sid);
  if (!f) return "That student isn't a finalist.";
  f.out = f.out === null ? 0 : null;
  await db()`UPDATE arena_rooms SET duel = ${JSON.stringify(s)}::jsonb WHERE id = ${room.id} AND status = 'lobby'`;
}

/** Save the winner into the reward day: the class now has one winner; the tied names are kept for the record. */
async function saveWinner(room: Room, s: Showdown, win: Finalist) {
  const row = (await db()`SELECT winners FROM reward_dates WHERE id = ${s.rewardId}`)[0];
  const all = (row?.winners ?? {}) as Winners;
  const prev = all[room.class_code];
  if (!prev || prev.settled) return false;
  all[room.class_code] = { names: [win.name], ids: [win.sid], total: prev.total, tied: prev.names, settled: { room: room.id, at: new Date().toISOString() } };
  await db()`UPDATE reward_dates SET winners = ${JSON.stringify(all)}::jsonb WHERE id = ${s.rewardId}`;
  return true;
}

async function crown(room: Room, s: Showdown, status: "reveal" | "ended") {
  const left = still(s);
  if (left.length !== 1) return false;
  s.winner = { sid: left[0].sid, name: left[0].name };
  s.saved = await saveWinner(room, s, left[0]);
  await db()`UPDATE arena_rooms SET duel = ${JSON.stringify(s)}::jsonb, status = ${status} WHERE id = ${room.id}`;
  return true;
}

/** Start the Showdown, or the next question after a reveal. */
export async function nextQuestion(room: Room) {
  const s = sd(room);
  if (s.winner) return "The Showdown already has a winner.";
  if (room.status !== "lobby" && room.status !== "reveal") return "Wait for this question to finish.";
  if (still(s).length === 0) return "Every finalist is marked as not here.";
  // Only one finalist here: they win without a question.
  if (room.status === "lobby" && (await crown(room, s, "ended"))) return;
  const chapterOnly = room.title !== "Mixed chapters";
  const pick = async (sameChapter: boolean) => (await db()`SELECT id FROM arena_questions WHERE status = 'approved'
      AND (NOT ${sameChapter}::boolean OR chapter = ${room.title}) AND NOT (id = ANY(${room.q_ids}::int[]))
      ORDER BY random() LIMIT 1`)[0]?.id as number | undefined;
  const qid = (chapterOnly ? await pick(true) : undefined) ?? (await pick(false));
  if (!qid) return "No more approved questions in the Quiz bank. Add some, or end the Showdown.";
  const next = { ...s, result: null };
  const ok = await db()`UPDATE arena_rooms SET q_ids = array_append(q_ids, ${qid}::int), q_index = cardinality(q_ids),
      status = 'question', q_started_at = now(), duel = ${JSON.stringify(next)}::jsonb
    WHERE id = ${room.id} AND status = ${room.status} AND cardinality(q_ids) = ${room.q_ids.length} RETURNING 1`;
  if (!ok.length) return "Busy. Try again.";
}

/** A finalist answers (once per question). */
export async function answer(room: Room, sid: number, index: number, choice: number) {
  const s = sd(room);
  if (room.status !== "question" || index !== room.q_index) return "Time's up for this question.";
  const me = s.finalists.find((f) => f.sid === sid);
  if (!me) return "Only the finalists answer in the Showdown. Cheer them on!";
  if (me.out !== null) return "You're out of this Showdown. Cheer on the others!";
  const q = (await db()`SELECT options, answer, time_limit FROM arena_questions WHERE id = ${room.q_ids[room.q_index]}`)[0];
  if (!q || !(choice >= 0 && choice < q.options.length)) return "Invalid answer.";
  const ms = Date.now() - Date.parse(room.q_started_at!);
  if (ms > (q.time_limit + GRACE) * 1000) return "Time's up for this question.";
  await db()`INSERT INTO arena_players(room_id, student_id) VALUES (${room.id}, ${sid}) ON CONFLICT DO NOTHING`;
  const ins = await db()`INSERT INTO arena_answers(room_id, student_id, q_index, choice, correct, ms, points)
    VALUES (${room.id}, ${sid}, ${room.q_index}, ${choice}, ${choice === q.answer}, ${ms}, 0) ON CONFLICT DO NOTHING RETURNING 1`;
  if (!ins.length) return "You already answered.";
}

/** Decide who is out this round, from the finalists still in and their answers. */
export function decide(left: Finalist[], ans: { student_id: number; correct: boolean; ms: number }[]): NonNullable<Showdown["result"]> {
  const a = (f: Finalist) => ans.find((x) => x.student_id === f.sid);
  const right = left.filter((f) => a(f)?.correct);
  if (!right.length) return { outs: [], why: "none" };
  if (right.length < left.length) return { outs: left.filter((f) => !a(f)?.correct).map((f) => f.sid), why: "wrong" };
  if (left.length < 2) return { outs: [], why: "none" };
  const ms = left.map((f) => a(f)!.ms), slow = Math.max(...ms);
  const slowest = left.filter((f) => a(f)!.ms === slow);
  return slowest.length === 1 ? { outs: [slowest[0].sid], why: "slowest" } : { outs: [], why: "none" };
}

/** Show the answer and knock out. Only the request that flips question → reveal decides, so a round counts once. */
export async function reveal(room: Room) {
  const flip = await db()`UPDATE arena_rooms SET status = 'reveal' WHERE id = ${room.id} AND status = 'question' AND q_index = ${room.q_index} RETURNING duel`;
  if (!flip.length) return;
  const s = flip[0].duel as Showdown;
  const ans = (await db()`SELECT student_id, correct, ms FROM arena_answers WHERE room_id = ${room.id} AND q_index = ${room.q_index}`) as { student_id: number; correct: boolean; ms: number }[];
  s.result = decide(still(s), ans);
  for (const f of s.finalists) if (s.result.outs.includes(f.sid)) f.out = room.q_index + 1;
  if (!(await crown(room, s, "reveal"))) await db()`UPDATE arena_rooms SET duel = ${JSON.stringify(s)}::jsonb WHERE id = ${room.id}`;
}

/**
 * Fix the answer key of the round on screen (answer = the right option, null = cancel the question). The finalists'
 * answers are marked again and the round decided again: anyone knocked out by it comes back first, and a winner
 * saved by it is taken off the reward day, then the new result is applied (which may crown someone else).
 * Only while this round's answer is on screen.
 */
export async function fixRound(room: Room, answer: number | null, bank: boolean) {
  if (room.status !== "reveal") return "You can fix a question only while its answer is on screen.";
  const qid = room.q_ids[room.q_index];
  const q = (await db()`SELECT options, time_limit FROM arena_questions WHERE id = ${qid}`)[0];
  if (!q) return "Question not found.";
  if (answer !== null && !(Number.isInteger(answer) && answer >= 0 && answer < q.options.length)) return "Invalid answer.";
  const s = sd(room);
  if (s.winner && s.saved) {
    const row = (await db()`SELECT winners FROM reward_dates WHERE id = ${s.rewardId}`)[0];
    const all = (row?.winners ?? {}) as Winners;
    const cur = all[room.class_code];
    if (cur?.settled?.room === room.id) {
      all[room.class_code] = { names: s.finalists.map((f) => f.name), ids: s.finalists.map((f) => f.sid), total: cur.total };
      await db()`UPDATE reward_dates SET winners = ${JSON.stringify(all)}::jsonb WHERE id = ${s.rewardId}`;
    }
  }
  s.winner = null; s.saved = false;
  for (const f of s.finalists) if (f.out === room.q_index + 1) f.out = null;
  await saveFix(room.id, room.q_index, qid, answer, bank);
  await remark(room.id, room.q_index, answer, q.time_limit, false);
  const ans = (await db()`SELECT student_id, correct, ms FROM arena_answers WHERE room_id = ${room.id} AND q_index = ${room.q_index}`) as { student_id: number; correct: boolean; ms: number }[];
  s.result = decide(still(s), ans);
  for (const f of s.finalists) if (s.result.outs.includes(f.sid)) f.out = room.q_index + 1;
  const fresh = { ...room, fixes: { ...(room.fixes ?? {}), [String(room.q_index)]: { answer } } };
  if (!(await crown(fresh, s, "reveal"))) await db()`UPDATE arena_rooms SET duel = ${JSON.stringify(s)}::jsonb WHERE id = ${room.id}`;
}

/** Projector: after the winner is shown → the final screen. Before that → end without a winner (the tie stays open). */
export async function end(room: Room) {
  if (room.status === "closed" || room.status === "ended") return;
  await db()`UPDATE arena_rooms SET status = 'ended' WHERE id = ${room.id}`;
}

/** Everything a screen needs. The correct answer and others' answers only after the reveal. */
export async function view(room: Room, sid?: number) {
  const s = sd(room);
  const qid = room.q_ids[room.q_index];
  const live = room.status === "question" || room.status === "reveal";
  const shown = room.status === "reveal";
  const [q, ans] = await Promise.all([
    qid && live ? db()`SELECT question, options, answer, time_limit FROM arena_questions WHERE id = ${qid}` : Promise.resolve([]),
    qid ? db()`SELECT student_id, choice, correct, ms FROM arena_answers WHERE room_id = ${room.id} AND q_index = ${room.q_index}` : Promise.resolve([]),
  ]);
  const Q = (q as any[])[0];
  const A = ans as { student_id: number; choice: number; correct: boolean; ms: number }[];
  const me = sid === undefined ? undefined : s.finalists.find((f) => f.sid === sid);
  return {
    label: s.label, total: s.total, round: room.status === "lobby" ? 0 : room.q_index + 1,
    result: shown ? s.result : null, winner: s.winner, saved: s.saved,
    finalists: s.finalists.map((f) => {
      const x = A.find((y) => y.student_id === f.sid);
      return { sid: f.sid, name: f.name, out: f.out, answered: !!x,
        choice: shown ? x?.choice ?? null : null, correct: shown ? !!x?.correct : null, ms: shown ? x?.ms ?? null : null };
    }),
    question: Q ? { text: Q.question, options: Q.options as string[], limit: Q.time_limit as number, answer: shown ? answerFor(room, room.q_index, Q.answer as number) : null,
      fixed: shown && !!room.fixes?.[String(room.q_index)] } : null,
    me: me === undefined ? (sid === undefined ? undefined : { finalist: false, out: false, answered: false, won: false, choice: null as number | null })
      : { finalist: true, out: me.out !== null, answered: A.some((y) => y.student_id === sid), won: s.winner?.sid === sid,
          choice: A.find((y) => y.student_id === sid)?.choice ?? null },
  };
}
export type ShowdownView = Awaited<ReturnType<typeof view>>;
