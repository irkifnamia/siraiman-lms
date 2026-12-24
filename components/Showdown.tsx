"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Check, Crown, Gift, Loader2, Play, SkipForward, Swords, UserX, X } from "lucide-react";
import { MathText } from "@/components/MathText";
import { OPT_COLORS } from "@/lib/arenaUi";
import { BRAND } from "@/lib/brand";
import { FixAnswer } from "@/components/FixAnswer";
import type { ShowdownView } from "@/lib/showdown";

const L = ["A", "B", "C", "D"];
const secs = (ms: number | null) => (ms === null ? "" : `${(ms / 1000).toFixed(1)} s`);
type Room = { id: number; title: string; status: string; index: number; startedAt: string | null };
type Act = (op: string, extra?: Record<string, unknown>) => Promise<any>;

const whyLine = (s: ShowdownView) => {
  const r = s.result;
  if (!r) return "";
  const names = s.finalists.filter((f) => r.outs.includes(f.sid)).map((f) => f.name).join(", ");
  if (r.why === "none") return "Nobody got it right, so nobody is out. Next question!";
  if (r.why === "slowest") return `Everyone got it right. ${names} was the slowest, so ${names} is out.`;
  return `${names} ${r.outs.length > 1 ? "are" : "is"} out.`;
};

/** Projector screen for a Reward Showdown. */
export function ShowdownHost({ room, s, act, busy, now }: { room: Room; s: ShowdownView; act: Act; busy: boolean; now: number }) {
  const q = s.question;
  const left = s.finalists.filter((f) => f.out === null);
  const remaining = room.status === "question" && room.startedAt && q ? Math.max(0, q.limit - (now - Date.parse(room.startedAt)) / 1000) : null;
  const done = useRef(-1);
  // Show the answer by itself once every finalist still in has answered, or time is up.
  useEffect(() => {
    if (room.status !== "question" || done.current === room.index) return;
    if (left.every((f) => f.answered) || (remaining !== null && remaining <= 0)) {
      done.current = room.index;
      setTimeout(() => act("reveal"), remaining !== null && remaining <= 0 ? 600 : 1000);
    }
  }, [room.status, room.index, left, remaining, act]);

  const Card = ({ f }: { f: ShowdownView["finalists"][number] }) => {
    const out = f.out !== null, justOut = room.status === "reveal" && !!s.result?.outs.includes(f.sid), won = s.winner?.sid === f.sid;
    return (
      <div className={`card flex-1 min-w-[12rem] p-[1.1vw] text-center transition-all ${won ? "ring-[6px] ring-marigold" : ""} ${out && !justOut ? "opacity-40" : ""}`}
        style={{ borderTop: `8px solid ${won ? "#f5b324" : out ? "#94a3b8" : "#0d8078"}` }}>
        <div className="font-extrabold text-ink text-[clamp(20px,2.6vw,50px)] leading-tight truncate">{won && "👑 "}{f.name}</div>
        {room.status === "lobby" ? (
          <button onClick={() => act("absent", { sid: f.sid })} disabled={busy} className="mt-1 text-[clamp(11px,1vw,18px)] text-slate-500 underline">
            {out ? "Not here · tap if here" : "Tap if not here"}
          </button>
        ) : out ? (
          <div className={`text-[clamp(12px,1.1vw,20px)] font-semibold ${justOut ? "text-rose-600" : "text-slate-400"}`}>{f.out === 0 ? "Not here" : justOut ? "Out!" : `Out in Q${f.out}`}</div>
        ) : room.status === "question" ? (
          <div className="text-[clamp(12px,1.1vw,20px)] text-slate-500">{f.answered ? "✓ Answered" : "Thinking…"}</div>
        ) : null}
        {room.status === "reveal" && f.choice !== null && (
          <div className={`text-[clamp(12px,1.2vw,22px)] font-bold ${f.correct ? "text-emerald-600" : "text-rose-600"}`}>{L[f.choice]} · {f.correct ? `Correct · ${secs(f.ms)}` : "Wrong"}</div>
        )}
        {room.status === "reveal" && f.choice === null && (f.out === null || justOut) && <div className="text-[clamp(12px,1.2vw,22px)] font-bold text-rose-600">No answer</div>}
      </div>
    );
  };

  if (room.status === "ended" || room.status === "closed") return (
    <div className="flex-1 flex flex-col items-center justify-center gap-[2vw] text-center pb-6">
      {s.winner ? (<>
        <div className="text-[clamp(50px,7vw,140px)]">🏆</div>
        <div className="text-slate-500 text-[clamp(14px,1.4vw,26px)]">{s.label} reward winner · {s.total} CP</div>
        <div className="font-extrabold text-ink text-[clamp(36px,6vw,120px)] leading-none">{s.winner.name}</div>
        <p className="text-slate-500 text-[clamp(12px,1.1vw,20px)]">{s.saved ? "Saved as the class's winner on the Rewards page ✓" : "This tie was already settled, so the Rewards page wasn't changed."}</p>
      </>) : (<>
        <div className="font-extrabold text-ink text-[clamp(26px,3.4vw,64px)]">Showdown ended without a winner</div>
        <p className="text-slate-500 text-[clamp(13px,1.2vw,22px)]">The tie stays open. Start another Showdown from the Rewards page.</p>
      </>)}
      <div className="flex gap-2">
        {room.status !== "closed" && <button onClick={() => act("close")} disabled={busy} className="btn-outline h-11 px-5"><X size={15} /> Close game for students</button>}
        <Link href="/admin/rewards" className="btn-primary h-11 px-5"><Gift size={15} /> Rewards page</Link>
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col gap-[1.2vw] pb-4">
      {room.status === "lobby" && (
        <div className="text-center">
          <div className="font-extrabold text-ink text-[clamp(28px,4vw,80px)]">⚔️ Reward Showdown</div>
          <div className="text-slate-500 text-[clamp(13px,1.3vw,24px)]">{s.label} · tied on {s.total} CP. Only the finalists answer. Wrong is out. If everyone is right, the slowest is out. Last one standing wins!</div>
          <div className="text-slate-400 text-[clamp(12px,1.1vw,20px)] mt-1">Everyone else: open {BRAND.short} → Class Clash to watch on your phone.</div>
        </div>
      )}
      <div className="flex flex-wrap items-stretch gap-[1vw]">
        {s.finalists.map((f) => <Card key={f.sid} f={f} />)}
        {room.status !== "lobby" && (
          <div className="grid place-items-center shrink-0 px-2">
            {room.status === "question" ? (
              <div className={`grid place-items-center rounded-full size-[clamp(72px,8vw,150px)] text-white font-extrabold num text-[clamp(28px,3.6vw,70px)] ${remaining !== null && remaining <= 5 ? "bg-rose-600 animate-pulse" : "bg-ink"}`}>{Math.ceil(remaining ?? 0)}</div>
            ) : <div className="text-[clamp(30px,4vw,80px)]">⚔️</div>}
            <div className="text-slate-400 text-[clamp(11px,.9vw,16px)] mt-1">Question {s.round}</div>
          </div>
        )}
      </div>

      {q && (<>
        <div className="card p-[1.6vw] text-ink text-[clamp(18px,2.4vw,46px)] font-semibold"><MathText text={q.text} /></div>
        <div className="grid sm:grid-cols-2 gap-[1vw]">
          {q.options.map((o, i) => {
            const rev = room.status === "reveal", right = q.answer === i;
            return (
              <div key={i} style={{ background: OPT_COLORS[i] }} className={`rounded-2xl text-white p-[1.1vw] flex items-center gap-[1vw] min-h-[9vh] ${rev && !right ? "opacity-30" : ""} ${rev && right ? "ring-[6px] ring-emerald-300" : ""}`}>
                <span className="grid place-items-center rounded-xl bg-white/20 size-[clamp(32px,3.4vw,64px)] font-extrabold text-[clamp(16px,1.9vw,36px)] shrink-0">{L[i]}</span>
                <span className="text-[clamp(15px,1.9vw,38px)] font-semibold"><MathText text={o} /></span>
                {rev && right && <Check size={30} className="ml-auto" />}
              </div>
            );
          })}
        </div>
      </>)}

      {room.status === "reveal" && (
        <div className={`rounded-2xl p-[1.2vw] text-center text-white font-extrabold text-[clamp(18px,2.2vw,42px)] ${s.winner ? "bg-marigold !text-ink" : "bg-ink"}`}>
          {s.winner ? `👑 ${s.winner.name} wins the Showdown!` : q?.answer === null ? "This question is cancelled, so nobody is out. Next question!" : whyLine(s)}
        </div>
      )}
      {room.status === "reveal" && q && (
        <div className="flex justify-center">
          <FixAnswer options={q.options} answer={q.answer} fixed={q.fixed ? (q.answer === null ? "cancel" : "answer") : null} scored={false} busy={busy}
            note="Anyone knocked out by this question comes back, and the round is decided again (a winner it crowned is taken off the reward day first)."
            run={(answer, bank) => act("fix", { answer, bank })} />
        </div>
      )}

      <div className="flex justify-center gap-2">
        {room.status === "lobby" && (
          <button onClick={() => act("start")} disabled={busy || !left.length} className="btn-primary h-14 px-8 text-[18px] rounded-xl">
            {busy ? <Loader2 className="animate-spin" /> : <Play size={20} />} Start the Showdown
          </button>
        )}
        {room.status === "question" && <button onClick={() => act("reveal")} disabled={busy} className="btn-outline h-11 px-5">Show answer now</button>}
        {room.status === "reveal" && (s.winner
          ? <button onClick={() => act("end")} disabled={busy} className="btn-primary h-12 px-6 text-[16px]"><Crown size={18} /> Show the winner</button>
          : <button onClick={() => act("next")} disabled={busy} className="btn-primary h-12 px-6 text-[16px]">{busy ? <Loader2 className="animate-spin" /> : <SkipForward size={18} />} Next question</button>)}
        {!s.winner && room.status !== "lobby" && (
          <button onClick={() => confirm("End the Showdown without a winner? The tie stays open.") && act("end")} disabled={busy} className="btn-ghost h-11"><UserX size={15} /> End without a winner</button>
        )}
      </div>
    </div>
  );
}

/** A student's phone during a Reward Showdown: finalists answer, everyone else watches. */
export function ShowdownPhone({ room, s, post, busy, preview, now }: { room: Room; s: ShowdownView; post: (b: Record<string, unknown>) => Promise<any>; busy: boolean; preview: boolean; now: number }) {
  const q = s.question, me = s.me;
  const remaining = room.status === "question" && room.startedAt && q ? Math.max(0, q.limit - (now - Date.parse(room.startedAt)) / 1000) : 0;
  const names = s.finalists.filter((f) => f.out === null).map((f) => f.name);
  const iWon = !!me?.won;
  return (
    <div>
      <div className="rounded-2xl bg-ink text-white p-4 text-center mb-3">
        <div className="text-[13px] opacity-80">{s.label} reward · tie on {s.total} CP</div>
        <div className="text-[20px] font-extrabold">⚔️ Reward Showdown</div>
        <div className="mt-1 text-[13.5px]">{names.join(" · ") || "–"}</div>
      </div>

      {room.status === "lobby" && (
        <div className="card p-6 text-center text-[14px] text-slate-600">
          {me?.finalist ? <><b className="block text-ink text-[16px] mb-1">You&apos;re a finalist! 🔥</b>Keep this page open. Answer fast when the question appears.</> : "Look at the projector. The Showdown starts soon."}
        </div>
      )}

      {q && (room.status === "question" || room.status === "reveal") && (<>
        <div className="card p-4 text-[15px] text-ink font-medium mb-3"><MathText text={q.text} /></div>
        {room.status === "question" && <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-3"><div className={`h-full rounded-full transition-[width] duration-200 ${remaining <= 5 ? "bg-rose-500" : "bg-ink"}`} style={{ width: `${(remaining / q.limit) * 100}%` }} /></div>}
        {room.status === "question" && me?.finalist && !me.out && !me.answered && (
          <div className="space-y-2.5">
            {q.options.map((o, i) => (
              <button key={i} onClick={() => post({ op: "sdAnswer", choice: i, index: room.index })} disabled={busy || preview || remaining <= 0} style={{ background: OPT_COLORS[i] }}
                className="w-full rounded-xl text-white p-3.5 min-h-16 flex items-center gap-3 text-left active:scale-[.98] transition-transform disabled:opacity-60">
                <span className="grid place-items-center rounded-lg bg-white/25 size-10 font-extrabold text-[18px] shrink-0">{L[i]}</span>
                <span className="text-[15px] font-semibold"><MathText text={o} /></span>
              </button>
            ))}
          </div>
        )}
        {room.status === "question" && me?.finalist && !me.out && me.answered && <div className="card p-6 text-center font-semibold text-ink">Answer locked in. Look at the projector!</div>}
        {room.status === "question" && me?.finalist && me.out && <div className="card p-6 text-center text-[14px] text-slate-600">You&apos;re out of this Showdown. Well played! Cheer on the others 📣</div>}
        {room.status === "question" && !me?.finalist && <div className="card p-6 text-center text-[14px] text-slate-600">Only the finalists answer. Cheer them on! 📣</div>}
        {room.status === "reveal" && (
          <div className={`rounded-2xl p-6 text-center ${s.winner ? "bg-marigold text-ink" : "bg-slate-700 text-white"}`}>
            <p className="text-[19px] font-extrabold">{s.winner ? `👑 ${s.winner.name} wins the Showdown!` : q.answer === null ? "This question is cancelled, so nobody is out." : whyLine(s)}</p>
            {q.answer !== null && <p className="text-[14px] mt-1">Answer: {L[q.answer]}. <MathText text={q.options[q.answer]} /></p>}
          </div>
        )}
      </>)}

      {room.status === "ended" && (
        <div className={`rounded-2xl p-8 text-center ${s.winner ? "graph-teal text-white" : "card text-ink"}`}>
          {s.winner ? (<>
            <p className="text-[44px]">🏆</p>
            <p className="text-[22px] font-extrabold">{iWon ? "You won the reward!" : `${s.winner.name} wins the ${s.label} reward!`}</p>
            <p className="text-[12.5px] opacity-80 mt-2">{BRAND.teacher} will give the reward.</p>
          </>) : <p className="font-semibold">The Showdown has ended.</p>}
        </div>
      )}
      {!me?.finalist && room.status !== "ended" && <p className="text-center text-[12px] text-slate-400 mt-3"><Swords size={12} className="inline" /> Ties for the reward are settled here, live in class.</p>}
    </div>
  );
}
