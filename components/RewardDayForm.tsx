"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState } from "react";
import { Loader2, Plus } from "lucide-react";
import { addRewardDay } from "@/app/actions/admin";

export function RewardDayForm() {
  const [state, action, pending] = useActionState(safe(addRewardDay), null as any);
  return (
    <form key={state?.ok ? state.at : "f"} onSubmit={keep(action)} className="flex flex-wrap items-end gap-2">
      <label><span className="label">Date</span><input name="date" type="date" required className="input w-40" /></label>
      <label className="flex-1 min-w-40"><span className="label">Note (optional)</span><input name="note" placeholder="e.g. Extra round before UPS2" className="input" /></label>
      <button disabled={pending} className="btn-outline h-10">{pending ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Add date</button>
      {state?.error && <span className="w-full text-[12px] text-rose-600">{state.error}</span>}
    </form>
  );
}
