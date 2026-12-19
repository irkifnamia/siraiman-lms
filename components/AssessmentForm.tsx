"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { saveAssessment } from "@/app/actions/admin";
import { ASSESSMENT_KINDS } from "@/lib/work";

export function AssessmentForm({ a, classes }: { a?: any; classes: string[] }) {
  const [state, action, pending] = useActionState(safe(saveAssessment), null as any);
  const d = (v: any) => (v ? new Date(v).toISOString().slice(0, 10) : "");
  const [scale, setScale] = useState<string>(a?.scale ?? "mark");
  return (
    <form onSubmit={keep(action)} className="space-y-3">
      {a && <input type="hidden" name="id" value={a.id} />}
      <input name="title" required defaultValue={a?.title ?? ""} placeholder="Name, e.g. UPS 1 or Individual Assignment 1" className="input h-10 text-[14px] font-semibold" />
      <div className="grid grid-cols-2 gap-3">
        <label><span className="label">Type</span>
          <select name="kind" defaultValue={a?.kind ?? "Individual assignment"} className="input">{(a?.kind && !ASSESSMENT_KINDS.includes(a.kind) ? [a.kind, ...ASSESSMENT_KINDS] : ASSESSMENT_KINDS).map((k) => <option key={k}>{k}</option>)}</select></label>
        <label><span className="label">Class</span>
          <select name="class_code" defaultValue={a?.class_code ?? ""} className="input"><option value="">All classes</option>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="col-span-2"><span className="label">Result</span>
          <select name="scale" value={scale} onChange={(e) => setScale(e.target.value)} className="input">
            <option value="mark">Mark (counts in the average %)</option>
            <option value="points">Points with a grade, e.g. PSPM NG 0–4 (ranked on its own)</option>
          </select></label>
        <label><span className="label">{scale === "points" ? "Highest points" : "Full mark"}</span><input key={scale} name="max_mark" type="number" step="0.01" min="1" required defaultValue={a && (a.scale ?? "mark") === scale ? Number(a.max_mark) : scale === "points" ? 4 : 100} className="input" /></label>
        <label><span className="label">Weight % (optional)</span><input name="weight" type="number" step="0.5" min="0" max="100" defaultValue={a?.weight != null ? Number(a.weight) : ""} placeholder="e.g. 10" className="input" /></label>
        <label className="col-span-2 sm:col-span-1"><span className="label">Date (optional)</span><input name="held_on" type="date" defaultValue={d(a?.held_on)} className="input" /></label>
      </div>
      <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="published" defaultChecked={a?.published ?? false} className="accent-brand-600 size-4" /> Show marks to students</label>
      {state?.error && <p className="text-[12.5px] text-rose-600">{state.error}</p>}
      <button disabled={pending} className="btn-primary">{pending && <Loader2 size={14} className="animate-spin" />}{a ? "Save" : "Create & enter marks"}</button>
    </form>
  );
}
