"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { createAbsence } from "@/app/actions/admin";

const REASONS = ["Leave", "Medical leave", "Course / training", "Meeting", "Official duty", "Other"];
const hm = (m: number) => { const h = Math.floor(m / 60), h12 = ((h + 11) % 12) + 1; return `${h12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

export function AbsenceForm({ slots }: { slots: { id: number; day: number; start_min: number; end_min: number; label: string; venue: string | null }[] }) {
  const [state, action, pending] = useActionState(safe(createAbsence), null as any);
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(today());
  const hits = useMemo(() => {
    const out: { date: string; s: (typeof slots)[number] }[] = [];
    if (!start) return out;
    const e = end && end >= start ? end : start;
    for (let t = Date.parse(start + "T00:00:00Z"); t <= Date.parse(e + "T00:00:00Z") && out.length < 80; t += 86400000) {
      const d = new Date(t), dow = d.getUTCDay(), iso = d.toISOString().slice(0, 10);
      slots.filter((s) => s.day === dow).sort((a, b) => a.start_min - b.start_min).forEach((s) => out.push({ date: iso, s }));
    }
    return out;
  }, [start, end, slots]);
  const key = (h: { date: string; s: { id: number } }) => `${h.s.id}|${h.date}`;
  const [off, setOff] = useState<Set<string>>(new Set());
  const [outs, setOuts] = useState<Record<string, string>>({});
  const picked = hits.filter((h) => !off.has(key(h))).length;
  const toggle = (k: string) => setOff((o) => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

  return (
    <form onSubmit={keep(action)} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <label><span className="label">From</span><input name="start_date" type="date" required value={start} onChange={(e) => { setStart(e.target.value); if (!end || end < e.target.value) setEnd(e.target.value); }} className="input" /></label>
        <label><span className="label">To</span><input name="end_date" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className="input" /></label>
        <label><span className="label">Reason</span><select name="reason" className="input">{REASONS.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label><span className="label">Note (optional)</span><input name="note" placeholder="e.g. Kursus at JPN" className="input" /></label>
      </div>
      <div className="card p-3">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="text-[13px] font-semibold text-ink">{hits.length ? `Classes you'll miss · ${picked} of ${hits.length}` : "No classes on these dates"}</div>
          {hits.length > 1 && (
            <div className="flex gap-3 text-[12px] font-medium text-brand-700">
              <button type="button" onClick={() => setOff(new Set())}>All</button>
              <button type="button" onClick={() => setOff(new Set(hits.map(key)))}>None</button>
            </div>
          )}
        </div>
        {hits.length > 0 && <p className="text-[12px] text-slate-500 mb-2">Untick classes you'll still teach. For each class you miss, choose what happens to it.</p>}
        <ul className="divide-y divide-slate-100">
          {hits.map((h) => {
            const k = key(h), on = !off.has(k);
            return (
              <li key={k} className="flex items-center gap-2.5 py-2">
                <input type="checkbox" name="pick" value={k} checked={on} onChange={() => toggle(k)} className="accent-brand-600 size-4 shrink-0" />
                <button type="button" onClick={() => toggle(k)} className={`flex-1 min-w-0 text-left text-[12.5px] ${on ? "text-slate-700" : "text-slate-400 line-through"}`}>
                  <b className={on ? "text-slate-900" : ""}>{fmt(h.date)}</b> · {hm(h.s.start_min)} · {h.s.label}{h.s.venue && ` · ${h.s.venue}`}
                </button>
                <select name={`out_${k}`} disabled={!on} value={outs[k] ?? "replace"} onChange={(e) => setOuts((o) => ({ ...o, [k]: e.target.value }))}
                  className="h-8 rounded-md border border-slate-200 bg-white px-1.5 text-[12px] disabled:opacity-40 shrink-0">
                  <option value="replace">Replace</option><option value="covered">Covered</option><option value="selfstudy">Self-study</option><option value="cancelled">Cancelled</option>
                </select>
              </li>
            );
          })}
        </ul>
      </div>
      <label className="flex items-start gap-2.5 text-[13px]">
        <input type="checkbox" name="notify" defaultChecked className="accent-brand-600 size-4 mt-0.5" />
        <span><b className="font-semibold">Tell affected classes</b><br /><span className="text-slate-500 text-[12px]">Students see a notice on their home screen and timetable. Untick to stay silent.</span></span>
      </label>
      {state?.error && <p className="text-[12.5px] text-rose-600">{state.error}</p>}
      <button disabled={pending || (hits.length > 0 && !picked)} className="btn-primary h-10 px-5">{pending && <Loader2 size={15} className="animate-spin" />} Record absence</button>
    </form>
  );
}
