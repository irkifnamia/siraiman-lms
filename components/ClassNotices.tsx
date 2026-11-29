import { CalendarCheck, CalendarX2, UserRoundCheck, BookOpenCheck } from "lucide-react";
import { fmtDay, slotTime } from "@/lib/absence";

/** Student-facing notices about missed / replacement classes. */
export function ClassNotices({ items }: { items: any[] }) {
  if (!items.length) return null;
  return (
    <div className="space-y-2 mb-5">
      {items.map((s) => {
        const when = `${fmtDay(s.session_date)} · ${slotTime(s.start_min, s.end_min)}`;
        const Icon = s.outcome === "covered" ? UserRoundCheck : s.outcome === "selfstudy" ? BookOpenCheck : s.outcome === "replace" && s.repl_date ? CalendarCheck : CalendarX2;
        const tone = s.outcome === "covered" ? "border-l-sky-400" : "border-l-rose-400";
        return (
          <div key={s.id} className={`card border-l-4 ${tone} px-3.5 py-3 flex gap-3`}>
            <Icon size={20} className={s.outcome === "covered" ? "text-sky-600 shrink-0 mt-0.5" : "text-rose-500 shrink-0 mt-0.5"} />
            <div className="min-w-0 text-[13px]">
              {s.outcome === "covered" ? (
                <>
                  <div className="font-semibold text-ink">{s.label} class goes on with {s.covered_by || "another lecturer"}</div>
                  <div className="text-slate-600">{when}{s.venue && ` · ${s.venue}`}</div>
                </>
              ) : (
                <>
                  <div className="font-semibold text-ink">No {s.label}{/lecture/i.test(s.label) ? "" : " class"} · {when}</div>
                  {s.outcome === "replace" && (s.repl_date
                    ? <div className="text-slate-700 mt-0.5"><b className="text-brand-700">Replacement:</b> {fmtDay(s.repl_date)} · {slotTime(s.repl_start, s.repl_end)}{s.repl_venue && <> · <b>{s.repl_venue}</b></>}</div>
                    : <div className="text-slate-500 mt-0.5">Replacement class will be announced.</div>)}
                  {s.outcome === "selfstudy" && <div className="text-slate-700 mt-0.5"><b className="text-brand-700">Self-study:</b> {s.covered_by || "check Tasks for work to do."}</div>}
                  {s.outcome === "cancelled" && <div className="text-slate-500 mt-0.5">This class is cancelled.</div>}
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
