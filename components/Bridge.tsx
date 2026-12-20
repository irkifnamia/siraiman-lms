"use client";
import { useEffect, useState } from "react";
import { Gift, Loader2, Play, RefreshCw, Shuffle, Square, Users, Wifi, WifiOff, X } from "lucide-react";
import { MathText } from "@/components/MathText";

const MAX_CRACKS = 3;
type Ev = { type: string; by?: string; at: number } | null;

/** Text for a team event, shown for a few seconds after it happens. */
const evText = (e: Ev) => {
  if (!e) return "";
  const by = e.by ? `${e.by}: ` : "";
  return ({
    plank: `${by}plank laid ✓`, wrong: `${by}wrong step! crack 💥`, early: `${by}right step, too early! crack 💥`,
    collapse: `${by}3 cracks, the bridge collapsed! Start again`, built: `${by}bridge complete! 🎉`, finished: `${by}last bridge done! 🏁`,
    reshuffle: `${e.by ?? "Someone"} re-dealt the cards 🔀`,
  } as Record<string, string>)[e.type] ?? "";
};
const fresh = (e: Ev, now: number, ms = 3500) => !!e && now - e.at < ms;

/** The bridge: one plank per step across the river; cracks show on the next plank. */
export function BridgeSvg({ steps, laid, cracks, color, done, shake, className = "w-full h-auto" }: { steps: number; laid: number; cracks: number; color: string; done?: boolean; shake?: boolean; className?: string }) {
  const n = Math.max(1, steps), x0 = 70, x1 = 330, w = (x1 - x0) / n;
  const walker = done ? x1 + 25 : x0 - 14 + laid * w;
  return (
    <svg viewBox="0 0 400 150" className={`${className} block ${shake ? "animate-[shake_.4s_ease-in-out_2]" : ""}`} role="img" aria-label={`Bridge: ${laid} of ${steps} planks`}>
      <defs>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#bfe6fb" /><stop offset="1" stopColor="#e9f7fd" /></linearGradient>
      </defs>
      <rect width="400" height="150" fill="url(#sky)" />
      <path d="M0 78 Q 90 50 180 72 T 400 66 V 150 H0Z" fill="#9fd3c7" opacity=".7" />
      <rect x={x0} y="96" width={x1 - x0} height="54" fill="#2b77b5" />
      <path d={`M${x0} 112 q 20 -5 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 20 0`} stroke="#7fc0ea" strokeWidth="2" fill="none" opacity=".7" />
      <path d={`M0 86 H${x0} V150 H0Z`} fill="#6b7280" /><rect x="0" y="82" width={x0} height="6" fill="#4ade80" />
      <path d={`M${x1} 86 H400 V150 H${x1}Z`} fill="#6b7280" /><rect x={x1} y="82" width={400 - x1} height="6" fill="#4ade80" />
      <path d={`M${x0} 60 Q 200 ${done || laid ? 74 : 80} ${x1} 60`} stroke="#8b5a2b" strokeWidth="2" fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const x = x0 + i * w + 1.5;
        if (i < laid || done) return <rect key={i} x={x} y="84" width={w - 3} height="9" rx="1.5" fill="#a0652e" stroke="#6b3f17" strokeWidth="1" />;
        return <rect key={i} x={x} y="84" width={w - 3} height="9" rx="1.5" fill="none" stroke="#475569" strokeDasharray="3 3" opacity=".45" />;
      })}
      {!done && cracks > 0 && laid < n && Array.from({ length: cracks }, (_, c) => {
        const cx = x0 + laid * w + (w / (cracks + 1)) * (c + 1);
        return <path key={c} d={`M${cx - 6} 80 l4 6 -3 4 5 7`} stroke="#dc2626" strokeWidth="2.5" fill="none" strokeLinecap="round" />;
      })}
      <line x1={x1 + 48} y1="30" x2={x1 + 48} y2="84" stroke="#e5e7eb" strokeWidth="3" />
      <path d={`M${x1 + 50} 30 l22 8 -22 8z`} fill={done ? "#22c55e" : color} />
      <g transform={`translate(${walker} 58)`}>
        <circle cx="0" cy="0" r="7" fill="#f2c39b" />
        <rect x="-7" y="7" width="14" height="14" rx="4" fill={color} />
        <rect x="-5" y="20" width="4" height="7" fill="#1f2937" /><rect x="1" y="20" width="4" height="7" fill="#1f2937" />
      </g>
    </svg>
  );
}

const Cracks = ({ n }: { n: number }) => (
  <span className="inline-flex gap-0.5" title={`${n} of ${MAX_CRACKS} cracks`}>
    {Array.from({ length: MAX_CRACKS }, (_, i) => <span key={i} className={i < n ? "" : "grayscale opacity-30"}>💥</span>)}
  </span>
);
const Built = ({ built, target, color }: { built: number; target: number; color: string }) => (
  <span className="inline-flex gap-1 items-center">
    {Array.from({ length: target }, (_, i) => <span key={i} className="size-3 rounded-sm" style={{ background: i < built ? color : "#cbd5e1" }} />)}
  </span>
);

/* ------------------------------ Projector ------------------------------ */

type HostTeam = { no: number; name: string; color: string; members: { name: string; online: boolean }[]; problem: string | null; steps: number; laid: number; cracks: number; built: number; collapses: number; finished: boolean; rank: number; event: Ev };
export type BridgeHostData = { now: number; room: { id: number; title: string; cls: string; status: string; target: number; teams: number; cpGiven: boolean }; teams: HostTeam[]; unassigned: { name: string; online: boolean }[]; players: number };

export function BridgeHost({ v, act, busy, now }: { v: BridgeHostData; act: (op: string, extra?: Record<string, unknown>) => Promise<any>; busy: boolean; now: number }) {
  const { room, teams } = v;
  const PLACE = ["🥇 1st", "🥈 2nd", "🥉 3rd", "4th"];

  if (room.status === "lobby") return (
    <div className="flex-1 flex flex-col items-center gap-[1.5vw] py-4">
      <div className="graph-teal rounded-3xl text-white px-[4vw] py-[2vw] shadow-lg max-w-4xl w-full text-center">
        <div className="text-brand-100 text-[clamp(14px,1.4vw,26px)]">Open the app on your phone</div>
        <div className="font-extrabold text-[clamp(26px,4.5vw,88px)] leading-tight my-1">Class Clash → Join</div>
        <div className="text-brand-100 text-[clamp(13px,1.2vw,22px)]">🌉 Bridge Builder · {room.teams} teams · first to build {room.target} bridge{room.target > 1 ? "s" : ""} wins</div>
      </div>
      {teams.length ? (
        <div className={`grid gap-3 w-full ${teams.length > 2 ? "md:grid-cols-4 grid-cols-2" : "grid-cols-2"}`}>
          {teams.map((t) => (
            <div key={t.no} className="card overflow-hidden">
              <div className="px-3 py-2 text-white font-bold text-[clamp(14px,1.4vw,26px)]" style={{ background: t.color }}>Team {t.name} · {t.members.length}</div>
              <div className="p-3 flex flex-wrap gap-1.5">{t.members.map((m) => <span key={m.name} className="rounded-full bg-slate-100 px-2.5 py-1 text-[clamp(12px,1vw,18px)]">{m.name}</span>)}</div>
            </div>
          ))}
        </div>
      ) : null}
      {(v.unassigned.length > 0 || !teams.length) && (
        <div className="flex flex-wrap justify-center gap-2 max-w-5xl">
          {v.unassigned.length ? v.unassigned.map((p) => <span key={p.name} className="rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-[clamp(13px,1.2vw,22px)] font-medium text-ink">{p.name}</span>)
            : <span className="text-slate-400 text-[clamp(14px,1.3vw,24px)]">Waiting for students to join…</span>}
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={() => act("teams")} disabled={busy || !v.players} className="btn-outline h-12 px-5 text-[15px]"><Shuffle size={17} /> {teams.length ? "Re-mix teams" : "Make teams"}</button>
        <button onClick={() => act("start")} disabled={busy || !v.players} className="btn-primary h-12 px-7 text-[16px] rounded-xl">{busy ? <Loader2 className="animate-spin" /> : <Play size={19} />} Start race ({v.players})</button>
      </div>
    </div>
  );

  if (room.status === "question") return (
    <div className="flex-1 flex flex-col gap-2">
      <div className={`grid gap-[1vw] flex-1 ${teams.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {teams.map((t) => {
          const e = fresh(t.event, now) ? t.event : null;
          const on = t.members.filter((m) => m.online).length;
          return (
            <div key={t.no} className="card overflow-hidden flex flex-col" style={{ borderColor: t.color, borderWidth: 3 }}>
              <div className="flex items-center gap-2 px-3 py-1.5 text-white" style={{ background: t.color }}>
                <b className="text-[clamp(14px,1.5vw,28px)]">Team {t.name}</b>
                <span className="text-[clamp(11px,.9vw,16px)] opacity-90 inline-flex items-center gap-1"><Users size={14} /> {on}/{t.members.length}</span>
                <span className="ml-auto text-[clamp(12px,1.1vw,20px)] font-semibold">🌉 {t.built}/{room.target}</span>
              </div>
              <div className="px-3 pt-2 text-[clamp(12px,1.15vw,22px)] text-ink font-medium leading-snug min-h-[2.6em]">{t.finished ? <span className="text-emerald-700 font-bold">🏁 Finished · {PLACE[t.rank - 1]}</span> : t.problem && <MathText text={t.problem} />}</div>
              <div className="mx-2 rounded-md overflow-hidden bg-[#d3eefb]"><BridgeSvg className="w-full h-[min(25vh,22vw)]" steps={t.steps} laid={t.laid} cracks={t.cracks} color={t.color} done={t.finished} shake={e?.type === "collapse"} /></div>
              <div className="flex items-center gap-3 px-3 py-1.5 text-[clamp(11px,1vw,18px)] text-slate-600">
                <span className="num">Step {Math.min(t.laid + 1, t.steps)}/{t.steps}</span>
                <Cracks n={t.cracks} />
                <Built built={t.built} target={room.target} color={t.color} />
                <span className={`ml-auto truncate font-semibold ${e?.type === "plank" || e?.type === "built" || e?.type === "finished" ? "text-emerald-700" : "text-rose-600"}`}>{evText(e)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-end pb-1">
        <button onClick={() => confirm("End the race now and show the results?") && act("end")} disabled={busy} className="btn-ghost h-10"><Square size={15} /> End race</button>
      </div>
    </div>
  );

  return <BridgeFinal v={v} act={act} busy={busy} />;
}

function BridgeFinal({ v, act, busy }: { v: BridgeHostData; act: (op: string, extra?: Record<string, unknown>) => Promise<any>; busy: boolean }) {
  const order = [...v.teams].sort((a, b) => a.rank - b.rank);
  const [pts, setPts] = useState([30, 15, 8, 4].slice(0, order.length));
  const [done, setDone] = useState("");
  const award = async () => {
    if (!confirm("Give these class points to every member of each team? This can only be done once per game.")) return;
    const d = await act("award", { pts });
    if (d?.ok) setDone(`Class points given to ${d.given} student${d.given === 1 ? "" : "s"} ✓`);
  };
  const PLACE = ["🥇", "🥈", "🥉", "4th"];
  return (
    <div className="flex-1 flex flex-col gap-[1.5vw] pb-4">
      <div className="text-center font-extrabold text-ink text-[clamp(24px,3.4vw,64px)]">🏁 Race results</div>
      <div className="grid md:grid-cols-[1fr_22rem] gap-4 items-start">
        <div className="space-y-2">
          {order.map((t, i) => (
            <div key={t.no} className="card flex items-center gap-3 p-3" style={{ borderLeft: `8px solid ${t.color}` }}>
              <span className="text-[clamp(22px,2.4vw,44px)] w-[2.2em] text-center">{PLACE[i]}</span>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-ink text-[clamp(16px,1.8vw,32px)]">Team {t.name}</div>
                <div className="text-[clamp(11px,1vw,18px)] text-slate-500 truncate">{t.members.map((m) => m.name).join(", ")}</div>
              </div>
              <div className="text-right text-[clamp(12px,1.1vw,20px)] text-slate-600">
                <div className="font-semibold num">🌉 {t.built}/{v.room.target}{t.finished ? " ✓" : ""}</div>
                <div className="num">{t.collapses} collapse{t.collapses === 1 ? "" : "s"}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="card p-4 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-ink"><Gift size={17} className="text-brand-600" /> Class points (each member)</div>
          {v.room.cpGiven || done ? <p className="text-[13px] text-emerald-700">{done || "Class points were given for this game ✓"}</p> : (<>
            <div className="grid grid-cols-2 gap-2">
              {order.map((t, i) => (
                <label key={t.no} className="block"><span className="label">{["1st", "2nd", "3rd", "4th"][i]} · {t.name}</span>
                  <input type="number" min={0} max={100} value={pts[i] ?? 0} onChange={(e) => setPts((p) => p.map((x, k) => (k === i ? Number(e.target.value) : x)))} className="input num" /></label>
              ))}
            </div>
            <p className="text-[11.5px] text-slate-400">Points count in the current reward round.</p>
            <button onClick={award} disabled={busy || !order.length} className="btn-primary w-full h-10"><Gift size={15} /> Give class points</button>
          </>)}
          {v.room.status !== "closed" && <button onClick={() => act("close")} disabled={busy} className="btn-outline w-full h-10"><X size={15} /> Close game for students</button>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Phone ------------------------------ */

type PhoneTeam = { no: number; name: string; color: string; members: { name: string; online: boolean; me: boolean }[]; problem: string | null; done: string[]; steps: number; laid: number; cracks: number; built: number; finished: boolean; rank: number; event: Ev; cards: { i: number; t: string }[] };
export type BridgePhoneData = { now: number; room: { id: number; title: string; status: string; target: number }; joined: boolean; players: number; team: PhoneTeam | null; race?: { no: number; name: string; color: string; built: number; finished: boolean }[] };

export function BridgePlay({ v, post, busy, preview, err, now }: { v: BridgePhoneData; post: (b: Record<string, unknown>) => Promise<any>; busy: boolean; preview: boolean; err: string; now: number }) {
  const [flash, setFlash] = useState<{ text: string; good: boolean; at: number } | null>(null);
  const t = v.team, room = v.room;
  useEffect(() => { if (flash) { const x = setTimeout(() => setFlash(null), 2200); return () => clearTimeout(x); } }, [flash]);

  if (!t) return (
    <div className="card p-8 text-center">
      <p className="font-semibold text-ink text-[16px]">You&apos;re in! 🌉</p>
      <p className="text-[13px] text-slate-500 mt-1">Waiting for teams to be made · {v.players} joined</p>
    </div>
  );

  const tapCard = async (i: number) => {
    const d = await post({ op: "tap", card: i });
    if (d?.result) setFlash({
      text: ({ plank: "Correct! Plank laid ✓", built: "Bridge complete! 🎉", finished: "Your team finished! 🏁", wrong: "Wrong step! Crack 💥", early: "Right step, but not yet! Crack 💥", collapse: "Collapsed! Start again 💥" } as Record<string, string>)[d.result] ?? "",
      good: ["plank", "built", "finished"].includes(d.result), at: Date.now(),
    });
  };
  const e = fresh(t.event, now) ? t.event : null;
  const Header = (
    <div className="rounded-2xl text-white px-4 py-3 mb-3" style={{ background: t.color }}>
      <div className="flex items-center gap-2">
        <b className="text-[17px]">Team {t.name}</b>
        <span className="ml-auto text-[13px] font-semibold">🌉 {t.built}/{room.target}</span>
      </div>
      <div className="text-[12px] opacity-90 mt-0.5 truncate">{t.members.map((m) => (m.me ? "You" : m.name)).join(" · ")}</div>
    </div>
  );

  if (room.status === "lobby") return (<div>{Header}<div className="card p-6 text-center"><p className="font-semibold text-ink">Sit with your team!</p><p className="text-[13px] text-slate-500 mt-1">The race starts soon. Each of you will get some step cards, so you&apos;ll need to talk to each other.</p></div></div>);

  if (room.status === "ended" || t.finished) return (
    <div>{Header}
      <div className="graph-teal rounded-2xl text-white p-8 text-center">
        <p className="text-[40px]">{["🥇", "🥈", "🥉", "🏁"][Math.min(t.rank, 4) - 1]}</p>
        <p className="text-[20px] font-extrabold">{t.finished ? `Finished · place ${t.rank}` : `Place ${t.rank}`}</p>
        <p className="text-[13px] text-brand-100 mt-1">{room.status === "ended" ? "Race over. Look at the projector for the results." : "Great work! Watch the other teams on the projector."}</p>
      </div>
    </div>
  );

  return (
    <div>
      {Header}
      {v.race && v.race.length > 1 && (
        <div className="flex gap-2 mb-3">
          {v.race.map((r) => (
            <div key={r.no} className="flex-1 rounded-lg bg-white border border-slate-200 px-2 py-1.5 text-center">
              <div className="text-[10.5px] font-semibold" style={{ color: r.color }}>{r.name}</div>
              <div className="flex justify-center mt-1"><Built built={r.built} target={room.target} color={r.color} /></div>
            </div>
          ))}
        </div>
      )}
      <div className="card overflow-hidden mb-3">
        <div className="p-3 text-[14.5px] font-medium text-ink">{t.problem && <MathText text={t.problem} />}</div>
        <BridgeSvg steps={t.steps} laid={t.laid} cracks={t.cracks} color={t.color} shake={e?.type === "collapse"} />
        <div className="flex items-center gap-3 px-3 py-2 text-[12.5px] text-slate-600">
          <span className="num font-semibold">Step {Math.min(t.laid + 1, t.steps)} of {t.steps}</span>
          <Cracks n={t.cracks} />
        </div>
        {t.done.length > 0 && (
          <ol className="border-t border-slate-200 px-3 py-2 space-y-1 text-[13px] text-emerald-800 bg-emerald-50/40">
            {t.done.map((s, i) => <li key={i}><b className="num">{i + 1}.</b> <MathText text={s} /></li>)}
          </ol>
        )}
      </div>

      {(flash || e) && (
        <div className={`rounded-xl px-3 py-2 mb-3 text-[13.5px] font-semibold text-white ${flash ? (flash.good ? "bg-emerald-600" : "bg-rose-600") : e && ["plank", "built"].includes(e.type) ? "bg-emerald-600" : "bg-slate-700"}`}>
          {flash ? flash.text : evText(e)}
        </div>
      )}

      <div className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Your cards · tap step {t.laid + 1} when your team agrees</div>
      {t.cards.length ? (
        <div className="space-y-2">
          {t.cards.map((c) => (
            <button key={c.i} onClick={() => tapCard(c.i)} disabled={busy || preview}
              className="w-full text-left rounded-xl bg-white border-2 border-slate-200 active:border-brand-500 active:bg-brand-50 px-3.5 py-3 text-[15px] text-ink disabled:opacity-60 transition-colors">
              <MathText text={c.t} />
            </button>
          ))}
        </div>
      ) : (
        <div className="card p-4 text-center text-[13px] text-slate-500">No cards for you on this bridge. Help your team choose the next step!</div>
      )}

      <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500 mb-2">
          {t.members.map((m) => (
            <span key={m.name} className="inline-flex items-center gap-1">{m.online ? <Wifi size={12} className="text-emerald-600" /> : <WifiOff size={12} className="text-rose-500" />}{m.me ? "You" : m.name}</span>
          ))}
        </div>
        <button onClick={() => confirm("Re-deal the remaining cards to everyone who is online in your team?") && post({ op: "reshuffle" })} disabled={busy || preview} className="btn-outline w-full h-10">
          <RefreshCw size={15} /> A teammate dropped out? Re-deal cards
        </button>
      </div>
      {err && <p className="text-[12.5px] text-rose-600 mt-3">{err}</p>}
    </div>
  );
}
