"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { saveStudentResult } from "@/app/actions/admin";
import { semLabels } from "@/lib/semLabels";

export type SemRow = {
  sem: string; course: string | null; trial_mark: number | null; trial_grade: string | null;
  pspm_grade: string | null; pspm_ng: number | null; gabungan: string | null; pngs: number | null;
};

/** Lecturer's editor for a student's past-semester results: one block per semester, plus an empty one to add a semester. */
export function SemResults({ sid, rows }: { sid: number; rows: SemRow[] }) {
  const blank: SemRow = { sem: `SEM ${rows.length + 1}`, course: null, trial_mark: null, trial_grade: null, pspm_grade: null, pspm_ng: null, gabungan: null, pngs: null };
  return (
    <div className="card divide-y divide-slate-200">
      {rows.map((r) => <Block key={r.sem} sid={sid} r={r} />)}
      <Block key={`new-${rows.length}`} sid={sid} r={blank} isNew />
    </div>
  );
}

function F({ n, l, d, p, w = "" }: { n: string; l: string; d: any; p?: string; w?: string }) {
  return <label className={w}><span className="label">{l}</span><input name={n} defaultValue={d ?? ""} placeholder={p} className="input h-9 text-[13px] uppercase" /></label>;
}

const n2 = (v: number | null) => (v != null ? Number(v).toFixed(2) : "");

function Block({ sid, r, isNew = false }: { sid: number; r: SemRow; isNew?: boolean }) {
  const [state, action, pending] = useActionState(safe(saveStudentResult), null as any);
  const L = semLabels(r.sem, r.course);
  return (
    <form onSubmit={keep(action)} className="px-3.5 py-3 space-y-2">
      <input type="hidden" name="sid" value={sid} />
      {!isNew && <input type="hidden" name="orig" value={r.sem} />}
      {isNew && <div className="text-[12px] font-semibold text-slate-500">Add a semester</div>}
      <div className="grid grid-cols-4 gap-2">
        <F n="sem" l="Semester" d={r.sem} />
        <F n="course" l="Course" d={r.course} p="SM015" />
        <F n="trial_mark" l={`${L.trial} mark${r.trial_grade ? ` · ${r.trial_grade}` : ""}`} d={r.trial_mark != null ? Number(r.trial_mark) : ""} p="/100" w="col-span-2" />
        <F n="pspm_grade" l={`${L.pspm} grade`} d={r.pspm_grade} p="A-" />
        <F n="pspm_ng" l={`${L.pspm} NG`} d={n2(r.pspm_ng)} p="3.67" />
        <F n="gabungan" l={L.gred} d={r.gabungan} p="3A 1A-" />
        <F n="pngs" l={L.pngs} d={n2(r.pngs)} p="3.92" />
      </div>
      <div className="flex items-center gap-2">
        <button disabled={pending} className="btn-outline h-8 text-[12px]">{pending && <Loader2 size={13} className="animate-spin" />}{isNew ? "Add" : "Save"}</button>
        {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
        {state?.ok && !isNew && <span className="text-[12px] text-emerald-700">{state.ok} Clear every box to remove this semester.</span>}
      </div>
    </form>
  );
}
