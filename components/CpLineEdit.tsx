"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState, useState } from "react";
import { Loader2, Pencil } from "lucide-react";
import { adjustAutoCp, editCp } from "@/app/actions/admin";

const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** One CP line on a student's page, with inline edit / delete (entries) or adjust / reset (automatic lines). */
export function CpLineEdit({ h, sid }: { h: any; sid: number }) {
  const auto = h.src === "task" || h.src === "assessment";
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(safe(auto ? adjustAutoCp : editCp), null as any);
  const pts = Number(h.points);
  return (
    <div className="px-3.5 py-2">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] truncate">{h.title}</div>
          <div className="text-[11px] text-slate-400 truncate">{h.why}{h.status === "rejected" && " · rejected"}</div>
        </div>
        <b className={`num text-[13px] ${pts > 0 ? "text-emerald-700" : pts < 0 ? "text-rose-600" : "text-slate-400"}`}>{sign(pts)}</b>
        <button type="button" onClick={() => setOpen(!open)} className="text-slate-400 hover:text-brand-700 p-1" aria-label="Edit"><Pencil size={14} /></button>
      </div>
      {open && (
        <form onSubmit={keep(action)} className="mt-2 rounded-lg bg-slate-50 p-2.5 space-y-2">
          {auto ? (<>
            <input type="hidden" name="student_id" value={sid} /><input type="hidden" name="src" value={h.src} /><input type="hidden" name="item_id" value={h.item_id} />
            <div className="text-[11.5px] text-slate-500">Automatic: <b>{sign(Number(h.auto_points))}</b>. Set different points (0 to cancel it).</div>
            <div className="flex gap-2">
              <input name="points" type="number" min={-100} max={100} defaultValue={pts} required className="input h-9 w-20 text-center num" />
              <input name="note" placeholder="Reason (e.g. had MC)" className="input h-9 flex-1" />
            </div>
          </>) : (<>
            <input type="hidden" name="id" value={h.id} />
            <div className="flex gap-2">
              <input name="points" type="number" min={-100} max={100} defaultValue={pts} required className="input h-9 w-20 text-center num" />
              <input name="class_date" type="date" defaultValue={h.class_date ?? ""} className="input h-9 w-36" />
            </div>
            <input name="reason" defaultValue={h.title} required className="input h-9" />
          </>)}
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={pending} className="btn-primary h-8 px-3 text-[12.5px]">{pending && <Loader2 size={13} className="animate-spin" />} Save</button>
            {auto ? (h.adjusted && <button name="reset" value="1" disabled={pending} className="h-8 px-2 text-[12px] text-slate-500">Back to automatic</button>)
              : <button name="delete" value="1" disabled={pending} onClick={(e) => { if (!confirm("Delete these points?")) e.preventDefault(); }} className="h-8 px-2 text-[12px] text-rose-600">Delete</button>}
            <button type="button" onClick={() => setOpen(false)} className="h-8 px-2 text-[12px] text-slate-400">Cancel</button>
            {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
            {state?.ok && !pending && <span className="text-[12px] text-emerald-700">{state.ok} ✓</span>}
          </div>
        </form>
      )}
    </div>
  );
}
