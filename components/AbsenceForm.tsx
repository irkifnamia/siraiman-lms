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
        <div className="text-[13px] font-semibold text-ink mb-1.5">{hits.length ? `${hits.length} class${hits.length > 1 ? "es" : ""} affected` : "No classes on these dates"}</div>
        {hits.length > 0 && (
          <ul className="text-[12.5px] text-slate-600 space-y-0.5">
            {hits.map((h, i) => <li key={i}><b className="text-slate-800">{fmt(h.date)}</b> · {hm(h.s.start_min)} · {h.s.label}{h.s.venue && ` · ${h.s.venue}`}</li>)}
          </ul>
        )}
      </div>
      <label className="flex items-start gap-2.5 text-[13px]">
        <input type="checkbox" name="notify" defaultChecked className="accent-brand-600 size-4 mt-0.5" />
        <span><b className="font-semibold">Tell affected classes</b><br /><span className="text-slate-500 text-[12px]">Students see a notice on their home screen and timetable. Untick to stay silent.</span></span>
      </label>
      {state?.error && <p className="text-[12.5px] text-rose-600">{state.error}</p>}
      <button disabled={pending} className="btn-primary h-10 px-5">{pending && <Loader2 size={15} className="animate-spin" />} Record absence</button>
    </form>
  );
}
