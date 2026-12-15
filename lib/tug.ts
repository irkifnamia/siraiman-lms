import { db } from "./db";
import type { Room } from "./arena";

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
  await db()`UPDATE arena_rooms SET rope = 0, last_pull = 0 WHERE id = ${room.id}`;
}

/** Each team's strength for one question: average points per member, 0 to 1. */
async function strengths(room: Room, qIndex: number) {
  const rows = (await db()`SELECT p.team, count(*)::int AS members, coalesce(sum(a.points), 0)::int AS pts
    FROM arena_players p LEFT JOIN arena_answers a ON a.room_id = p.room_id AND a.student_id = p.student_id AND a.q_index = ${qIndex}
    WHERE p.room_id = ${room.id} AND p.team IS NOT NULL GROUP BY p.team`) as { team: number; members: number; pts: number }[];
  const s = [0, 0];
  for (const r of rows) s[r.team] = r.members ? r.pts / (r.members * 1000) : 0;
  return s;
}

/**
 * Called once, when a question is revealed: move the rope. Positive = toward Kanan (team 1).
 * If a team reaches its line, the game ends.
 */
export async function pull(room: Room) {
  const [a, b] = await strengths(room, room.q_index);
  const last = room.q_index >= room.q_ids.length - 1;
  const delta = Math.round((b - a) * PULL * (last ? 2 : 1));
  const rope = Math.max(-LINE, Math.min(LINE, room.rope + delta));
  await db()`UPDATE arena_rooms SET rope = ${rope}, last_pull = ${delta} WHERE id = ${room.id}`;
  if (Math.abs(rope) >= LINE) await db()`UPDATE arena_rooms SET status = 'ended' WHERE id = ${room.id} AND status = 'reveal'`;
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
