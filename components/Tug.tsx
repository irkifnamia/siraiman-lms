"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Gift, Loader2, Play, RotateCcw, Shuffle, Swords, Trophy, X } from "lucide-react";
import { MathText } from "@/components/MathText";
import { OPT_COLORS } from "@/lib/arenaUi";
import { FixAnswer } from "@/components/FixAnswer";

export type TugInfo = {
  rope: number; lastPull: number; line: number; last: boolean;
  teams: { no: number; name: string; color: string; members: string[]; size: number; answered: number; top: string[] }[];
  unassigned: string[]; winner?: 0 | 1 | null; myTeam: number | null;
  duel: DuelInfo | null;
  members?: { sid: number; name: string; score: number }[][];
};
type Champ = { name: string; sid: number; answered: boolean; choice: number | null; correct: boolean | null; ms: number | null } | null;
export type DuelInfo = {
  phase: "pick" | "question" | "reveal"; round: number; result: "a" | "b" | "none" | null; startedAt: string | null;
  a: Champ; b: Champ;
  question: { text: string; options: string[]; limit: number; answer: number | null; fixed?: boolean } | null;
  me?: { champion: "a" | "b" | null; answered: boolean };
};
const L = ["A", "B", "C", "D"];
const secs = (ms: number | null) => (ms === null ? "" : `${(ms / 1000).toFixed(1)} s`);

const Puller = ({ x, color, flip }: { x: number; color: string; flip?: boolean }) => (
  <g transform={`translate(${x} 0) scale(${flip ? -1 : 1} 1)`}>
    <circle cx="0" cy="52" r="9" fill="#f2c39b" />
    <path d="M0 61 L-8 88" stroke={color} strokeWidth="9" strokeLinecap="round" />
    <path d="M-8 88 L-20 110 M-8 88 L4 110" stroke="#1f2937" strokeWidth="5" strokeLinecap="round" />
    <path d="M-3 70 L14 78" stroke="#f2c39b" strokeWidth="4" strokeLinecap="round" />
  </g>
);

/** The rope. Knot at 0 = middle; ±line = a team's winning line. Kiri (team 0) on the left. */
export function Rope({ info, height = "h-auto" }: { info: TugInfo; height?: string }) {
  const scale = 200 / info.line; // svg units per rope unit; winning lines at 400 ± 200
  const shift = info.rope * scale;
  const [kiri, kanan] = info.teams;
  return (
    <svg viewBox="0 0 800 130" className={`w-full ${height} block`} style={{ background: "linear-gradient(#eef7f2 83%, #a3d9a5 83%)" }} role="img" aria-label={`Rope at ${info.rope}`}>
      <rect width="800" height="130" fill="#eef7f2" />
      <rect y="108" width="800" height="22" fill="#a3d9a5" />
      <line x1="400" y1="20" x2="400" y2="112" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 5" />
      <line x1={400 - 200} y1="18" x2={400 - 200} y2="112" stroke={kiri.color} strokeWidth="4" />
      <line x1={400 + 200} y1="18" x2={400 + 200} y2="112" stroke={kanan.color} strokeWidth="4" />
      <g style={{ transform: `translateX(${shift}px)`, transition: "transform 1.2s cubic-bezier(.3,1.4,.5,1)" }}>
        <path d="M-60 78 Q 400 86 860 78" stroke="#a0652e" strokeWidth="6" fill="none" />
        <rect x="392" y="64" width="16" height="30" rx="3" fill="#facc15" stroke="#a16207" strokeWidth="2" />
        {[230, 270, 310].map((x) => <Puller key={`a${x}`} x={x} color={kiri.color} flip />)}
        {[490, 530, 570].map((x) => <Puller key={`b${x}`} x={x} color={kanan.color} />)}
      </g>
    </svg>
  );
}

const pullText = (info: TugInfo) => {
  const d = info.lastPull;
  if (!d) return "Even round, the rope didn't move";
  const t = info.teams[d > 0 ? 1 : 0];
  return `${t.name} pulls ${Math.abs(d)}!${info.last ? " (double pull)" : ""}`;
};

/** Projector: rope and team bar shown during questions and reveals. */
export function TugBoard({ info, reveal }: { info: TugInfo; reveal: boolean }) {
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center px-[1.2vw] py-[0.6vw] gap-3">
        {info.teams.map((t, i) => (
          <div key={t.no} className={`flex items-center gap-2 ${i === 1 ? "order-3 justify-end" : ""}`}>
            <b className="text-[clamp(16px,1.8vw,34px)]" style={{ color: t.color }}>{t.name}</b>
            <span className="text-slate-500 text-[clamp(12px,1vw,18px)] num">{reveal ? `${t.size} players` : `${t.answered}/${t.size} answered`}</span>
          </div>
        ))}
        <div className="order-2 text-center text-[clamp(12px,1.2vw,22px)] font-bold text-ink">
          {reveal ? pullText(info) : info.last ? "🔥 Last question · double pull!" : "🪢"}
        </div>
      </div>
      <Rope info={info} height="h-[min(16vh,12vw)]" />
    </div>
  );
}

export function TugLobby({ info, busy, act, players }: { info: TugInfo; busy: boolean; act: (op: string) => any; players: number }) {
  const made = info.teams.some((t) => t.size);
  return (
    <div className="w-full max-w-5xl space-y-3">
      {made && (
        <div className="grid grid-cols-2 gap-3">
          {info.teams.map((t) => (
            <div key={t.no} className="card overflow-hidden">
              <div className="px-3 py-2 text-white font-bold text-[clamp(14px,1.4vw,26px)]" style={{ background: t.color }}>Team {t.name} · {t.size}</div>
              <div className="p-3 flex flex-wrap gap-1.5">{t.members.map((m) => <span key={m} className="rounded-full bg-slate-100 px-2.5 py-1 text-[clamp(12px,1vw,18px)]">{m}</span>)}</div>
            </div>
          ))}
        </div>
      )}
      <div className="flex justify-center">
        <button onClick={() => act("teams")} disabled={busy || !players} className="btn-outline h-11 px-5"><Shuffle size={16} /> {made ? "Re-mix teams" : "Make teams"}</button>
      </div>
    </div>
  );
}

export function TugFinal({ info, cpGiven, closed, busy, act }: { info: TugInfo; cpGiven: boolean; closed: boolean; busy: boolean; act: (op: string, extra?: Record<string, unknown>) => Promise<any> }) {
  const [win, setWin] = useState(15), [lose, setLose] = useState(5);
  const [done, setDone] = useState("");
  const w = info.winner ?? null;
  const award = async () => {
    if (!confirm("Give these class points now? This can only be done once per game.")) return;
    const d = await act("award", { win, lose });
    if (d?.ok) setDone(`Class points given to ${d.given} student${d.given === 1 ? "" : "s"} ✓`);
  };
  return (
    <div className="flex-1 flex flex-col gap-[1.5vw] pb-4">
      <div className="text-center font-extrabold text-[clamp(26px,3.6vw,68px)]" style={{ color: w === null ? "#0f172a" : info.teams[w].color }}>
        {w === null ? "🤝 It's a draw!" : `🏆 Team ${info.teams[w].name} wins!`}
      </div>
      <div className="card overflow-hidden"><Rope info={info} height="h-[min(22vh,16vw)]" /></div>
      <div className="grid md:grid-cols-[1fr_1fr_22rem] gap-4 items-start">
        {info.teams.map((t) => (
          <div key={t.no} className="card overflow-hidden">
            <div className="px-3 py-2 text-white font-bold" style={{ background: t.color }}>Team {t.name} · {t.size}{w === t.no ? " 🏆" : ""}</div>
            <div className="p-3 text-[13px] text-slate-600">
              <div className="mb-1">Top: <b className="text-ink">{t.top.join(", ") || "—"}</b></div>
              <div className="text-slate-500">{t.members.join(", ")}</div>
            </div>
          </div>
        ))}
        <div className="card p-4 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-ink"><Gift size={17} className="text-brand-600" /> Class points (each member)</div>
          {cpGiven || done ? <p className="text-[13px] text-emerald-700">{done || "Class points were given for this game ✓"}</p> : (<>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">{w === null ? "Everyone*" : "Winning team"}</span><input type="number" min={0} max={100} value={win} onChange={(e) => setWin(Number(e.target.value))} className="input num" /></label>
              {w !== null && <label className="block"><span className="label">Other team*</span><input type="number" min={0} max={100} value={lose} onChange={(e) => setLose(Number(e.target.value))} className="input num" /></label>}
            </div>
            <p className="text-[11.5px] text-slate-400">*With at least one correct answer. Points count in the current reward round.</p>
            <button onClick={award} disabled={busy} className="btn-primary w-full h-10"><Gift size={15} /> Give class points</button>
          </>)}
          {!closed && <button onClick={() => act("close")} disabled={busy} className="btn-outline w-full h-10"><X size={15} /> Close game for students</button>}
        </div>
      </div>
    </div>
  );
}

/** Phone: the student's team and the rope, small. */
export function TugPhoneBar({ info, reveal }: { info: TugInfo; reveal?: boolean }) {
  const t = info.myTeam === null ? null : info.teams[info.myTeam];
  return (
    <div className="card overflow-hidden mb-3">
      <div className="flex items-center gap-2 px-3 py-2 text-white" style={{ background: t?.color ?? "#64748b" }}>
        <b className="text-[15px]">{t ? `Team ${t.name}` : "Waiting for teams"}</b>
        <span className="ml-auto text-[12px] opacity-90">{reveal ? pullText(info) : t ? `${info.teams[0].name} ⟵ 🪢 ⟶ ${info.teams[1].name}` : ""}</span>
      </div>
      <Rope info={info} />
    </div>
  );
}

/* ------------------------------ Champion duel ------------------------------ */

/** Projector: choose champions, run the sudden-death question, show who won. */
export function TugDuel({ info, busy, act, now }: { info: TugInfo; busy: boolean; act: (op: string, extra?: Record<string, unknown>) => Promise<any>; now: number }) {
  const d = info.duel!;
  const [kiri, kanan] = info.teams;
  const done = useRef(0);
  const remaining = d.phase === "question" && d.startedAt && d.question ? Math.max(0, d.question.limit - (now - Date.parse(d.startedAt)) / 1000) : null;
  // Reveal by itself once both champions have answered, or time is up.
  useEffect(() => {
    if (d.phase !== "question" || done.current === d.round) return;
    if ((d.a?.answered && d.b?.answered) || (remaining !== null && remaining <= 0)) {
      done.current = d.round;
      setTimeout(() => act("duelReveal"), 900);
    }
  }, [d.phase, d.round, d.a?.answered, d.b?.answered, remaining, act]);

  const Champ = ({ c, team }: { c: Champ; team: (typeof info.teams)[number] }) => (
    <div className="card flex-1 p-[1.2vw] text-center" style={{ borderTop: `8px solid ${team.color}` }}>
      <div className="text-[clamp(12px,1.1vw,20px)] font-semibold" style={{ color: team.color }}>Team {team.name} champion</div>
      <div className="font-extrabold text-ink text-[clamp(22px,3vw,58px)] leading-tight">{c?.name ?? "?"}</div>
      {d.phase === "question" && <div className="text-[clamp(12px,1.1vw,20px)] text-slate-500">{c?.answered ? "✓ Answered" : "Thinking…"}</div>}
      {d.phase === "reveal" && c && (
        <div className={`text-[clamp(13px,1.3vw,24px)] font-bold ${c.correct ? "text-emerald-600" : "text-rose-600"}`}>
          {c.choice === null ? "No answer" : `${L[c.choice]} · ${c.correct ? "Correct" : "Wrong"}`}{c.correct ? ` · ${secs(c.ms)}` : ""}
        </div>
      )}
    </div>
  );

  if (d.phase === "pick") {
    const ready = d.a && d.b;
    return (
      <div className="flex-1 flex flex-col gap-[1.2vw] pb-4">
        <div className="text-center">
          <div className="font-extrabold text-ink text-[clamp(26px,3.6vw,68px)]">⚔️ It&apos;s a tie! Champion duel</div>
          <div className="text-slate-500 text-[clamp(13px,1.3vw,24px)]">Each team chooses one champion. Tap their names. One question, right beats wrong, faster wins.</div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[kiri, kanan].map((t, k) => {
            const chosen = k === 0 ? d.a : d.b;
            return (
              <div key={t.no} className="card overflow-hidden">
                <div className="px-3 py-2 text-white font-bold text-[clamp(14px,1.4vw,26px)]" style={{ background: t.color }}>Team {t.name}{chosen ? ` · ${chosen.name}` : ""}</div>
                <div className="p-3 flex flex-wrap gap-1.5">
                  {(info.members?.[k] ?? []).map((m) => (
                    <button key={m.sid} onClick={() => act("duelPick", { team: k, sid: m.sid })} disabled={busy}
                      className={`rounded-full px-3 py-1.5 text-[clamp(12px,1.05vw,19px)] border-2 transition-colors ${chosen?.sid === m.sid ? "text-white" : "bg-white border-slate-200 text-ink"}`}
                      style={chosen?.sid === m.sid ? { background: t.color, borderColor: t.color } : undefined}>{m.name}</button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-center gap-2">
          <button onClick={() => act("duelQuestion")} disabled={busy || !ready} className="btn-primary h-14 px-8 text-[18px] rounded-xl">{busy ? <Loader2 className="animate-spin" /> : <Swords size={20} />} Start the duel</button>
          <button onClick={() => confirm("End the game as a draw instead?") && act("duelFinish")} disabled={busy} className="btn-ghost h-14">End as a draw</button>
        </div>
      </div>
    );
  }

  const q = d.question!;
  const win = d.result === "a" ? kiri : d.result === "b" ? kanan : null;
  return (
    <div className="flex-1 flex flex-col gap-[1.2vw] pb-4">
      <div className="flex items-stretch gap-[1.5vw]">
        <Champ c={d.a} team={kiri} />
        <div className="grid place-items-center shrink-0">
          {d.phase === "question" ? (
            <div className={`grid place-items-center rounded-full size-[clamp(72px,8vw,150px)] text-white font-extrabold num text-[clamp(28px,3.6vw,70px)] ${remaining !== null && remaining <= 5 ? "bg-rose-600 animate-pulse" : "bg-ink"}`}>{Math.ceil(remaining ?? 0)}</div>
          ) : <div className="text-[clamp(30px,4vw,80px)]">⚔️</div>}
          <div className="text-slate-400 text-[clamp(11px,.9vw,16px)] mt-1">Duel round {d.round}</div>
        </div>
        <Champ c={d.b} team={kanan} />
      </div>
      <div className="card p-[1.6vw] text-ink text-[clamp(18px,2.4vw,46px)] font-semibold"><MathText text={q.text} /></div>
      <div className="grid sm:grid-cols-2 gap-[1vw]">
        {q.options.map((o, i) => {
          const rev = d.phase === "reveal", right = q.answer === i;
          return (
            <div key={i} style={{ background: OPT_COLORS[i] }} className={`rounded-2xl text-white p-[1.1vw] flex items-center gap-[1vw] min-h-[9vh] ${rev && !right ? "opacity-30" : ""} ${rev && right ? "ring-[6px] ring-emerald-300" : ""}`}>
              <span className="grid place-items-center rounded-xl bg-white/20 size-[clamp(32px,3.4vw,64px)] font-extrabold text-[clamp(16px,1.9vw,36px)] shrink-0">{L[i]}</span>
              <span className="text-[clamp(15px,1.8vw,36px)] font-semibold flex-1"><MathText text={o} /></span>
              {rev && right && <Check size={30} />}
            </div>
          );
        })}
      </div>
      {d.phase === "reveal" && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {win ? (<>
            <div className="font-extrabold text-[clamp(22px,2.8vw,54px)]" style={{ color: win.color }}>🏆 {d.result === "a" ? d.a?.name : d.b?.name} wins it for Team {win.name}!</div>
            <button onClick={() => act("duelFinish")} disabled={busy} className="btn-primary h-12 px-6 text-[16px]"><Trophy size={18} /> See final results</button>
          </>) : (<>
            <div className="font-bold text-ink text-[clamp(18px,2vw,38px)]">{q.answer === null ? "This question is cancelled. Another question!" : "Nobody got it right. Another question!"}</div>
            <button onClick={() => act("duelQuestion")} disabled={busy} className="btn-primary h-12 px-6 text-[16px]"><RotateCcw size={18} /> Next duel question</button>
            <button onClick={() => confirm("End the game as a draw?") && act("duelFinish")} disabled={busy} className="btn-ghost h-12">End as a draw</button>
          </>)}
          <div className="w-full flex justify-center">
            <FixAnswer options={q.options} answer={q.answer} fixed={q.fixed ? (q.answer === null ? "cancel" : "answer") : null} what="the duel question" scored={false}
              note="The winner is decided again; if it's cancelled, ask the next duel question." busy={busy}
              run={(answer, bank) => act("duelFix", { answer, bank })} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Phone during the duel: champions answer; everyone else watches and cheers. */
export function TugDuelPhone({ info, post, busy, preview, now }: { info: TugInfo; post: (b: Record<string, unknown>) => Promise<any>; busy: boolean; preview: boolean; now: number }) {
  const d = info.duel!;
  const [kiri, kanan] = info.teams;
  const me = d.me?.champion ?? null;
  const q = d.question;
  const remaining = d.phase === "question" && d.startedAt && q ? Math.max(0, q.limit - (now - Date.parse(d.startedAt)) / 1000) : 0;
  const win = d.result === "a" ? kiri : d.result === "b" ? kanan : null;
  return (
    <div>
      <div className="rounded-2xl bg-ink text-white p-4 text-center mb-3">
        <div className="text-[13px] opacity-80">It&apos;s a tie!</div>
        <div className="text-[20px] font-extrabold">⚔️ Champion duel</div>
        <div className="mt-1 text-[14px]"><b style={{ color: "#93c5fd" }}>{d.a?.name ?? "?"}</b> <span className="opacity-60">vs</span> <b style={{ color: "#fda4af" }}>{d.b?.name ?? "?"}</b></div>
      </div>
      {d.phase === "pick" && <div className="card p-6 text-center text-[14px] text-slate-600">Your team is choosing a champion. Tell your lecturer who it is!</div>}
      {q && (<>
        <div className="card p-4 text-[15px] text-ink font-medium mb-3"><MathText text={q.text} /></div>
        {d.phase === "question" && <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-3"><div className="h-full rounded-full bg-ink transition-[width] duration-200" style={{ width: `${(remaining / q.limit) * 100}%` }} /></div>}
        {d.phase === "question" && me && !d.me?.answered && (
          <div className="space-y-2.5">
            <p className="text-center font-bold text-ink">You&apos;re the champion! Answer fast 🔥</p>
            {q.options.map((o, i) => (
              <button key={i} onClick={() => post({ op: "duelAnswer", choice: i })} disabled={busy || preview || remaining <= 0} style={{ background: OPT_COLORS[i] }}
                className="w-full rounded-xl text-white p-3.5 min-h-16 flex items-center gap-3 text-left active:scale-[.98] transition-transform disabled:opacity-60">
                <span className="grid place-items-center rounded-lg bg-white/25 size-10 font-extrabold text-[18px] shrink-0">{L[i]}</span>
                <span className="text-[15px] font-semibold"><MathText text={o} /></span>
              </button>
            ))}
          </div>
        )}
        {d.phase === "question" && me && d.me?.answered && <div className="card p-6 text-center font-semibold text-ink">Answer locked in. Look at the projector!</div>}
        {d.phase === "question" && !me && <div className="card p-6 text-center text-[14px] text-slate-600">Only the champions answer now. Cheer for your champion! 📣</div>}
        {d.phase === "reveal" && (
          <div className={`rounded-2xl p-6 text-center text-white ${win ? "" : "bg-slate-600"}`} style={win ? { background: win.color } : undefined}>
            <p className="text-[20px] font-extrabold">{win ? `${d.result === "a" ? d.a?.name : d.b?.name} wins it for Team ${win.name}!` : q.answer === null ? "Question cancelled. Another question!" : "Nobody got it. Another question!"}</p>
            {q.answer !== null && <p className="text-[14px] mt-1">Answer: {L[q.answer]}. <MathText text={q.options[q.answer]} /></p>}
          </div>
        )}
      </>)}
    </div>
  );
}
