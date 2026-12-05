"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Expand, Loader2, Minimize2, RotateCcw, Shuffle, X } from "lucide-react";
import { keyInCp } from "@/app/actions/admin";
import { BRAND } from "@/lib/brand";

type Stu = { id: number; nickname: string; class_code: string };
const COLORS = [BRAND.colors.accent, "#0ea5e9", "#f59e0b", "#8b5cf6", "#14b8a6", "#f43f5e", "#22c55e", "#6366f1"];
const CLASS_COLORS = [BRAND.colors.accent, "#0284c7", "#d97706", "#7c3aed", "#e11d48"];
const ALL = "ALL";
/** Mix classes evenly around the wheel (deterministic, so server and client agree). */
const interleave = (list: Stu[], classes: string[]) => {
  const groups = classes.map((c) => list.filter((s) => s.class_code === c));
  const out: Stu[] = [];
  for (let i = 0; groups.some((g) => i < g.length); i++) for (const g of groups) if (i < g.length) out.push(g[i]);
  return out;
};

export function NameWheel({ classes, students }: { classes: string[]; students: Stu[] }) {
  const [cls, setCls] = useState(classes[0] ?? "");
  const [out, setOut] = useState<Set<number>>(new Set());       // not in class / removed
  const [picked, setPicked] = useState<Stu[]>([]);              // history this session
  const [removeAfter, setRemoveAfter] = useState(true);
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<Stu | null>(null);
  const [cp, setCp] = useState<{ busy?: boolean; msg?: string }>({});
  const [showList, setShowList] = useState(false);
  const rotRef = useRef(0);

  const all = cls === ALL;
  const inClass = useMemo(() => (all ? interleave(students, classes) : students.filter((s) => s.class_code === cls)), [all, cls, students, classes]);
  const [big, setBig] = useState(false);
  const colorOf = (s: Stu, k: number) => (all ? CLASS_COLORS[classes.indexOf(s.class_code) % CLASS_COLORS.length] : COLORS[k % COLORS.length]);
  const names = useMemo(() => inClass.filter((s) => !out.has(s.id)), [inClass, out]);
  const n = names.length;
  const step = n ? 360 / n : 0;

  const switchClass = (c: string) => { setCls(c); setOut(new Set()); setPicked([]); setWinner(null); };
  const spin = () => {
    if (n < 2 || spinning) return;
    const i = Math.floor(Math.random() * n);
    const jitter = (Math.random() - 0.5) * step * 0.7;
    const target = (360 - ((i + 0.5) * step + jitter) + 360) % 360;
    const cur = rotRef.current;
    const next = cur + 360 * 6 + ((target - (cur % 360)) + 360) % 360;
    rotRef.current = next; setRot(next); setSpinning(true); setWinner(null); setCp({});
    setTimeout(() => {
      setSpinning(false);
      const w = names[i];
      setWinner(w); setPicked((p) => [w, ...p]);
    }, 5200);
  };
  const [again, setAgain] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (again) spin(); }, [again]);
  const closeWinner = () => {
    if (winner && removeAfter) setOut((o) => new Set(o).add(winner.id));
    setWinner(null);
  };
  const give = async (pts: number) => {
    if (!winner) return;
    setCp({ busy: true });
    const fd = new FormData();
    fd.set("sid", String(winner.id)); fd.set("points", String(pts)); fd.set("reason", "Class participation (wheel)");
    fd.set("class_date", new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10));
    try { const r: any = await keyInCp(null, fd); setCp({ msg: r?.error ?? `+${pts} CP given to ${winner.nickname}` }); }
    catch { setCp({ msg: "Couldn't save. Try again." }); }
  };

  const R = 160, C = 170;
  const arc = (k: number) => {
    const a0 = ((k * step - 90) * Math.PI) / 180, a1 = (((k + 1) * step - 90) * Math.PI) / 180;
    const large = step > 180 ? 1 : 0;
    const f = (v: number) => v.toFixed(2);
    return `M${C},${C} L${f(C + R * Math.cos(a0))},${f(C + R * Math.sin(a0))} A${R},${R} 0 ${large} 1 ${f(C + R * Math.cos(a1))},${f(C + R * Math.sin(a1))} Z`;
  };
  const fs = n > 50 ? 7 : n > 36 ? 8 : n > 24 ? 9 : n > 16 ? 11 : n > 10 ? 13 : 15;
  const maxLen = n > 36 ? 9 : 12;
  const chip = (on: boolean) => `px-3 h-8 rounded-full text-[12.5px] border ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        {classes.map((c) => <button key={c} onClick={() => switchClass(c)} disabled={spinning} className={chip(c === cls)}>{c}</button>)}
        <button onClick={() => switchClass(ALL)} disabled={spinning} className={chip(all)}>All students</button>
        <span className="ml-auto text-[12px] text-slate-500">{n} on the wheel</span>
      </div>

      {all && (
        <div className="flex flex-wrap gap-3 text-[12px] text-slate-600">
          {classes.map((c, i) => <span key={c} className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: CLASS_COLORS[i % CLASS_COLORS.length] }} />{c}</span>)}
        </div>
      )}
      <div className={big ? "fixed inset-0 z-40 bg-white flex flex-col items-center justify-center p-4" : "card p-4 flex flex-col items-center"}>
        {big && <button onClick={() => setBig(false)} className="absolute top-3 right-3 btn-outline h-9"><Minimize2 size={15} /> Exit full screen</button>}
        <div className={`relative aspect-square ${big ? "w-[min(92vw,86vh)]" : all ? "w-full max-w-[640px]" : "w-full max-w-[380px]"}`}>
          {/* pointer */}
          <div className="absolute left-1/2 -top-1 -translate-x-1/2 z-10 w-0 h-0 border-l-[13px] border-r-[13px] border-t-[24px] border-l-transparent border-r-transparent border-t-ink drop-shadow" />
          <svg viewBox="0 0 340 340" className="w-full h-full" style={{ transform: `rotate(${rot}deg)`, transition: spinning ? "transform 5.2s cubic-bezier(0.12, 0.8, 0.12, 1)" : "none" }}>
            {n === 0 ? <circle cx={C} cy={C} r={R} fill="#e2e8f0" /> : n === 1 ? <circle cx={C} cy={C} r={R} fill={COLORS[0]} /> :
              names.map((s, k) => {
                const mid = (k + 0.5) * step;
                return (
                  <g key={s.id}>
                    <path d={arc(k)} fill={colorOf(s, k)} stroke="#fff" strokeWidth={n > 36 ? 0.6 : 1.5} />
                    <text x={C} y={C} transform={`rotate(${(mid - 90).toFixed(2)} ${C} ${C}) translate(${R - 12} 0)`} textAnchor="end" dominantBaseline="middle"
                      fill="#fff" fontSize={fs} fontWeight={600} style={{ fontFamily: "inherit" }}>{s.nickname.length > maxLen ? s.nickname.slice(0, maxLen - 1) + "…" : s.nickname}</text>
                  </g>
                );
              })}
            {n === 1 && <text x={C} y={C - 40} textAnchor="middle" fill="#fff" fontSize={18} fontWeight={700}>{names[0].nickname}</text>}
            <circle cx={C} cy={C} r={26} fill="#fff" stroke="#e2e8f0" strokeWidth={2} />
          </svg>
          <button onClick={spin} disabled={n < 2 || spinning}
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${big || all ? "size-20 text-[15px]" : "size-16"} rounded-full bg-ink text-white text-[13px] font-bold shadow-lg disabled:opacity-60`}>
            {spinning ? "…" : "SPIN"}
          </button>
        </div>
        {n < 2 && <p className="text-[12.5px] text-slate-500 mt-3">{n === 0 ? "Everyone has been picked." : "Only one name left."} Tap Reset to put everyone back.</p>}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-4 text-[12.5px]">
          <label className="flex items-center gap-2"><input type="checkbox" checked={removeAfter} onChange={(e) => setRemoveAfter(e.target.checked)} className="accent-brand-600 size-4" /> Remove name after picked</label>
          <button onClick={() => { setOut(new Set()); setPicked([]); }} disabled={spinning} className="btn-ghost h-8 px-2.5"><RotateCcw size={14} /> Reset</button>
          <button onClick={() => setShowList(!showList)} className="btn-ghost h-8 px-2.5"><Shuffle size={14} /> {showList ? "Hide" : "Choose"} names</button>
          {!big && <button onClick={() => setBig(true)} className="btn-ghost h-8 px-2.5"><Expand size={14} /> Full screen</button>}
        </div>
      </div>

      {showList && (
        <div className="card p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[13px] font-semibold">Who&apos;s in class? <span className="font-normal text-slate-500">Untick absent students</span></span>
            <span className="flex gap-3 text-[12px] font-medium text-brand-700">
              <button onClick={() => setOut(new Set())}>All</button><button onClick={() => setOut(new Set(inClass.map((s) => s.id)))}>None</button>
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1">
            {inClass.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-[12.5px] py-1">
                <input type="checkbox" checked={!out.has(s.id)} onChange={() => setOut((o) => { const x = new Set(o); x.has(s.id) ? x.delete(s.id) : x.add(s.id); return x; })} className="accent-brand-600 size-4" />
                <span className="truncate">{s.nickname}{all && <span className="text-slate-400 text-[11px]"> {s.class_code}</span>}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {picked.length > 0 && (
        <div className="card p-3.5">
          <div className="text-[13px] font-semibold mb-2">Picked today</div>
          <div className="flex flex-wrap gap-1.5">{picked.map((s, i) => <span key={i} className="chip bg-slate-100 text-slate-700">{picked.length - i}. {s.nickname}</span>)}</div>
        </div>
      )}

      {winner && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-6" onClick={closeWinner}>
          <div className="card w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="text-[12px] text-slate-500">{winner.class_code} · it&apos;s your turn</div>
            <div className="text-[40px] font-extrabold text-ink leading-tight my-2 break-words">{winner.nickname}</div>
            <div className="text-[12.5px] text-slate-500 mb-3">Give class points?</div>
            <div className="flex justify-center gap-2">
              {[5, 10, 20].map((p) => <button key={p} disabled={cp.busy || !!cp.msg} onClick={() => give(p)} className="h-10 px-4 rounded-lg bg-brand-600 text-white text-[14px] font-bold disabled:opacity-50">+{p}</button>)}
            </div>
            <div className="h-6 mt-2 text-[12.5px]">
              {cp.busy && !cp.msg && <Loader2 size={15} className="inline animate-spin text-slate-400" />}
              {cp.msg && <span className="text-emerald-700 inline-flex items-center gap-1"><Check size={14} /> {cp.msg}</span>}
            </div>
            <div className="flex justify-center gap-2 mt-2">
              <button onClick={closeWinner} className="btn-outline h-9"><X size={14} /> Close</button>
              <button onClick={() => { closeWinner(); setAgain((x) => x + 1); }} className="btn-primary h-9">Spin again</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
