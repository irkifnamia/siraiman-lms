import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actingStudent, getSession, isAdmin } from "@/lib/auth";
import { GRACE, answerFor, fixKind, getRoom, lastRevealed, leaderboard, openRoomFor, questionAt, score, type Room } from "@/lib/arena";
import { fixQuestion } from "@/lib/arenaFix";
import * as bridge from "@/lib/bridge";
import * as tug from "@/lib/tug";
import * as showdown from "@/lib/showdown";

export const dynamic = "force-dynamic";
const json = (d: any, status = 200) => NextResponse.json(d, { status, headers: { "Cache-Control": "no-store" } });
const elapsedMs = (r: Room) => (r.q_started_at ? Date.now() - new Date(r.q_started_at).getTime() : 0);

/** GET ?room=ID → lecturer view of that room. GET (no room) → the signed-in student's view of their class's live game. */
export async function GET(req: NextRequest) {
  const roomId = Number(req.nextUrl.searchParams.get("room"));
  if (roomId) {
    if (!(await isAdmin(await getSession()))) return json({ error: "Not allowed" }, 403);
    const r = await getRoom(roomId);
    if (!r) return json({ error: "Game not found" }, 404);
    if (r.mode === "tug") return json({ ...(await hostView(r)), tug: await tug.tugInfo(r) });
    if (r.mode === "showdown") return json({ ...(await hostView(r)), players: [], showdown: await showdown.view(r) });
    return json(r.mode === "bridge" ? await bridge.hostView(r) : await hostView(r));
  }
  const s = await actingStudent();
  if (!s) return json({ error: "Please log in again." }, 401);
  const r = await openRoomFor(s.cls!);
  if (!r) return json({ room: null, now: Date.now() });
  if (r.mode === "tug") return json({ ...(await studentView(r, s.sid)), tug: await tug.tugInfo(r, s.sid) });
  // Showdown: the whole class watches without joining; only the finalists answer.
  if (r.mode === "showdown") return json({ now: Date.now(), room: { id: r.id, title: r.title, status: r.status, mode: r.mode, index: r.q_index, total: r.q_ids.length, startedAt: r.q_started_at },
    joined: true, showdown: await showdown.view(r, s.sid) });
  return json(r.mode === "bridge" ? await bridge.studentView(r, s.sid) : await studentView(r, s.sid));
}

async function hostView(r: Room) {
  const q = await questionAt(r);
  const showAnswer = r.status === "reveal" || r.status === "ended" || r.status === "closed";
  const [board, counts] = await Promise.all([
    leaderboard(r.id),
    db()`SELECT choice, count(*)::int AS n FROM arena_answers WHERE room_id = ${r.id} AND q_index = ${r.q_index} GROUP BY choice`,
  ]);
  const dist = [0, 0, 0, 0];
  for (const c of counts as any[]) dist[c.choice] = c.n;
  const over = r.status === "ended" || r.status === "closed";
  return {
    now: Date.now(),
    room: { id: r.id, title: r.title, cls: r.class_code, status: r.status, mode: r.mode, index: r.q_index, total: r.q_ids.length, startedAt: r.q_started_at, cpGiven: r.cp_given,
      canFix: (r.mode === "quiz" || r.mode === "tug") && !(r.mode === "tug" && r.duel) },
    question: q && r.status !== "lobby" ? { text: q.question, options: q.options, limit: q.time_limit,
      answer: showAnswer ? answerFor(r, r.q_index, q.answer) : null, fixed: showAnswer ? fixKind(r, r.q_index) : null, bank: showAnswer ? q.answer : null } : null,
    // On the final screen: every question played, so a wrong answer key can still be fixed after the game.
    rounds: over && (r.mode === "quiz" || r.mode === "tug") ? await rounds(r) : undefined,
    answered: dist.reduce((a, b) => a + b, 0),
    dist: showAnswer ? dist : null,
    players: board.map((b) => ({ id: b.student_id, name: b.nickname, score: b.score, correct: b.correct, rank: b.rank })),
  };
}

/** The questions of a game that have been revealed, with the answer that counts and how many picked each option. */
async function rounds(r: Room) {
  const upTo = Math.min(lastRevealed(r), r.q_ids.length - 1);
  if (upTo < 0) return [];
  const ids = r.q_ids.slice(0, upTo + 1);
  const [qs, counts] = await Promise.all([
    db()`SELECT id, question, options, answer FROM arena_questions WHERE id = ANY(${ids}::int[])`,
    db()`SELECT q_index, choice, count(*)::int AS n FROM arena_answers WHERE room_id = ${r.id} AND q_index <= ${upTo} GROUP BY q_index, choice`,
  ]);
  return ids.map((id, i) => {
    const q = (qs as any[]).find((x) => x.id === id);
    const dist = [0, 0, 0, 0];
    for (const c of counts as any[]) if (c.q_index === i) dist[c.choice] = c.n;
    return q ? { index: i, text: q.question as string, options: q.options as string[], answer: answerFor(r, i, q.answer), bank: q.answer as number, fixed: fixKind(r, i), dist } : null;
  }).filter(Boolean);
}

async function studentView(r: Room, sid: number) {
  const [joined, q, mine, board] = await Promise.all([
    db()`SELECT 1 FROM arena_players WHERE room_id = ${r.id} AND student_id = ${sid}`,
    questionAt(r),
    db()`SELECT choice, correct, points FROM arena_answers WHERE room_id = ${r.id} AND student_id = ${sid} AND q_index = ${r.q_index}`,
    r.status === "reveal" || r.status === "ended" ? leaderboard(r.id) : Promise.resolve([]),
  ]);
  const me = board.find((b) => b.student_id === sid);
  const a = mine[0] as any;
  return {
    now: Date.now(),
    room: { id: r.id, title: r.title, status: r.status, mode: r.mode, index: r.q_index, total: r.q_ids.length, startedAt: r.q_started_at },
    joined: joined.length > 0,
    players: (await db()`SELECT count(*)::int AS n FROM arena_players WHERE room_id = ${r.id}`)[0].n,
    question: q && (r.status === "question" || r.status === "reveal")
      ? { text: q.question, options: q.options, limit: q.time_limit, answer: r.status === "reveal" ? answerFor(r, r.q_index, q.answer) : null,
          fixed: r.status === "reveal" ? fixKind(r, r.q_index) : null } : null,
    mine: a ? { choice: a.choice, correct: r.status === "question" ? null : a.correct, points: r.status === "question" ? null : a.points } : null,
    me: me ? { score: me.score, rank: me.rank, of: board.length, correct: me.correct } : null,
  };
}

/** The fix's answer: an option index, or null when the lecturer cancels the question. */
const fixAnswer = (body: any): number | null => (body.answer === null || body.answer === undefined || body.answer === "cancel" ? null : Number(body.answer));

/** POST { op, ... } — lecturer: start / reveal / next / end / close / award; student: join / answer. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const op = String(body.op || "");

  if (op === "join" || op === "answer" || op === "tap" || op === "reshuffle" || op === "duelAnswer" || op === "sdAnswer") {
    const s = await actingStudent();
    if (!s) return json({ error: "Please log in again." }, 401);
    if (s.preview) return json({ error: "Student view is read-only." }, 403);
    const r = await openRoomFor(s.cls!);
    if (!r || r.id !== Number(body.room)) return json({ error: "This game has finished." }, 409);
    if (op === "join") {
      if (r.status === "ended") return json({ error: "This game has finished." }, 409);
      await db()`INSERT INTO arena_players(room_id, student_id) VALUES (${r.id}, ${s.sid}) ON CONFLICT DO NOTHING`;
      if (r.mode === "bridge") await bridge.placeLateJoiner(r, s.sid);
      if (r.mode === "tug") await tug.placeTug(r, s.sid);
      return json({ ok: true });
    }
    if (op === "sdAnswer") {
      if (r.mode !== "showdown") return json({ error: "No Showdown in this game." }, 409);
      const e = await showdown.answer(r, s.sid, Number(body.index), Number(body.choice));
      return e ? json({ error: e }, 409) : json({ ok: true });
    }
    if (r.mode === "showdown") return json({ error: "Only the finalists answer in the Showdown." }, 409);
    if (op === "duelAnswer") {
      if (r.mode !== "tug") return json({ error: "No duel in this game." }, 409);
      const e = await tug.duelAnswer(r, s.sid, Number(body.choice));
      return e ? json({ error: e }, 409) : json({ ok: true });
    }
    if (op === "tap" || op === "reshuffle") {
      if (r.mode !== "bridge" || r.status !== "question") return json({ error: "The game isn't running." }, 409);
      if (op === "tap") {
        const res = await bridge.tap(r, s.sid, Number(body.card));
        return res.error ? json(res, 409) : json(res);
      }
      const me = (await db()`SELECT p.team, s.nickname FROM arena_players p JOIN students s ON s.id = p.student_id WHERE p.room_id = ${r.id} AND p.student_id = ${s.sid}`)[0];
      if (!me || me.team === null) return json({ error: "You're not in a team yet." }, 409);
      return (await bridge.redeal(r, me.team, me.nickname)) ? json({ ok: true }) : json({ error: "Busy. Try again." }, 409);
    }
    const choice = Number(body.choice);
    if (r.status !== "question" || Number(body.index) !== r.q_index) return json({ error: "Time's up for this question." }, 409);
    const q = await questionAt(r);
    if (!q || !(choice >= 0 && choice < q.options.length)) return json({ error: "Invalid answer." }, 400);
    const ms = elapsedMs(r);
    if (ms > (q.time_limit + GRACE) * 1000) return json({ error: "Time's up for this question." }, 409);
    const correct = choice === answerFor(r, r.q_index, q.answer);
    await db()`INSERT INTO arena_players(room_id, student_id) VALUES (${r.id}, ${s.sid}) ON CONFLICT DO NOTHING`;
    const ins = await db()`INSERT INTO arena_answers(room_id, student_id, q_index, choice, correct, ms, points)
      VALUES (${r.id}, ${s.sid}, ${r.q_index}, ${choice}, ${correct}, ${Math.min(ms, q.time_limit * 1000)}, ${correct ? score(ms, q.time_limit) : 0})
      ON CONFLICT DO NOTHING RETURNING 1`;
    return ins.length ? json({ ok: true }) : json({ error: "You already answered." }, 409);
  }

  if (!(await isAdmin(await getSession()))) return json({ error: "Not allowed" }, 403);
  const r = await getRoom(Number(body.room));
  if (!r) return json({ error: "Game not found" }, 404);
  const last = r.q_index >= r.q_ids.length - 1;

  if (r.mode === "bridge") {
    switch (op) {
      case "teams":
        if (r.status === "lobby") await bridge.makeTeams(r);
        return json({ ok: true });
      case "start":
        if (r.status === "lobby") await bridge.startBridge(r);
        return json({ ok: true });
      case "award": {
        const claim = await db()`UPDATE arena_rooms SET cp_given = true WHERE id = ${r.id} AND NOT cp_given RETURNING 1`;
        if (!claim.length) return json({ error: "Class points were already given for this game." }, 409);
        const pts = (Array.isArray(body.pts) ? body.pts : []).map((x: any) => Math.max(0, Math.min(100, Math.round(Number(x) || 0))));
        return json({ ok: true, given: await bridge.awardTeams(r, pts) });
      }
    }
  }

  if (r.mode === "showdown") {
    let e: string | void = undefined;
    switch (op) {
      case "start": case "next": e = await showdown.nextQuestion(r); break;
      case "reveal": await showdown.reveal(r); break;
      case "absent": e = await showdown.toggleAbsent(r, Number(body.sid)); break;
      case "fix": e = await showdown.fixRound(r, fixAnswer(body), !!body.bank); break;
      case "end": await showdown.end(r); break;
      case "close": await db()`UPDATE arena_rooms SET status = 'closed' WHERE id = ${r.id}`; break;
      default: return json({ error: "Unknown action" }, 400);
    }
    return e ? json({ error: e }, 409) : json({ ok: true });
  }

  if (r.mode === "tug") {
    switch (op) {
      case "teams":
        if (r.status === "lobby") await tug.makeTugTeams(r);
        return json({ ok: true });
      case "start":
        if (r.status === "lobby") await tug.startTug(r);
        break; // then start like a quiz, below
      case "reveal": {
        // Only the request that actually flips question → reveal moves the rope, so a round pulls once.
        const flipped = await db()`UPDATE arena_rooms SET status = 'reveal', revealed = q_index WHERE id = ${r.id} AND status = 'question' RETURNING 1`;
        if (flipped.length) await tug.pull({ ...r, status: "reveal" });
        return json({ ok: true });
      }
      case "next":
        // A tie after the last question goes to the champion duel instead of ending as a draw.
        if (r.status === "reveal" && last && r.rope === 0) { await tug.startDuel(r); return json({ ok: true }); }
        break;
      case "duelPick": {
        const e = await tug.duelPick(r, Number(body.team), Number(body.sid));
        return e ? json({ error: e }, 409) : json({ ok: true });
      }
      case "duelQuestion": {
        const e = await tug.duelQuestion(r);
        return e ? json({ error: e }, 409) : json({ ok: true });
      }
      case "duelReveal":
        await tug.duelReveal(r);
        return json({ ok: true });
      case "duelFix": {
        const e = await tug.duelFix(r, fixAnswer(body), !!body.bank);
        return e ? json({ error: e }, 409) : json({ ok: true });
      }
      case "duelFinish":
        if (r.status === "duel") await db()`UPDATE arena_rooms SET status = 'ended' WHERE id = ${r.id}`;
        return json({ ok: true });
      case "award": {
        const claim = await db()`UPDATE arena_rooms SET cp_given = true WHERE id = ${r.id} AND NOT cp_given RETURNING 1`;
        if (!claim.length) return json({ error: "Class points were already given for this game." }, 409);
        const n = (x: any) => Math.max(0, Math.min(100, Math.round(Number(x) || 0)));
        return json({ ok: true, given: await tug.awardTug(r, n(body.win), n(body.lose)) });
      }
    }
  }

  switch (op) {
    case "start":
      if (r.status === "lobby") await db()`UPDATE arena_rooms SET status = 'question', q_index = 0, q_started_at = now() WHERE id = ${r.id}`;
      break;
    case "reveal":
      if (r.status === "question") await db()`UPDATE arena_rooms SET status = 'reveal', revealed = q_index WHERE id = ${r.id} AND status = 'question'`;
      break;
    case "fix": {
      // A wrong answer key: mark that question again for everyone (body.answer = right option, or null to cancel it).
      const e = await fixQuestion(r, Number(body.index), fixAnswer(body), !!body.bank);
      return e ? json({ error: e }, 409) : json({ ok: true });
    }
    case "next":
      if (r.status === "reveal" && !last) await db()`UPDATE arena_rooms SET status = 'question', q_index = q_index + 1, q_started_at = now() WHERE id = ${r.id}`;
      else if (r.status === "reveal") await db()`UPDATE arena_rooms SET status = 'ended' WHERE id = ${r.id}`;
      break;
    case "end":
      if (r.status !== "closed") await db()`UPDATE arena_rooms SET status = 'ended' WHERE id = ${r.id}`;
      break;
    case "close":
      await db()`UPDATE arena_rooms SET status = 'closed' WHERE id = ${r.id}`;
      break;
    case "award": {
      if (r.cp_given) return json({ error: "Class points were already given for this game." }, 409);
      const pts = [body.first, body.second, body.third, body.rest].map((x: any) => Math.max(0, Math.min(100, Math.round(Number(x) || 0))));
      const board = await leaderboard(r.id);
      const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
      const place = ["1st", "2nd", "3rd"];
      const rows = board
        .filter((b) => b.correct > 0)
        .map((b) => ({ sid: b.student_id, pts: b.rank <= 3 ? pts[b.rank - 1] : pts[3], why: `Class Clash · ${b.rank <= 3 ? place[b.rank - 1] + " place" : "took part"} (${r.title})` }))
        .filter((x) => x.pts > 0);
      const claim = await db()`UPDATE arena_rooms SET cp_given = true WHERE id = ${r.id} AND NOT cp_given RETURNING 1`;
      if (!claim.length) return json({ error: "Class points were already given for this game." }, 409);
      if (rows.length)
        await db()`INSERT INTO cp_entries(student_id, points, reason, kind, status, class_date, reviewed_at)
          SELECT * , 'manual', 'approved', ${today}::date, now() FROM unnest(${rows.map((x) => x.sid)}::int[], ${rows.map((x) => x.pts)}::int[], ${rows.map((x) => x.why)}::text[])`;
      return json({ ok: true, given: rows.length });
    }
    default:
      return json({ error: "Unknown action" }, 400);
  }
  return json({ ok: true });
}
