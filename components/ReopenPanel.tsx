"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, RotateCcw, X } from "lucide-react";
import { defaultDue, postStudentTask } from "@/components/StudentTaskTools";

type S = { id: number; name: string; cls: string; state: string; own: string | null };

/** Reopen a task for several students at once, each getting the same personal deadline. */
export function ReopenPanel({ aid, students }: { aid: number; students: S[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [due, setDue] = useState(defaultDue());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const flip = (id: number) => setSel((p) => { const s = new Set(p); s.has(id) ? s.delete(id) : s.add(id); return s; });
  const missing = students.filter((s) => s.state === "Missing").map((s) => s.id);
  const byClass = students.reduce((m: Record<string, S[]>, s) => ((m[s.cls] ||= []).push(s), m), {});

  async function go() {
    setErr(null);
    setBusy(true);
    const e = await postStudentTask(aid, { action: "reopen", studentIds: [...sel].join(","), due, note });
    setBusy(false);
    if (e) return setErr(e);
    setOpen(false); setSel(new Set());
    router.refresh();
  }

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} className="btn-outline h-7 px-2.5 text-[12px]"><CalendarClock size={13} />Reopen for students</button>
  );
  return (
    <div className="basis-full mt-2 mb-1 rounded-xl border border-slate-300 bg-white p-3 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
      <div className="flex items-center gap-2 mb-2">
        <CalendarClock size={15} className="text-brand-600" />
        <span className="text-[13px] font-semibold">Reopen with a new deadline</span>
        <span className="flex-1" />
        <button type="button" onClick={() => setOpen(false)} className="size-7 grid place-items-center rounded-md text-slate-400 hover:bg-slate-100" aria-label="Close"><X size={14} /></button>
      </div>
      <p className="text-[11.5px] text-slate-500 mb-2">For special cases such as internet problems. Only the ticked students get this deadline. Submission closes 30 minutes after it, and late (−20) and not-submitted (−50) CP follow it. Students whose work was already returned can't resubmit; use Delete &amp; reopen on their row instead.</p>
      <div className="flex flex-wrap items-end gap-2 mb-2">
        <label className="text-[11.5px] text-slate-600">New deadline (MYT)<input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="input h-8 mt-0.5" /></label>
        <label className="text-[11.5px] text-slate-600 flex-1 min-w-40">Reason (only you see it)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. internet problem" className="input h-8 mt-0.5" /></label>
      </div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        <button type="button" disabled={!missing.length} onClick={() => setSel(new Set(missing))} className="btn-ghost h-7 px-2 text-[12px] disabled:opacity-40">Tick the missing ones ({missing.length})</button>
        <button type="button" onClick={() => setSel(new Set())} className="btn-ghost h-7 px-2 text-[12px]">Clear</button>
      </div>
      <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-200">
        {Object.entries(byClass).map(([cls, list]) => (
          <div key={cls}>
            <div className="px-2.5 py-1 bg-slate-50 text-[11px] font-semibold text-slate-500">{cls}</div>
            {list.map((s) => (
              <label key={s.id} className="flex items-center gap-2 px-2.5 py-1.5 text-[12.5px] hover:bg-slate-50 cursor-pointer">
                <input type="checkbox" checked={sel.has(s.id)} onChange={() => flip(s.id)} className="size-4 accent-brand-600" />
                <span className="flex-1 truncate">{s.name}</span>
                {s.own && <span className="text-[11px] text-sky-700">own deadline {s.own}</span>}
                <span className={`text-[11px] ${s.state === "Missing" ? "text-rose-500" : "text-slate-400"}`}>{s.state}</span>
              </label>
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mt-2">
        <button type="button" disabled={!sel.size || busy} onClick={go} className="btn-primary h-8 px-3 disabled:opacity-40">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}Reopen for {sel.size} student{sel.size === 1 ? "" : "s"}
        </button>
        {err && <span className="text-[11.5px] text-rose-600">{err}</span>}
      </div>
    </div>
  );
}
