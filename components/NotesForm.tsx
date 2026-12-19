"use client";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { saveStudentNotes } from "@/app/actions/admin";

/** Private intervention notes for one student (the students.notes field, also shown on the student's profile form). */
export function NotesForm({ sid, notes }: { sid: number; notes: string | null }) {
  const [state, action, pending] = useActionState(safe(saveStudentNotes), null as any);
  return (
    <form onSubmit={keep(action)} className="card p-3.5">
      <input type="hidden" name="sid" value={sid} />
      <textarea name="notes" defaultValue={notes ?? ""} rows={5} className="input text-[13px]"
        placeholder="What you noticed, the plan (extra class, consultation, call parent...) and follow-up dates." />
      <div className="flex items-center gap-2 mt-2">
        <button disabled={pending} className="btn-primary h-9">{pending && <Loader2 size={13} className="animate-spin" />}Save notes</button>
        {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
        {state?.ok && <span className="text-[12px] text-emerald-700">{state.ok}</span>}
        <span className="ml-auto text-[11px] text-slate-400">Only you see these.</span>
      </div>
    </form>
  );
}
