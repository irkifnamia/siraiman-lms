"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { reviewNote } from "@/app/actions/admin";

export function NoteReview({ id, status, remark }: { id: number; status: string; remark: string | null }) {
  const [state, action, pending] = useActionState(safe(reviewNote), null as any);
  return (
    <form onSubmit={keep(action)} className="space-y-2 pt-1">
      <input type="hidden" name="id" value={id} />
      <input name="remark" defaultValue={remark ?? ""} placeholder="Note to student (optional)" className="input h-9 text-[12.5px]" />
      <div className="flex flex-wrap items-center gap-2">
        <button name="status" value="accepted" disabled={pending} className={`h-8 px-3 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-1 ${status === "accepted" ? "bg-emerald-600 text-white" : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50"}`}><Check size={14} /> Accept</button>
        <button name="status" value="rejected" disabled={pending} className={`h-8 px-3 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-1 ${status === "rejected" ? "bg-rose-600 text-white" : "border border-rose-200 text-rose-600 hover:bg-rose-50"}`}><X size={14} /> Not accepted</button>
        {status !== "pending" && <button name="status" value="pending" disabled={pending} className="h-8 px-2 text-[12px] text-slate-500">Undo</button>}
        {pending && <Loader2 size={14} className="animate-spin text-slate-400" />}
        {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
        {state?.ok && !pending && <span className="text-[12px] text-emerald-700">{state.ok} ✓</span>}
      </div>
    </form>
  );
}
