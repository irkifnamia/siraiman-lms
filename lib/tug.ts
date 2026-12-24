import { db } from "./db";
import { answerFor, remark, roomLevels, saveFix, type Room } from "./arena";

/**
 * Tarik Tali (tug of war), a Class Clash mode. The class is split into two teams; everyone answers the
 * same quiz question on their own phone. When the answer is revealed, the rope moves toward the team
 * that did better: each team's strength is its average quiz points per member (0–1000: right answers,
 * plus speed), so a smaller team isn't disadvantaged. The knot starts at 0; a team wins by pulling it
 * to its line (±100) or by being ahead after the last question. The last question pulls double.
 */
export const TUG_NAMES = ["Kiri", "Kanan"];
export const TUG_COLORS = ["#2563eb", "#e11d48"];
export const LINE = 100;
const PULL = 60; // a full-strength round (one team perfect and fast, the other blank) moves the knot 60

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/** Split everyone who has joined into two even, random teams (press again to re-mix). */
export async function makeTugTeams(room: Room) {
  const ps = shuffle((await db()`SELECT student_id FROM arena_players WHERE room_id = ${room.id}`) as { student_id: number }[]);
  for (let i = 0; i < ps.length; i++)
    await db()`UPDATE arena_players SET team = ${i % 2} WHERE room_id = ${room.id} AND student_id = ${ps[i].student_id}`;
}

/** Late joiner (or anyone without a team at the start) goes to the smaller team. */
export async function placeTug(room: Room, sid: number) {
  const r = (await db()`SELECT
      count(*) FILTER (WHERE team = 0)::int AS a, count(*) FILTER (WHERE team = 1)::int AS b,
      count(*) FILTER (WHERE team IS NOT NULL)::int AS assigned,
      (SELECT team FROM arena_players WHERE room_id = ${room.id} AND student_id = ${sid}) AS mine
    FROM arena_players WHERE room_id = ${room.id}`)[0];
  if (r.mine !== null || (!r.assigned && room.status === "lobby")) return;
  await db()`UPDATE arena_players SET team = ${r.a <= r.b ? 0 : 1} WHERE room_id = ${room.id} AND student_id = ${sid}`;
}

export async function startTug(room: Room) {
  const any = (await db()`SELECT count(*) FILTER (WHERE team IS NOT NULL)::int AS n FROM arena_players WHERE room_id = ${room.id}`)[0].n;
  if (!any) await makeTugTeams(room);
  for (const p of (await db()`SELECT student_id FROM arena_players WHERE room_id = ${room.id} AND team IS NULL`) as { student_id: number }[])
    await placeTug({ ...room, status: "question" }, p.student_id);
  await db()`UPDATE arena_rooms SET rope = 0, last_pull = 0, pulls = '[]'::jsonb WHERE id = ${room.id}`;
}

/** Each team's strength for one question: average points per member, 0 to 1. `sizes` fixes the team sizes (a replay uses the sizes of that round). */
async function strengths(room: Room, qIndex: number, sizes?: [number, number]) {
  const rows = (await db()`SELECT p.team, count(*)::int AS members, coalesce(sum(a.points), 0)::int AS pts
    FROM arena_players p LEFT JOIN arena_answers a ON a.room_id = p.room_id AND a.student_id = p.student_id AND a.q_index = ${qIndex}
    WHERE p.room_id = ${room.id} AND p.team IS NOT NULL GROUP BY p.team`) as { team: number; members: number; pts: number }[];
  const s = [0, 0], n: [number, number] = [0, 0];
  for (const r of rows) { n[r.team] = sizes ? sizes[r.team] : r.members; s[r.team] = n[r.team] ? r.pts / (n[r.team] * 1000) : 0; }
  return { s, n };
}
const pullOf = (s: number[], qIndex: number, total: number) => Math.round((s[1] - s[0]) * PULL * (qIndex >= total - 1 ? 2 : 1));
/** One saved pull per revealed round: the rope move and both team sizes at the time (so a fix can redo one round exactly). */
type Pull = { d: number; na: number; nb: number };

/**
 * Called once, when a question is revealed: move the rope. Positive = toward Kanan (team 1).
 * If a team reaches its line, the game ends.
 */
export async function pull(room: Room) {
  const { s, n } = await strengths(room, room.q_index);
  const delta = pullOf(s, room.q_index, room.q_ids.length);
  const rope = Math.max(-LINE, Math.min(LINE, room.rope + delta));
  const pulls = [...(room.pulls ?? [])] as (Pull | null)[];
  pulls[room.q_index] = { d: delta, na: n[0], nb: n[1] };
  await db()`UPDATE arena_rooms SET rope = ${rope}, last_pull = ${delta}, pulls = ${JSON.stringify(pulls.map((x) => x ?? null))}::jsonb WHERE id = ${room.id}`;
  if (Math.abs(rope) >= LINE) await db()`UPDATE arena_rooms SET status = 'ended' WHERE id = ${room.id} AND status = 'reveal'`;
}

/**
 * Move the rope through the rounds again (pure, for tests). Stops at the round where a team reaches its line.
 * Returns the rope, the last round's pull, and that round (null if no team reached its line).
 */
export function replayPulls(deltas: number[]) {
  let rope = 0, last = 0, line: number | null = null;
  for (let i = 0; i < deltas.length; i++) {
    last = deltas[i];
    rope = Math.max(-LINE, Math.min(LINE, rope + last));
    if (Math.abs(rope) >= LINE) { line = i; break; }
  }
  return { rope, last, line };
}

/**
 * After an answer-key fix to round `fixed` (already played): work that round's pull out again with the new marks
 * and the team sizes it had, then move the rope through every played round again. If a team now reaches its line,
 * the game ends there; if a game that ended at the line no longer does (and questions are left), it goes back to
 * the reveal so the lecturer can carry on. Games from before Dec 24 2026 have no saved pulls: their other rounds
 * are worked out from the marks with today's team sizes.
 */
export async function rePull(room: Room, fixed: number, upTo: number) {
  const saved = ((room.pulls ?? []) as (Pull | null)[]).slice();
  const total = room.q_ids.length;
  for (let i = 0; i <= upTo; i++) {
    const p = saved[i];
    if (p && i !== fixed) continue;
    const { s, n } = await strengths(room, i, p ? [p.na, p.nb] : undefined);
    saved[i] = { d: pullOf(s, i, total), na: n[0], nb: n[1] };
  }
  const res = replayPulls(saved.slice(0, upTo + 1).map((p) => p?.d ?? 0));
  const wasAtLine = Math.abs(room.rope) >= LINE;
  let status: string = room.status;
  if (res.line !== null && status === "reveal") status = "ended";
  else if (res.line === null && wasAtLine && status === "ended" && room.q_index < total - 1) status = "reveal";
  await db()`UPDATE arena_rooms SET rope = ${res.rope}, last_pull = ${res.last}, status = ${status},
    pulls = ${JSON.stringify(saved.map((x) => x ?? null))}::jsonb WHERE id = ${room.id}`;
  return { ...res, status };
}

/** 0 = Kiri wins, 1 = Kanan wins, null = draw. */
export const winner = (rope: number) => (rope < 0 ? 0 : rope > 0 ? 1 : null);

export async function tugInfo(room: Room, sid?: number) {
  const rows = (await db()`SELECT p.team, s.nickname, p.student_id,
      (SELECT count(*) FROM arena_answers a WHERE a.room_id = p.room_id AND a.student_id = p.student_id AND a.q_index = ${room.q_index})::int AS answered,
      (SELECT coalesce(sum(points), 0) FROM arena_answers a WHERE a.room_id = p.room_id AND a.student_id = p.student_id)::int AS score
    FROM arena_players p JOIN students s ON s.id = p.student_id WHERE p.room_id = ${room.id} ORDER BY s.nickname`) as
    { team: number | null; nickname: string; student_id: number; answered: number; score: number }[];
  const teams = [0, 1].map((k) => {
    const m = rows.filter((r) => r.team === k);
    return { no: k, name: TUG_NAMES[k], color: TUG_COLORS[k], members: m.map((r) => r.nickname), size: m.length,
      answered: m.filter((r) => r.answered).length, top: [...m].sort((x, y) => y.score - x.score).slice(0, 3).map((r) => r.nickname) };
  });
  const me = sid ? rows.find((r) => r.student_id === sid) : undefined;
  return {
    rope: room.rope, lastPull: room.last_pull, line: LINE, last: room.q_index >= room.q_ids.length - 1,
    teams, unassigned: rows.filter((r) => r.team === null).map((r) => r.nickname),
    winner: room.status === "ended" || room.status === "closed" ? winner(room.rope) : undefined,
    myTeam: me?.team ?? null,
    duel: room.status === "duel" || room.duel ? await duelView(room, sid) : null,
    members: room.status === "duel" ? [0, 1].map((k) => rows.filter((r) => r.team === k).sort((x, y) => y.score - x.score).map((r) => ({ sid: r.student_id, name: r.nickname, score: r.score }))) : undefined,
  };
}

/** Winners get `win`; the other team gets `lose` (only members with at least one correct answer). A draw: everyone with a correct answer gets `win`. */
export async function awardTug(room: Room, win: number, lose: number) {
  const w = winner(room.rope);
  const rows = (await db()`SELECT p.student_id, p.team, count(a.*) FILTER (WHERE a.correct)::int AS correct
    FROM arena_players p LEFT JOIN arena_answers a ON a.room_id = p.room_id AND a.student_id = p.student_id
    WHERE p.room_id = ${room.id} AND p.team IS NOT NULL GROUP BY p.student_id, p.team`) as { student_id: number; team: number; correct: number }[];
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const give = rows.flatMap((r) => {
    const won = w === null ? r.correct > 0 : r.team === w;
    const pts = won ? win : r.correct > 0 ? lose : 0;
    if (pts <= 0) return [];
    const why = `Class Clash · Tarik Tali · ${w === null ? "draw" : won ? "winning team" : "took part"}, ${TUG_NAMES[r.team]} (${room.title})`;
    return [{ sid: r.student_id, pts, why }];
  });
  if (give.length)
    await db()`INSERT INTO cp_entries(student_id, points, reason, kind, status, class_date, reviewed_at)
      SELECT *, 'manual', 'approved', ${today}::date, now() FROM unnest(${give.map((x) => x.sid)}::int[], ${give.map((x) => x.pts)}::int[], ${give.map((x) => x.why)}::text[])`;
  return give.length;
}

/* ------------------------------ Champion duel (tie-breaker) ------------------------------ */
/**
 * If the knot is exactly in the middle after the last question, the game goes to a duel instead of a draw:
 * each team names one champion (the lecturer taps them on the projector), then they answer one sudden-death
 * question. Right beats wrong; if both are right, the faster wins; if neither is, another question.
 * Duel answers are stored with q_index 1000 + round and 0 points, so they don't change anyone's score.
 */
export type Duel = {
  phase: "pick" | "question" | "reveal";
  a: { sid: number; name: string } | null; // Kiri's champion
  b: { sid: number; name: string } | null; // Kanan's champion
  qid: number | null; startedAt: string | null; round: number; used: number[]; result: "a" | "b" | "none" | null;
};
const DUEL_BASE = 1000;
const saveDuel = (roomId: number, d: Duel) => db()`UPDATE arena_rooms SET duel = ${JSON.stringify(d)}::jsonb WHERE id = ${roomId}`;

export async function startDuel(room: Room) {
  const d: Duel = { phase: "pick", a: null, b: null, qid: null, startedAt: null, round: 0, used: [], result: null };
  await db()`UPDATE arena_rooms SET status = 'duel', duel = ${JSON.stringify(d)}::jsonb WHERE id = ${room.id} AND status = 'reveal'`;
}

export async function duelPick(room: Room, team: number, sid: number) {
  const d = room.duel as Duel;
  if (room.status !== "duel" || d.phase !== "pick") return "The champions are already chosen.";
  const p = (await db()`SELECT s.nickname, p.team FROM arena_players p JOIN students s ON s.id = p.student_id WHERE p.room_id = ${room.id} AND p.student_id = ${sid}`)[0];
  if (!p || p.team !== team) return "That student isn't in this team.";
  d[team === 0 ? "a" : "b"] = { sid, name: p.nickname };
  await saveDuel(room.id, d);
}

/** Start (or restart, after a round nobody won) the duel question. */
export async function duelQuestion(room: Room) {
  const d = room.duel as Duel;
  if (room.status !== "duel" || !d.a || !d.b || d.phase === "question") return "Choose both champions first.";
  const chapterOnly = room.title !== "Mixed chapters";
  // Same chapter and level as the game; if those run out, any level of that chapter.
  const lv = roomLevels(room);
  const pick = async (skipGame: boolean, sameLevel = true) => (await db()`SELECT id FROM arena_questions WHERE status = 'approved'
      AND (NOT ${chapterOnly}::boolean OR chapter = ${room.title}) AND NOT (id = ANY(${d.used}::int[]))
      AND (NOT ${sameLevel}::boolean OR level = ANY(${lv}::text[]))
      AND (NOT ${skipGame}::boolean OR NOT (id = ANY(${room.q_ids}::int[]))) ORDER BY random() LIMIT 1`)[0]?.id as number | undefined;
  const qid = (await pick(true)) ?? (await pick(false)) ?? (await pick(true, false)) ?? (await pick(false, false));
  if (!qid) return "No more questions left for the duel. End the game as a draw.";
  await saveDuel(room.id, { ...d, phase: "question", qid, startedAt: new Date().toISOString(), round: d.round + 1, used: [...d.used, qid], result: null });
}

export async function duelAnswer(room: Room, sid: number, choice: number) {
  const d = room.duel as Duel;
  if (room.status !== "duel" || d.phase !== "question" || !d.qid) return "The duel question isn't open.";
  if (d.a?.sid !== sid && d.b?.sid !== sid) return "Only the two champions answer in the duel. Cheer them on!";
  const q = (await db()`SELECT options, answer, time_limit FROM arena_questions WHERE id = ${d.qid}`)[0];
  if (!q || !(choice >= 0 && choice < q.options.length)) return "Invalid answer.";
  const ms = Date.now() - Date.parse(d.startedAt!);
  if (ms > (q.time_limit + 1.5) * 1000) return "Time's up.";
  const ins = await db()`INSERT INTO arena_answers(room_id, student_id, q_index, choice, correct, ms, points)
    VALUES (${room.id}, ${sid}, ${DUEL_BASE + d.round}, ${choice}, ${choice === q.answer}, ${ms}, 0) ON CONFLICT DO NOTHING RETURNING 1`;
  if (!ins.length) return "You already answered.";
}

/** Show the duel answer; decide the winner, or leave it open for another question. */
export async function duelReveal(room: Room) {
  const d = room.duel as Duel;
  if (room.status !== "duel" || d.phase !== "question") return;
  const result = await duelResult(room, d);
  const flip = await db()`UPDATE arena_rooms SET duel = ${JSON.stringify({ ...d, phase: "reveal", result })}::jsonb
    WHERE id = ${room.id} AND status = 'duel' AND duel->>'phase' = 'question' RETURNING 1`;
  if (flip.length && result !== "none")
    // The knot moves one step to the winner's side, so the winner is recorded like any other game.
    await db()`UPDATE arena_rooms SET rope = ${result === "a" ? -1 : 1}, last_pull = 0 WHERE id = ${room.id}`;
}

async function duelResult(room: Room, d: Duel): Promise<Duel["result"]> {
  const ans = (await db()`SELECT student_id, correct, ms FROM arena_answers WHERE room_id = ${room.id} AND q_index = ${DUEL_BASE + d.round}`) as { student_id: number; correct: boolean; ms: number }[];
  const A = ans.find((x) => x.student_id === d.a!.sid), B = ans.find((x) => x.student_id === d.b!.sid);
  const ok = (x?: { correct: boolean }) => !!x?.correct;
  return ok(A) && ok(B) ? (A!.ms <= B!.ms ? "a" : "b") : ok(A) ? "a" : ok(B) ? "b" : "none";
}

/**
 * Fix the duel question's answer key after its reveal (answer = the right option, null = cancel it). The two
 * champions' answers are marked again and the winner decided again; a cancelled question has no winner, so the
 * lecturer asks the next duel question. Only while the duel is on screen (before See final results).
 */
export async function duelFix(room: Room, answer: number | null, bank: boolean) {
  const d = room.duel as Duel | null;
  if (room.status !== "duel" || !d || d.phase !== "reveal" || !d.qid) return "You can fix the duel question only while its answer is on screen.";
  const q = (await db()`SELECT options, time_limit FROM arena_questions WHERE id = ${d.qid}`)[0];
  if (!q) return "Question not found.";
  if (answer !== null && !(answer >= 0 && answer < q.options.length)) return "Invalid answer.";
  const key = DUEL_BASE + d.round;
  await saveFix(room.id, key, d.qid, answer, bank);
  await remark(room.id, key, answer, q.time_limit, false);
  const result = await duelResult(room, d);
  await db()`UPDATE arena_rooms SET duel = ${JSON.stringify({ ...d, result })}::jsonb, rope = ${result === "a" ? -1 : result === "b" ? 1 : 0}, last_pull = 0
    WHERE id = ${room.id} AND status = 'duel'`;
}

/** Duel details for a screen. The correct answer is only included after the reveal. */
export async function duelView(room: Room, sid?: number) {
  const d = room.duel as Duel | null;
  if (!d) return null;
  const q = d.qid ? (await db()`SELECT question, options, answer, time_limit FROM arena_questions WHERE id = ${d.qid}`)[0] : null;
  const ans = d.round ? (await db()`SELECT student_id, choice, correct, ms FROM arena_answers WHERE room_id = ${room.id} AND q_index = ${DUEL_BASE + d.round}`) as any[] : [];
  const side = (c: Duel["a"]) => {
    if (!c) return null;
    const x = ans.find((y) => y.student_id === c.sid);
    return { name: c.name, sid: c.sid, answered: !!x, choice: d.phase === "reveal" ? x?.choice ?? null : null, correct: d.phase === "reveal" ? !!x?.correct : null, ms: d.phase === "reveal" ? x?.ms ?? null : null };
  };
  return {
    phase: d.phase, round: d.round, result: d.result, startedAt: d.startedAt,
    a: side(d.a), b: side(d.b),
    question: q && d.phase !== "pick" ? { text: q.question, options: q.options, limit: q.time_limit, answer: d.phase === "reveal" ? answerFor(room, DUEL_BASE + d.round, q.answer) : null,
      fixed: d.phase === "reveal" && !!room.fixes?.[String(DUEL_BASE + d.round)] } : null,
    me: sid === undefined ? undefined : { champion: d.a?.sid === sid ? "a" : d.b?.sid === sid ? "b" : null, answered: ans.some((y) => y.student_id === sid) },
  };
}
