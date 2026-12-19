"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { saveStudentResult } from "@/app/actions/admin";

type Row = { sem: string; pngs: number | null; gabungan: string | null };

/** Lecturer's editor for a student's official semester results: one line per semester, plus an empty line to add one. */
export function SemResults({ sid, rows }: { sid: number; rows: Row[] }) {
  const next = `SEM ${rows.length + 1}`;
  return (
    <div className="card divide-y divide-slate-100">
      {rows.map((r) => <Line key={r.sem} sid={sid} r={r} />)}
      <Line key={`new-${rows.length}`} sid={sid} r={{ sem: next, pngs: null, gabungan: null }} isNew />
    </div>
  );
}

function Line({ sid, r, isNew = false }: { sid: number; r: Row; isNew?: boolean }) {
  const [state, action, pending] = useActionState(safe(saveStudentResult), null as any);
  return (
    <form onSubmit={keep(action)} className="px-3.5 py-2.5">
      <input type="hidden" name="sid" value={sid} />
      {!isNew && <input type="hidden" name="orig" value={r.sem} />}
      <div className="flex items-end gap-2">
        <label className="w-20 shrink-0"><span className="label">Semester</span><input name="sem" defaultValue={r.sem} className="input h-9 text-[12.5px] uppercase" /></label>
        <label className="w-20 shrink-0"><span className="label">PNGS</span><input name="pngs" defaultValue={r.pngs != null ? Number(r.pngs).toFixed(2) : ""} inputMode="decimal" placeholder="3.92" className="input h-9 text-[13px] font-semibold num" /></label>
        <label className="min-w-0 flex-1"><span className="label">Gabungan PSPM</span><input name="gabungan" defaultValue={r.gabungan ?? ""} placeholder="3A 1A-" className="input h-9 text-[13px] uppercase" /></label>
        <button disabled={pending} className="btn-outline h-9 shrink-0">{pending && <Loader2 size={13} className="animate-spin" />}{isNew ? "Add" : "Save"}</button>
      </div>
      {state?.error && <p className="text-[12px] text-rose-600 mt-1">{state.error}</p>}
      {state?.ok && !isNew && <p className="text-[12px] text-emerald-700 mt-1">{state.ok} Clear PNGS and Gabungan to remove this semester.</p>}
    </form>
  );
}
