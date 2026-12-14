import { db } from "./db";
import type { Room } from "./arena";

/**
 * Bridge Builder (team mode of the In-Class Arena).
 * Each team builds bridges one after another. A bridge is a worked solution: its steps plus a few wrong
 * steps are shuffled into cards and dealt across the team's online phones, so members must talk to
 * pick the next step. Right step = plank; wrong or too-early step = crack; 3 cracks = collapse (same
 * bridge starts again, re-dealt). First team to build `target` bridges wins.
 * Every change to a team row is guarded by `ver` so two members tapping at once can't both count.
 */
export const TEAM_NAMES = ["Red", "Blue", "Amber", "Green"];
export const TEAM_COLORS = ["#e11d48", "#2563eb", "#d97706", "#059669"];
export const MAX_CRACKS = 3;
const ONLINE = "12 seconds";

type Card = { t: string; k: number }; // k = position in the working, -1 = a wrong step
export type Team = {
  id: number; room_id: number; team_no: number; pos: number; laid: number; cracks: number; built: number; collapses: number;
  cards: Card[]; used: number[]; deal: Record<string, number>; event: any; ver: number; finished_at: string | null;
};
type Puzzle = { id: number; problem: string; steps: string[]; wrongs: string[] };

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

export async function puzzleAt(room: Room, pos: number): Promise<Puzzle | undefined> {
  if (!room.q_ids.length) return undefined;
  const id = room.q_ids[pos % room.q_ids.length];
  return (await db()`SELECT id, problem, steps, wrongs FROM arena_puzzles WHERE id = ${id}`)[0] as Puzzle | undefined;
}

export async function getTeams(roomId: number): Promise<Team[]> {
  return (await db()`SELECT * FROM arena_teams WHERE room_id = ${roomId} ORDER BY team_no`) as Team[];
}

async function members(roomId: number) {
  return (await db()`SELECT p.student_id, p.team, s.nickname, (p.last_seen > now() - ${ONLINE}::interval) AS online
    FROM arena_players p JOIN students s ON s.id = p.student_id WHERE p.room_id = ${roomId} ORDER BY s.nickname`) as
    { student_id: number; team: number | null; nickname: string; online: boolean }[];
}

/** Online members of a team (everyone in the team if nobody shows as online yet). */
async function dealTo(roomId: number, teamNo: number) {
  const m = (await members(roomId)).filter((x) => x.team === teamNo);
  const on = m.filter((x) => x.online);
  return (on.length ? on : m).map((x) => x.student_id);
}

/** Deal the cards that are still in play round-robin to the given members. */
function deal(cards: Card[], used: number[], sids: number[]) {
  const out: Record<string, number> = {};
  const who = shuffle(sids);
  if (!who.length) return out;
  shuffle(cards.map((_, i) => i).filter((i) => !used.includes(i))).forEach((ci, n) => (out[ci] = who[n % who.length]));
  return out;
}

async function freshCards(room: Room, pos: number) {
  const p = await puzzleAt(room, pos);
  if (!p) return [] as Card[];
  return shuffle([...p.steps.map((t, k) => ({ t, k })), ...p.wrongs.map((t) => ({ t, k: -1 }))]);
}

/** Write a team's new state if nobody else changed it first. Returns false on a clash. */
async function save(t: Team, n: Partial<Team>) {
  const x = { ...t, ...n };
  const r = await db()`UPDATE arena_teams SET pos = ${x.pos}, laid = ${x.laid}, cracks = ${x.cracks}, built = ${x.built}, collapses = ${x.collapses},
      cards = ${JSON.stringify(x.cards)}::jsonb, used = ${x.used}::int[], deal = ${JSON.stringify(x.deal)}::jsonb, event = ${x.event ? JSON.stringify(x.event) : null}::jsonb,
      finished_at = ${x.finished_at}, ver = ver + 1
    WHERE id = ${t.id} AND ver = ${t.ver} RETURNING 1`;
  return r.length > 0;
}

/** Lobby: split everyone who has joined into teams at random (evenly). Can be pressed again to re-mix. */
export async function makeTeams(room: Room) {
  const ps = shuffle(await members(room.id));
  const n = Math.max(1, Math.min(room.teams, ps.length || 1));
  for (let i = 0; i < ps.length; i++)
    await db()`UPDATE arena_players SET team = ${i % n} WHERE room_id = ${room.id} AND student_id = ${ps[i].student_id}`;
  await db()`DELETE FROM arena_teams WHERE room_id = ${room.id} AND team_no >= ${n}`;
  for (let k = 0; k < n; k++)
    await db()`INSERT INTO arena_teams(room_id, team_no) VALUES (${room.id}, ${k}) ON CONFLICT (room_id, team_no) DO NOTHING`;
}

/** Put a late joiner in the smallest team; during the game, re-deal that team so they get cards. */
export async function placeLateJoiner(room: Room, sid: number) {
  const teams = await getTeams(room.id);
  if (!teams.length) return;
  const me = (await db()`SELECT team FROM arena_players WHERE room_id = ${room.id} AND student_id = ${sid}`)[0];
  if (me?.team !== null && me?.team !== undefined) return;
  const m = await members(room.id);
  const size = (k: number) => m.filter((x) => x.team === k).length;
  const k = teams.map((t) => t.team_no).sort((a, b) => size(a) - size(b))[0];
  await db()`UPDATE arena_players SET team = ${k} WHERE room_id = ${room.id} AND student_id = ${sid}`;
  if (room.status === "question") await redeal(room, k, null);
}

/** Start: make teams if needed, place anyone unassigned, then give every team its first bridge. */
export async function startBridge(room: Room) {
  if (!(await getTeams(room.id)).length) await makeTeams(room);
  for (const p of await members(room.id)) if (p.team === null) await placeLateJoiner(room, p.student_id);
  for (const t of await getTeams(room.id)) {
    const cards = await freshCards(room, 0);
    await save(t, { pos: 0, laid: 0, cracks: 0, built: 0, collapses: 0, cards, used: [], deal: deal(cards, [], await dealTo(room.id, t.team_no)), event: null, finished_at: null });
  }
  await db()`UPDATE arena_rooms SET status = 'question', q_started_at = now() WHERE id = ${room.id}`;
}

/** Re-deal the cards still in play to the team's online members (the "lost a member" button). */
export async function redeal(room: Room, teamNo: number, by: string | null) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const t = (await getTeams(room.id)).find((x) => x.team_no === teamNo);
    if (!t || t.finished_at) return true;
    const ok = await save(t, { deal: deal(t.cards, t.used, await dealTo(room.id, teamNo)), event: by ? { type: "reshuffle", by, at: Date.now() } : t.event });
    if (ok) return true;
  }
  return false;
}

/** A member taps one of their cards. */
export async function tap(room: Room, sid: number, cardIdx: number): Promise<{ ok?: true; error?: string; result?: string }> {
  const me = (await db()`SELECT p.team, s.nickname FROM arena_players p JOIN students s ON s.id = p.student_id WHERE p.room_id = ${room.id} AND p.student_id = ${sid}`)[0];
  if (!me || me.team === null) return { error: "You're not in a team yet." };
  const t = (await getTeams(room.id)).find((x) => x.team_no === me.team);
  if (!t) return { error: "Team not found." };
  if (t.finished_at) return { error: "Your team has finished!" };
  if (t.deal[cardIdx] !== sid || t.used.includes(cardIdx)) return { error: "That card has moved. Check your cards again." };
  const p = await puzzleAt(room, t.pos);
  const card = t.cards[cardIdx];
  if (!p || !card) return { error: "Card not found." };
  const by = me.nickname as string;
  let n: Partial<Team>, result: string;

  if (card.k === t.laid) {
    const laid = t.laid + 1;
    if (laid < p.steps.length) {
      n = { laid, used: [...t.used, cardIdx], event: { type: "plank", by, at: Date.now() } };
      result = "plank";
    } else {
      const built = t.built + 1;
      if (built >= room.target) {
        n = { laid, built, used: [...t.used, cardIdx], deal: {}, finished_at: new Date().toISOString(), event: { type: "finished", by, at: Date.now() } };
        result = "finished";
      } else {
        const cards = await freshCards(room, t.pos + 1);
        n = { pos: t.pos + 1, laid: 0, cracks: 0, built, cards, used: [], deal: deal(cards, [], await dealTo(room.id, t.team_no)), event: { type: "built", by, at: Date.now() } };
        result = "built";
      }
    }
  } else {
    const cracks = t.cracks + 1;
    if (cracks >= MAX_CRACKS) {
      const cards = await freshCards(room, t.pos);
      n = { laid: 0, cracks: 0, collapses: t.collapses + 1, cards, used: [], deal: deal(cards, [], await dealTo(room.id, t.team_no)), event: { type: "collapse", by, at: Date.now() } };
      result = "collapse";
    } else {
      // A wrong step is thrown away; a right step picked too early stays in play for later.
      n = { cracks, used: card.k === -1 ? [...t.used, cardIdx] : t.used, event: { type: card.k === -1 ? "wrong" : "early", by, at: Date.now() } };
      result = card.k === -1 ? "wrong" : "early";
    }
  }
  if (!(await save(t, n))) return { error: "A teammate tapped at the same time. Try again." };
  if (result === "finished") {
    const left = (await getTeams(room.id)).filter((x) => !x.finished_at).length;
    if (!left) await db()`UPDATE arena_rooms SET status = 'ended' WHERE id = ${room.id} AND status = 'question'`;
  }
  return { ok: true, result };
}

/** Teams in finishing order: finished first (earliest wins), then most bridges, then most planks. */
export function ranked(teams: Team[]) {
  return [...teams].sort((a, b) => {
    if (a.finished_at && b.finished_at) return Date.parse(a.finished_at) - Date.parse(b.finished_at);
    if (a.finished_at || b.finished_at) return a.finished_at ? -1 : 1;
    return b.built - a.built || b.laid - a.laid || a.collapses - b.collapses;
  });
}

export async function hostView(room: Room) {
  const [teams, ms] = await Promise.all([getTeams(room.id), members(room.id)]);
  const order = ranked(teams).map((t) => t.team_no);
  const out = [];
  for (const t of teams) {
    const p = room.status === "lobby" ? undefined : await puzzleAt(room, t.pos);
    out.push({
      no: t.team_no, name: TEAM_NAMES[t.team_no], color: TEAM_COLORS[t.team_no],
      members: ms.filter((m) => m.team === t.team_no).map((m) => ({ name: m.nickname, online: m.online })),
      problem: p?.problem ?? null, steps: p?.steps.length ?? 0, laid: t.laid, cracks: t.cracks, built: t.built, collapses: t.collapses,
      finished: !!t.finished_at, rank: order.indexOf(t.team_no) + 1, event: t.event,
    });
  }
  return {
    now: Date.now(),
    room: { id: room.id, title: room.title, cls: room.class_code, status: room.status, mode: "bridge", target: room.target, teams: room.teams, startedAt: room.q_started_at, cpGiven: room.cp_given },
    teams: out,
    unassigned: ms.filter((m) => m.team === null).map((m) => ({ name: m.nickname, online: m.online })),
    players: ms.length,
  };
}

export async function studentView(room: Room, sid: number) {
  await db()`UPDATE arena_players SET last_seen = now() WHERE room_id = ${room.id} AND student_id = ${sid} AND last_seen < now() - interval '3 seconds'`;
  const [teams, ms] = await Promise.all([getTeams(room.id), members(room.id)]);
  const mine = ms.find((m) => m.student_id === sid);
  const base = {
    now: Date.now(),
    room: { id: room.id, title: room.title, status: room.status, mode: "bridge" as const, target: room.target, index: 0, total: 0, startedAt: room.q_started_at },
    joined: !!mine, players: ms.length,
  };
  if (!mine || mine.team === null) return { ...base, team: null };
  const t = teams.find((x) => x.team_no === mine.team);
  const p = t && room.status !== "lobby" ? await puzzleAt(room, t.pos) : undefined;
  const order = ranked(teams).map((x) => x.team_no);
  return {
    ...base,
    team: {
      no: mine.team, name: TEAM_NAMES[mine.team], color: TEAM_COLORS[mine.team],
      members: ms.filter((m) => m.team === mine.team).map((m) => ({ name: m.nickname, online: m.online, me: m.student_id === sid })),
      problem: p?.problem ?? null,
      done: p && t ? p.steps.slice(0, t.laid) : [],
      steps: p?.steps.length ?? 0, laid: t?.laid ?? 0, cracks: t?.cracks ?? 0, built: t?.built ?? 0,
      finished: !!t?.finished_at, rank: order.indexOf(mine.team) + 1, event: t?.event ?? null,
      cards: t && !t.finished_at ? Object.entries(t.deal).filter(([i, s]) => s === sid && !t.used.includes(Number(i))).map(([i]) => ({ i: Number(i), t: t.cards[Number(i)]?.t ?? "" })) : [],
    },
    race: teams.map((x) => ({ no: x.team_no, name: TEAM_NAMES[x.team_no], color: TEAM_COLORS[x.team_no], built: x.built, finished: !!x.finished_at })),
  };
}

/** Give class points to every member of each team by finishing place. Returns how many students got points. */
export async function awardTeams(room: Room, pts: number[]) {
  const teams = ranked(await getTeams(room.id));
  const ms = await members(room.id);
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const place = ["1st", "2nd", "3rd", "4th"];
  const rows: { sid: number; pts: number; why: string }[] = [];
  teams.forEach((t, i) => {
    const p = pts[i] ?? 0;
    if (p > 0) for (const m of ms.filter((x) => x.team === t.team_no))
      rows.push({ sid: m.student_id, pts: p, why: `In-Class Arena · Bridge Builder · ${place[i]} team, ${TEAM_NAMES[t.team_no]} (${room.title})` });
  });
  if (rows.length)
    await db()`INSERT INTO cp_entries(student_id, points, reason, kind, status, class_date, reviewed_at)
      SELECT *, 'manual', 'approved', ${today}::date, now() FROM unnest(${rows.map((x) => x.sid)}::int[], ${rows.map((x) => x.pts)}::int[], ${rows.map((x) => x.why)}::text[])`;
  return rows.length;
}
