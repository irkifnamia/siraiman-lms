"use client";
import { useState } from "react";
import { Gift, Shuffle, X } from "lucide-react";

export type TugInfo = {
  rope: number; lastPull: number; line: number; last: boolean;
  teams: { no: number; name: string; color: string; members: string[]; size: number; answered: number; top: string[] }[];
  unassigned: string[]; winner?: 0 | 1 | null; myTeam: number | null;
};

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
