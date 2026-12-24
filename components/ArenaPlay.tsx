"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, Swords, Trophy, X } from "lucide-react";
import { MathText } from "@/components/MathText";
import { OPT_COLORS } from "@/lib/arenaUi";
import { BridgePlay } from "@/components/Bridge";
import { TugDuelPhone, TugPhoneBar, type TugInfo } from "@/components/Tug";
import { ShowdownPhone } from "@/components/Showdown";
import { BRAND } from "@/lib/brand";

const L = ["A", "B", "C", "D"];
type View = {
  now: number;
  room: { id: number; title: string; status: string; mode?: string; index: number; total: number; startedAt: string | null } | null;
  joined?: boolean;
  players?: number;
  question?: { text: string; options: string[]; limit: number; answer: number | null; fixed?: "answer" | "cancel" | null } | null;
  mine?: { choice: number; correct: boolean | null; points: number | null } | null;
  me?: { score: number; rank: number; of: number; correct: number } | null;
};

/** Student's phone: join the class's live game and answer each question. */
export function ArenaPlay({ preview }: { preview: boolean }) {
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<{ index: number; choice: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const offset = useRef(0);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/arena", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Couldn't load the game.");
      offset.current = d.now - Date.now();
      setV(d); setErr("");
    } catch (e: any) { setErr(e.message || "Connection problem. Retrying…"); }
  }, []);

  const status = v?.room?.status;
  useEffect(() => {
    load();
    const t = setInterval(load, status === "question" || status === "reveal" || status === "duel" ? 1200 : 2000);
    return () => clearInterval(t);
  }, [load, status]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);

  const post = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const r = await fetch("/api/arena", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, room: v?.room?.id }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(d.error || "Something went wrong."); await load(); return false; }
      setErr(""); await load(); return d;
    } catch { setErr("No connection. Try again."); return false; }
    finally { setBusy(false); }
  };

  const answer = async (choice: number) => {
    if (!v?.room || busy) return;
    setPicked({ index: v.room.index, choice });
    if (!(await post({ op: "answer", choice, index: v.room.index }))) setPicked(null);
  };

  const tg: TugInfo | null = (v as any)?.room?.mode === "tug" ? (v as any).tug : null;
  if (!v) return <div className="grid place-items-center h-48 text-slate-400">{err || <Loader2 className="animate-spin" />}</div>;
  const room = v.room, q = v.question;

  if (!room || room.status === "closed") return (
    <div className="card p-8 text-center">
      <Swords size={36} className="mx-auto text-brand-300" />
      <p className="mt-3 font-semibold text-ink">No live game right now</p>
      <p className="text-[13px] text-slate-500 mt-1">When {BRAND.teacher} starts one in class, it'll appear here. Keep this page open.</p>
    </div>
  );

  const Head = (
    <div className="flex items-center justify-between text-[12.5px] text-slate-500 mb-3">
      <span className="font-semibold text-ink truncate">{room.title}</span>
      {room.status !== "lobby" && room.status !== "ended" && <span className="num">Q {room.index + 1}/{room.total}</span>}
    </div>
  );

  if (room.mode === "showdown" && (v as any).showdown) return (
    <div><ShowdownPhone room={room} s={(v as any).showdown} post={post} busy={busy} preview={preview} now={now + offset.current} />{err && <p className="text-[12.5px] text-rose-600 mt-3">{err}</p>}</div>
  );

  if (v.joined && room.mode === "bridge") return <BridgePlay v={v as any} post={post} busy={busy} preview={preview} err={err} now={now + offset.current} />;

  if (!v.joined) return (
    <div className="card p-6 text-center">
      {Head}
      {room.status === "ended" ? <p className="text-slate-500 text-[14px]">This game has finished.</p> : (<>
        <Swords size={40} className="mx-auto text-brand-600" />
        <p className="mt-3 font-semibold text-ink text-[16px]">A live game is open!</p>
        <p className="text-[13px] text-slate-500 mt-1">{v.players} joined so far</p>
        <button onClick={() => post({ op: "join" })} disabled={busy || preview} className="btn-primary w-full h-12 text-[16px] mt-5 rounded-xl">
          {busy ? <Loader2 className="animate-spin" /> : <Swords size={18} />} Join
        </button>
        {preview && <p className="text-[12px] text-slate-400 mt-2">Student view is read-only.</p>}
      </>)}
      {err && <p className="text-[12.5px] text-rose-600 mt-3">{err}</p>}
    </div>
  );

  if (room.status === "lobby") return (
    <div>{tg && <TugPhoneBar info={tg} />}<div className="card p-8 text-center">
      {Head}
      <Check size={40} className="mx-auto text-emerald-600" />
      <p className="mt-3 font-semibold text-ink text-[16px]">You&apos;re in!</p>
      <p className="text-[13px] text-slate-500 mt-1">Look at the projector. The game starts soon · {v.players} joined</p>
    </div></div>
  );

  if (room.status === "duel" && tg?.duel) return (
    <div><TugPhoneBar info={tg} /><TugDuelPhone info={tg} post={post} busy={busy} preview={preview} now={now + offset.current} />{err && <p className="text-[12.5px] text-rose-600 mt-3">{err}</p>}</div>
  );

  if (room.status === "ended" && tg) {
    const won = tg.winner === null ? null : tg.winner === tg.myTeam;
    return (
      <div>
        <TugPhoneBar info={tg} />
        <div className={`rounded-2xl text-white p-8 text-center ${won === false ? "bg-slate-600" : "graph-teal"}`}>
          <p className="text-[44px]">{won === null ? "🤝" : won ? "🏆" : "💪"}</p>
          <p className="text-[22px] font-extrabold">{won === null ? "It's a draw!" : won ? "Your team won!" : `Team ${tg.teams[tg.winner!].name} won this time`}</p>
          {v.me && <p className="text-[13px] opacity-90 mt-1 num">You: {v.me.correct}/{room.total} correct · {v.me.score} points</p>}
          <p className="text-[12px] opacity-80 mt-4">Class points from this game will appear in Class points once {BRAND.teacher} gives them.</p>
        </div>
      </div>
    );
  }

  if (room.status === "ended") return (
    <div className="graph-teal rounded-2xl text-white p-8 text-center">
      <Trophy size={40} className="mx-auto text-marigold" />
      <p className="mt-3 text-[13px] text-brand-100">Final result · {room.title}</p>
      {v.me ? (<>
        <p className="text-[40px] font-extrabold leading-tight num">#{v.me.rank}<span className="text-[16px] font-medium text-brand-100"> of {v.me.of}</span></p>
        <p className="text-[14px] text-brand-100 num">{v.me.score} points · {v.me.correct}/{room.total} correct</p>
      </>) : <p className="mt-2">Thanks for playing!</p>}
      <p className="text-[12px] text-brand-100 mt-4">Class points from this game will appear in Class points once {BRAND.teacher} gives them.</p>
    </div>
  );

  if (!q) return <div className="grid place-items-center h-48 text-slate-400"><Loader2 className="animate-spin" /></div>;

  const remaining = room.status === "question" && room.startedAt
    ? Math.max(0, q.limit - (now + offset.current - new Date(room.startedAt).getTime()) / 1000) : 0;
  const mine = v.mine ?? (picked && picked.index === room.index ? { choice: picked.choice, correct: null, points: null } : null);

  return (
    <div>
      {tg && <TugPhoneBar info={tg} reveal={room.status === "reveal"} />}
      {Head}
      <div className="card p-4 text-[15px] text-ink font-medium mb-3"><MathText text={q.text} /></div>
      {room.status === "question" && (
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-3">
          <div className={`h-full rounded-full transition-[width] duration-200 ${remaining <= 5 ? "bg-rose-500" : "bg-brand-600"}`} style={{ width: `${(remaining / q.limit) * 100}%` }} />
        </div>
      )}

      {room.status === "question" && !mine && (
        <div className="grid grid-cols-1 gap-2.5">
          {q.options.map((o, i) => (
            <button key={i} onClick={() => answer(i)} disabled={busy || preview || remaining <= 0} style={{ background: OPT_COLORS[i] }}
              className="rounded-xl text-white p-3.5 min-h-16 flex items-center gap-3 text-left active:scale-[.98] transition-transform disabled:opacity-60">
              <span className="grid place-items-center rounded-lg bg-white/25 size-10 font-extrabold text-[18px] shrink-0">{L[i]}</span>
              <span className="text-[15px] font-semibold"><MathText text={o} /></span>
            </button>
          ))}
        </div>
      )}

      {room.status === "question" && mine && (
        <div className="card p-6 text-center">
          <div className="mx-auto grid place-items-center size-14 rounded-xl text-white font-extrabold text-[24px]" style={{ background: OPT_COLORS[mine.choice] }}>{L[mine.choice]}</div>
          <p className="mt-3 font-semibold text-ink">Answer locked in</p>
          <p className="text-[13px] text-slate-500">Wait for the answer on the projector…</p>
        </div>
      )}

      {room.status === "reveal" && q.fixed === "cancel" && (
        <div className="rounded-2xl p-6 text-center text-white bg-slate-600">
          <p className="text-[20px] font-extrabold">Question cancelled</p>
          <p className="text-[14px] mt-1">Your lecturer cancelled this question, so nobody gets points for it.</p>
          {v.me && !tg && <p className="text-[13px] mt-3 opacity-90 num">{v.me.score} points · #{v.me.rank} of {v.me.of}</p>}
        </div>
      )}
      {room.status === "reveal" && q.fixed !== "cancel" && (
        <div className={`rounded-2xl p-6 text-center text-white ${v.mine?.correct ? "bg-emerald-600" : "bg-rose-600"}`}>
          {q.fixed === "answer" && <p className="text-[12.5px] font-semibold mb-1 opacity-90">Answer corrected by your lecturer</p>}
          {v.mine ? (v.mine.correct ? <Check size={44} className="mx-auto" /> : <X size={44} className="mx-auto" />) : <X size={44} className="mx-auto" />}
          <p className="text-[22px] font-extrabold mt-1">{v.mine ? (v.mine.correct ? "Correct!" : "Not this time") : "Time's up"}</p>
          {v.mine?.correct && <p className="text-[15px] num">+{v.mine.points} points</p>}
          {!v.mine?.correct && q.answer !== null && <p className="text-[14px] mt-1">Answer: {L[q.answer]}. <MathText text={q.options[q.answer]} /></p>}
          {v.me && !tg && <p className="text-[13px] mt-3 opacity-90 num">{v.me.score} points · #{v.me.rank} of {v.me.of}</p>}
        </div>
      )}
      {err && <p className="text-[12.5px] text-rose-600 mt-3">{err}</p>}
    </div>
  );
}
