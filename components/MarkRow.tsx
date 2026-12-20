"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, ExternalLink, FileCheck2, Loader2, MessageSquare, MoreHorizontal, PenLine, Undo2 } from "lucide-react";
import { StudentTaskTools } from "@/components/StudentTaskTools";
import { fmtDate } from "@/lib/format";
import { markSubmission, unreturn } from "@/app/actions/admin";
import { reviewLabel } from "@/lib/reviewTags";
import { ReturnTicks } from "@/components/ReturnPanel";

export function MarkRow({ aid, max, st, due }: { aid: number; max: number; st: any; due: string | null }) {
  const [state, action, pending] = useActionState(safe(markSubmission), null as any);
  const [open, setOpen] = useState(false);
  const [tools, setTools] = useState(false);
  const returned = st.status === "returned";
  const late = st.submitted_at && st.file_url && due && new Date(st.submitted_at) > new Date(due);
  const href = st.file_url?.startsWith("drive:") ? `/api/files/${st.file_url.slice(6)}` : st.file_url;

  return (
    <div className={`px-3.5 py-2.5 hover:bg-slate-50 ${returned ? "bg-emerald-50/60" : ""}`}>
      <form onSubmit={keep(action)} className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <input type="hidden" name="assignment_id" value={aid} />
        <input type="hidden" name="student_id" value={st.id} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium truncate">{st.nickname} <span className="text-slate-400 font-normal text-[11.5px]">{st.matric}</span></div>
          <div className="text-[11px] flex items-center gap-1.5 min-w-0">
            {st.file_url ? (
              <a href={href} target="_blank" className="inline-flex items-center gap-1 text-brand-600 font-medium shrink-0"><ExternalLink size={11} />{st.file_name || "Open"}</a>
            ) : st.sub_pk ? <span className="text-slate-500 shrink-0">{st.file_name || "Marked"}</span> : <span className="text-rose-500 shrink-0">Not submitted</span>}
            {st.marked_file_url && <a href={`/api/files/${st.marked_file_url.slice(6)}`} target="_blank" className="inline-flex items-center gap-0.5 text-emerald-600 shrink-0"><FileCheck2 size={11} />marked</a>}
            {late && <span className="text-amber-600 shrink-0">· late</span>}
            {st.own_due && <span className="shrink-0 rounded px-1 bg-sky-100 text-sky-800 font-medium" title={st.own_note ? `Reason: ${st.own_note}` : "Personal deadline you set"}>own deadline {fmtDate(st.own_due, true)}</span>}
            {st.submitted_by === "admin" && <span className="text-slate-500 shrink-0">· submitted by you · CP {Number(st.cp_points) > 0 ? "+" : ""}{Number(st.cp_points) || 0}</span>}
            {!returned && st.ai_status === "draft" && st.mark !== null && <span className="text-violet-600 shrink-0" title="Claude's draft mark. Open it to check, then save or return.">· Claude draft</span>}
            {!returned && st.ai_status === "error" && st.mark === null && <span className="text-rose-500 shrink-0 truncate" title={st.ai_error || ""}>· Claude couldn't mark</span>}
            {reviewLabel(st.review_tag) && <span className="shrink-0 rounded px-1 bg-amber-100 text-amber-800 font-medium" title="Check this one yourself. The student's feedback has a To improve line about it.">{reviewLabel(st.review_tag)}</span>}
            {st.note && <span className="text-slate-400 truncate">· “{st.note}”</span>}
          </div>
        </div>
        {st.file_url && (
          <Link href={`/admin/assignments/${aid}/mark/${st.id}`} title="Annotate with pen"
            className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-brand-200 text-brand-700 bg-brand-50 text-[12px] font-medium hover:bg-brand-100">
            <PenLine size={14} /><span className="hidden sm:inline">Annotate</span>
          </Link>
        )}
        <button type="button" onClick={() => setTools(!tools)} title="Reopen, delete & reopen, or submit for this student"
          className={`size-8 grid place-items-center rounded-lg ${tools ? "text-slate-800 bg-slate-200" : "text-slate-400 hover:bg-slate-100"}`}>
          <MoreHorizontal size={16} />
        </button>
        <button type="button" onClick={() => setOpen(!open)} title="Feedback"
          className={`size-8 grid place-items-center rounded-lg ${st.feedback || open ? "text-brand-600 bg-brand-50" : "text-slate-400 hover:bg-slate-100"}`}>
          <MessageSquare size={15} />
        </button>
        <div className="flex items-center">
          <input name="mark" type="number" step="0.5" min={0} max={max} defaultValue={st.mark === null ? "" : Number(st.mark)} placeholder="–"
            className="input w-16 h-8 text-right tabular-nums rounded-r-none" />
          <span className="h-8 px-1.5 grid place-items-center border border-l-0 border-slate-200 rounded-r-lg text-[11px] text-slate-400 bg-slate-50">/{max}</span>
        </div>
        <button name="intent" value="save" disabled={pending} title={returned ? "Save. The student sees the new mark and feedback straight away, because the mark is already returned." : "Save the mark and feedback. Students see nothing until you tick Mark and press Return."} className="btn-outline h-8 px-2.5">
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}<span className="hidden sm:inline">Save</span>
        </button>
        <ReturnTicks id={st.id} />
        <div className={`basis-full ${open ? "" : "hidden"}`}>
          <textarea name="feedback" defaultValue={st.feedback ?? ""} placeholder="Feedback for the student…" rows={2} className="input" />
          {returned && <p className="mt-1 text-[11px] text-emerald-700">This mark is already returned, so a saved change shows to the student straight away.</p>}
        </div>
      </form>
      {open && returned && st.sub_pk && (
        <form action={unreturn} className="mt-1.5"><input type="hidden" name="id" value={st.sub_pk} /><input type="hidden" name="assignment_id" value={aid} />
          <button className="btn-ghost h-7 text-[12px]"><Undo2 size={13} /> Un-return (hide mark)</button></form>
      )}
      {tools && <StudentTaskTools aid={aid} st={st} onClose={() => setTools(false)} />}
      {state?.error && <p className="text-[11.5px] text-rose-600 mt-1">{state.error}</p>}
      {state?.ok && <p className="text-[11.5px] text-emerald-600 mt-1">{returned ? "Saved, and the student sees it" : "Saved, not returned yet"} ✓</p>}
    </div>
  );
}
