"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState } from "react";
import { saveAssignment } from "@/app/actions/admin";
import { toLocalInput } from "@/lib/format";
import { ASSESSMENT_KINDS, TASK_KINDS } from "@/lib/work";
import { TAGS } from "@/lib/tags";
import { TARGET_TAGS, targetCol } from "@/lib/target";
import { attachmentsOf } from "@/lib/attachments";

/**
 * Tasks and assessments run in the app share this form. The category is fixed by where it was opened
 * (Tasks → New task, Assessments → New → Runs in the app) and can't be switched here.
 * Tasks can also target zones and PKA (lib/target.ts); assessments go to the whole class.
 */
export function AssignmentForm({ a, classes, canUpload, category: cat0 = "task" }: { a?: any; classes: string[]; canUpload: boolean; category?: string }) {
  const [state, action, pending] = useActionState(safe(saveAssignment), null as any);
  const cat: string = a?.category ?? cat0;
  const base = cat === "assessment" ? ASSESSMENT_KINDS : TASK_KINDS;
  const kinds = a?.kind && !base.includes(a.kind) ? [a.kind, ...base] : base;
  const noun = cat === "assessment" ? "assessment" : "task";
  const atts = attachmentsOf(a);
  const scheme = a?.scheme_url ?? "";
  return (
    <form onSubmit={keep(action)} className="space-y-3">
      {a && <input type="hidden" name="id" value={a.id} />}
      <input type="hidden" name="category" value={cat} />
      <label className="block"><span className="label">Title</span><input name="title" required defaultValue={a?.title ?? ""} placeholder={cat === "assessment" ? "UPS 1 – Chapters 1 & 2" : "Mini Task 3 – Limits & Continuity"} className="input" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="label">Type</span>
          <select name="kind" defaultValue={a?.kind ?? kinds[0]} className="input">
            {kinds.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Class</span>
          <select name="class_code" defaultValue={a?.class_code ?? ""} className="input">
            <option value="">All classes</option>{classes.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        {cat === "task" && TARGET_TAGS.map((f) => (
          <label key={f} className="block"><span className="label">{TAGS[f].label}</span>
            <select name={targetCol(f)} defaultValue={a?.[targetCol(f)] ?? ""} className="input">
              <option value="">Any</option>{TAGS[f].options.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
        ))}
        {cat === "task" && <p className="col-span-2 -mt-1 text-[11.5px] text-slate-500">Leave Zone and PKA on Any to send the task to the whole class. Set one or more to send it only to students with those tags (set on Student database). Students with no tag set are left out of a filtered task.</p>}
        <label className="block"><span className="label">Due (MYT)</span><input name="due_at" type="datetime-local" defaultValue={toLocalInput(a?.due_at)} className="input" /></label>
        <label className="block"><span className="label">Full mark</span><input name="max_mark" type="number" step="0.5" min="1" defaultValue={a ? Number(a.max_mark) : 100} className="input" /></label>
        {cat === "assessment" && <label className="block"><span className="label">Weight % (optional)</span><input name="weight" type="number" step="0.5" min="0" max="100" defaultValue={a?.weight != null ? Number(a.weight) : ""} placeholder="e.g. 10" className="input" /></label>}
      </div>
      <label className="block"><span className="label">Instructions</span><textarea name="description" defaultValue={a?.description ?? ""} rows={4} className="input" /></label>
      <div>
        <span className="label">Question papers / attachments <span className="font-normal text-slate-400">(as many as you need)</span></span>
        <input type="hidden" name="attachments_keep" value={JSON.stringify(atts)} />
        {atts.length > 0 && (
          <ul className="mb-2 rounded-lg border border-slate-200 divide-y divide-slate-200">
            {atts.map((x, i) => (
              <li key={i} className="flex items-center gap-2 px-2.5 py-1.5 text-[12.5px]">
                <span className="text-slate-400 tabular-nums w-4">{i + 1}</span>
                <span className="flex-1 truncate">{x.name}{!x.ref.startsWith("drive:") && <span className="text-slate-400"> · link</span>}</span>
                <label className="flex items-center gap-1 text-[11.5px] text-slate-500"><input type="checkbox" name="attachment_remove" value={i} className="accent-rose-600 size-3.5" /> Remove</label>
              </li>
            ))}
          </ul>
        )}
        {canUpload && <input name="attachment_files" type="file" multiple className="block text-[12px] file:mr-3 file:h-8 file:px-3 file:rounded-lg file:border file:border-slate-200 file:bg-white file:text-[12px] file:font-medium" />}
        <textarea name="attachment_links" rows={2} placeholder="Or paste Google Drive links, one per line…" className="input mt-2" />
        <p className="text-[11px] text-slate-400 mt-1">{canUpload ? "Pick several files at once if you like. " : ""}New files and links are added after the ones above; tick Remove to take one off. Students see them in this order. Uploads in one save can total about 4 MB, so save big files one at a time.</p>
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
        <span>Protected view<span className="block text-[11.5px] text-slate-500">Students can only view the attachments inside the app: no download, and every page is watermarked with their name and matric. Works with PDFs, photos and Google Drive files.</span></span>
      </label>
      {state?.error && <p className="text-[12.5px] text-rose-600">{state.error}</p>}
      <button disabled={pending} className="btn-primary">{a ? `Save ${noun}` : `Create ${noun}`}</button>
    </form>
  );
}
