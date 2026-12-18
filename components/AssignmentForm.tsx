"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState, useState } from "react";
import { saveAssignment } from "@/app/actions/admin";
import { toLocalInput } from "@/lib/format";
import { ASSESSMENT_KINDS, TASK_KINDS } from "@/lib/work";

/** Tasks and assessments run in the app share this form; category picks which list the item belongs to. */
export function AssignmentForm({ a, classes, canUpload, category: cat0 = "task" }: { a?: any; classes: string[]; canUpload: boolean; category?: string }) {
  const [state, action, pending] = useActionState(safe(saveAssignment), null as any);
  const [cat, setCat] = useState<string>(a?.category ?? cat0);
  const base = cat === "assessment" ? ASSESSMENT_KINDS : TASK_KINDS;
  const kinds = a?.kind && !base.includes(a.kind) ? [a.kind, ...base] : base;
  const noun = cat === "assessment" ? "assessment" : "task";
  const existing = a?.attachment_url ?? "";
  const scheme = a?.scheme_url ?? "";
  return (
    <form onSubmit={keep(action)} className="space-y-3">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div>
        <span className="label">Category</span>
        <input type="hidden" name="category" value={cat} />
        <div className="grid grid-cols-2 gap-2">
          {[["task", "Task", "Tutorial, quiz, assignment"], ["assessment", "Assessment", "AMAT, UPS, PSPM… run in the app"]].map(([k, l, h]) => (
            <button key={k} type="button" onClick={() => setCat(k)}
              className={`rounded-xl border px-3 py-2 text-left ${cat === k ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-200 bg-white"}`}>
              <span className="block text-[13px] font-semibold">{l}</span><span className="block text-[11px] text-slate-500">{h}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="block"><span className="label">Title</span><input name="title" required defaultValue={a?.title ?? ""} placeholder={cat === "assessment" ? "UPS 1 – Chapters 1 & 2" : "Tutorial 3 – Limits & Continuity"} className="input" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="label">Type</span>
          <select key={cat} name="kind" defaultValue={a?.kind ?? kinds[0]} className="input">
            {kinds.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Class</span>
          <select name="class_code" defaultValue={a?.class_code ?? ""} className="input">
            <option value="">All classes</option>{classes.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Due (MYT)</span><input name="due_at" type="datetime-local" defaultValue={toLocalInput(a?.due_at)} className="input" /></label>
        <label className="block"><span className="label">Full mark</span><input name="max_mark" type="number" step="0.5" min="1" defaultValue={a ? Number(a.max_mark) : 100} className="input" /></label>
        {cat === "assessment" && <label className="block"><span className="label">Weight % (optional)</span><input name="weight" type="number" step="0.5" min="0" max="100" defaultValue={a?.weight != null ? Number(a.weight) : ""} placeholder="e.g. 10" className="input" /></label>}
      </div>
      <label className="block"><span className="label">Instructions</span><textarea name="description" defaultValue={a?.description ?? ""} rows={4} className="input" /></label>
      <div>
        <span className="label">Question paper / attachment</span>
        <input type="hidden" name="attachment_keep" value={existing} />
        <input name="attachment_url" type="url" defaultValue={existing.startsWith("drive:") ? "" : existing} placeholder="Paste Google Drive link…" className="input" />
        {canUpload && <input name="attachment_file" type="file" className="mt-2 block text-[12px] file:mr-3 file:h-8 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-white file:text-[12px] file:font-medium" />}
        {existing.startsWith("drive:") && <p className="text-[11px] text-slate-400 mt-1">An uploaded file is attached. Choose a new one to replace it.</p>}
      </div>
      <div>
        <span className="label">Marking scheme <span className="font-normal text-slate-400">(lecturer only)</span></span>
        <input type="hidden" name="scheme_keep" value={scheme} />
        <input name="scheme_url" type="url" defaultValue={scheme.startsWith("drive:") ? "" : scheme} placeholder="Paste Google Drive link…" className="input" />
        {canUpload && <input name="scheme_file" type="file" accept="application/pdf,image/*" className="mt-2 block text-[12px] file:mr-3 file:h-8 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-white file:text-[12px] file:font-medium" />}
        {scheme && <label className="flex items-center gap-2 text-[11.5px] text-slate-500 mt-1"><input type="checkbox" name="scheme_remove" className="accent-brand-600 size-3.5" /> A scheme is attached. Tick to remove it, or choose a new file to replace it.</label>}
      </div>
      <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="published" defaultChecked={a ? a.published : true} className="accent-brand-600 size-4" /> Visible to students</label>
      <label className="flex items-start gap-2 text-[13px]">
        <input type="checkbox" name="protected" defaultChecked={!!a?.protected} className="accent-brand-600 size-4 mt-0.5" />
        <span>Protected view<span className="block text-[11.5px] text-slate-500">Students can only view the attachment inside the app: no download, and every page is watermarked with their name and matric. Works with PDFs, photos and Google Drive files.</span></span>
      </label>
      {state?.error && <p className="text-[12.5px] text-rose-600">{state.error}</p>}
      <button disabled={pending} className="btn-primary">{a ? `Save ${noun}` : `Create ${noun}`}</button>
    </form>
  );
}
