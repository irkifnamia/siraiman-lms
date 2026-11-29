"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState, useState } from "react";
import { ChevronDown, Loader2, Users } from "lucide-react";
import { bulkReplace } from "@/app/actions/admin";

const hm = (m: number) => { const h = Math.floor(m / 60), h12 = ((h + 11) % 12) + 1; return `${h12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

export function BulkReplace({ sessions }: { sessions: any[] }) {
  const [state, action, pending] = useActionState(safe(bulkReplace), null as any);
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState<Set<number>>(() => new Set(sessions.filter((s) => s.outcome === "replace").map((s) => s.id)));
  const flip = (id: number) => setOn((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const codes = [...new Set(sessions.filter((s) => on.has(s.id)).flatMap((s) => s.class_codes || []))];
  return (
    <div className="card mb-5 overflow-hidden">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center gap-3 px-3.5 py-3 text-left">
        <span className="size-8 rounded-lg bg-brand-50 text-brand-700 grid place-items-center shrink-0"><Users size={16} /></span>
        <span className="flex-1">
          <span className="block text-[13.5px] font-semibold text-ink">Replace together</span>
          <span className="block text-[12px] text-slate-500">One replacement class for several missed classes: same date, time and venue</span>
        </span>
        <ChevronDown size={16} className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <form onSubmit={keep(action)} className="border-t border-slate-100 p-3.5 space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="label mb-0">Classes to replace · {on.size} of {sessions.length}</span>
              <span className="flex gap-3 text-[12px] font-medium text-brand-700">
                <button type="button" onClick={() => setOn(new Set(sessions.map((s) => s.id)))}>All</button>
                <button type="button" onClick={() => setOn(new Set())}>None</button>
              </span>
            </div>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
              {sessions.map((s) => (
                <li key={s.id}>
                  <label className="flex items-center gap-2.5 px-2.5 py-2 text-[12.5px]">
                    <input type="checkbox" name="sid" value={s.id} checked={on.has(s.id)} onChange={() => flip(s.id)} className="accent-brand-600 size-4" />
                    <span className={on.has(s.id) ? "text-slate-700" : "text-slate-400"}><b className="text-slate-900">{s.label}</b> · {fmt(s.session_date)} · {hm(s.start_min)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="col-span-2 sm:col-span-1"><span className="label">Date</span><input name="repl_date" type="date" required className="input" /></label>
            <label><span className="label">Start</span><input name="repl_start" type="time" required className="input" /></label>
            <label><span className="label">End</span><input name="repl_end" type="time" required className="input" /></label>
            <label className="col-span-2 sm:col-span-1"><span className="label">Venue</span><input name="repl_venue" placeholder="e.g. DKK1" className="input uppercase" /></label>
          </div>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="repl_done" className="accent-brand-600 size-4" /> Replacement class done</label>
          {codes.length > 1 && <p className="text-[12px] text-slate-500">{codes.join(", ")} will each see this replacement in their notice.</p>}
          <div className="flex items-center gap-3">
            <button disabled={pending || !on.size} className="btn-primary h-9">{pending && <Loader2 size={14} className="animate-spin" />} Apply to {on.size} class{on.size === 1 ? "" : "es"}</button>
            {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
            {state?.ok && !pending && <span className="text-[12px] text-emerald-700">{state.ok} ✓</span>}
          </div>
        </form>
      )}
    </div>
  );
}
