"use client";
import { useState } from "react";
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import type { AiDetail } from "@/lib/aiMark";

/** Lecturer-only view of Claude's draft marking for one submission (shown in the marker). */
export function AiDraftPanel({ status, detail }: { status: string | null; detail: AiDetail | null }) {
  const [open, setOpen] = useState(status === "draft");
  if (!detail || !status) return null;
  if (detail.error) {
    return <div className="px-3 py-1.5 text-[11.5px] bg-rose-50 text-rose-700 border-b border-rose-100 flex gap-1.5"><Sparkles size={13} className="mt-0.5 shrink-0" />Claude couldn't mark this: {detail.error}</div>;
  }
  const tone = detail.confidence === "low" ? "text-rose-600" : detail.confidence === "medium" ? "text-amber-600" : "text-emerald-600";
  return (
    <div className="bg-violet-50 border-b border-violet-100 text-[12px]">
      <button onClick={() => setOpen(!open)} className="w-full px-3 py-1.5 flex items-center gap-1.5 text-violet-800 text-left">
        <Sparkles size={13} className="shrink-0" />
        <span className="font-semibold">{status === "draft" ? "Claude's draft: check it, then save or return" : "Marked first by Claude"}</span>
        {detail.raw_total != null && <span className="text-violet-600">· {detail.raw_total}/{detail.scheme_total} on the scheme</span>}
        {detail.confidence && <span className={tone}>· {detail.confidence} confidence</span>}
        <span className="flex-1" />{open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>
      {open && (
        <div className="px-3 pb-2 max-h-48 overflow-y-auto">
          {detail.notes && <p className="text-amber-800 bg-amber-50 border border-amber-100 rounded-md px-2 py-1 mb-1.5">For you: {detail.notes}</p>}
          <table className="w-full text-[11.5px]">
            <tbody>
              {(detail.breakdown || []).map((r, i) => (
                <tr key={i} className="align-top border-t border-violet-100 first:border-0">
                  <td className="py-0.5 pr-2 font-medium whitespace-nowrap">{r.question}</td>
                  <td className="py-0.5 pr-2 tabular-nums whitespace-nowrap">{r.awarded}/{r.max}</td>
                  <td className="py-0.5 pr-2 text-violet-700 whitespace-nowrap">{r.labels}</td>
                  <td className="py-0.5 text-slate-600">{r.comment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
