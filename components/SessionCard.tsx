"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState, useState } from "react";
import { Check, Loader2, MapPin } from "lucide-react";
import { saveAbsenceSession } from "@/app/actions/admin";

const OUTCOMES: [string, string][] = [["replace", "Replacement"], ["covered", "Covered"], ["selfstudy", "Self-study"], ["cancelled", "Cancelled"]];
const hm = (m: number) => { const h = Math.floor(m / 60), h12 = ((h + 11) % 12) + 1; return `${h12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
const t = (m?: number | null) => (m == null ? "" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

export function SessionCard({ s }: { s: any }) {
  const [state, action, pending] = useActionState(safe(saveAbsenceSession), null as any);
  const [outcome, setOutcome] = useState<string>(s.outcome);
  const status = s.outcome !== "replace" ? null : s.repl_done ? ["Done", "bg-emerald-50 text-emerald-700"] : s.repl_date ? ["Scheduled", "bg-sky-50 text-sky-700"] : ["Owed", "bg-rose-50 text-rose-600"];
  return (
    <form onSubmit={keep(action)} className="card p-3.5 space-y-3">
      <input type="hidden" name="id" value={s.id} />
      <input type="hidden" name="outcome" value={outcome} />
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[14px] font-bold text-ink">{s.label} {!s.label.toLowerCase().includes(String(s.kind).toLowerCase()) && <span className="font-normal text-slate-500 text-[12.5px]">{s.kind}</span>}</div>
          <div className="text-[12px] text-slate-500 flex items-center gap-1">{fmt(s.session_date)} · {hm(s.start_min)} – {hm(s.end_min)}{s.venue && <> · <MapPin size={11} /> {s.venue}</>}</div>
        </div>
        {status && <span className={`chip ${status[1]}`}>{status[0]}</span>}
      </div>
      <div className="grid grid-cols-4 bg-slate-100 rounded-lg p-0.5 text-[11.5px]">
        {OUTCOMES.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setOutcome(k)} className={`h-8 rounded-md ${outcome === k ? "bg-white shadow-sm text-brand-800 font-semibold" : "text-slate-500"}`}>{l}</button>
        ))}
      </div>
      {outcome === "replace" && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="col-span-2 sm:col-span-1"><span className="label">Replacement date</span><input name="repl_date" type="date" defaultValue={s.repl_date ?? ""} className="input" /></label>
            <label><span className="label">Start</span><input name="repl_start" type="time" defaultValue={t(s.repl_start) || t(s.start_min)} className="input" /></label>
            <label><span className="label">End</span><input name="repl_end" type="time" defaultValue={t(s.repl_end) || t(s.end_min)} className="input" /></label>
            <label className="col-span-2 sm:col-span-1"><span className="label">Venue</span><input name="repl_venue" defaultValue={s.repl_venue ?? s.venue ?? ""} className="input uppercase" /></label>
          </div>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="repl_done" defaultChecked={s.repl_done} className="accent-brand-600 size-4" /> Replacement class done</label>
        </div>
      )}
      {outcome === "covered" && <input name="covered_by" defaultValue={s.covered_by ?? ""} placeholder="Covering lecturer, e.g. Pn. Aisyah" className="input" />}
      {outcome === "selfstudy" && <input name="covered_by" defaultValue={s.covered_by ?? ""} placeholder="Instruction for students, e.g. Do Tutorial 4 Q1–5 (see Tasks)" className="input" />}
      <div className="flex items-center gap-3">
        <button disabled={pending} className="btn-primary h-9">{pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save</button>
        {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
        {state?.ok && !pending && <span className="text-[12px] text-emerald-700">Saved ✓</span>}
        <button name="remove" value="1" disabled={pending} onClick={(e) => { if (!confirm("Remove this class from the absence? Students will no longer see a notice for it.")) e.preventDefault(); }}
          className="ml-auto text-[12px] text-slate-400 hover:text-rose-600">Remove</button>
      </div>
    </form>
  );
}
