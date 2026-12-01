import { Check } from "lucide-react";
import { CHAPTERS, WEIGHTS } from "@/lib/course";

const upsTone: Record<string, string> = { "UPS 1": "bg-amber-50 text-amber-800", "UPS 2": "bg-amber-100 text-amber-900", "UPS 3": "bg-amber-200/70 text-amber-900" };

export function CourseWeights() {
  return (
    <div className="card p-3.5">
      <div className="flex h-3 rounded-full overflow-hidden gap-0.5 mb-3">
        {WEIGHTS.map((w) => <div key={w.key} className={w.bar} style={{ width: `${w.pct}%` }} title={`${w.label} ${w.pct}%`} />)}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12.5px]">
        {WEIGHTS.map((w) => (
          <li key={w.key} className="flex items-center gap-2">
            <span className={`size-2.5 rounded-full shrink-0 ${w.dot}`} />
            <span className="flex-1 text-slate-600">{w.short}</span>
            <b className="num text-ink">{w.pct}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChapterMap() {
  const dot = (on?: boolean, c?: string) => on ? <span className={`inline-grid place-items-center size-5 rounded-full text-white ${c}`}><Check size={12} strokeWidth={3} /></span> : <span className="text-slate-300">–</span>;
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-[12.5px] text-center">
        <thead className="bg-slate-50 text-[11px] text-slate-500">
          <tr><th className="py-2 pl-3.5 text-left font-medium">Chapter</th><th className="font-medium">PSPM</th><th className="font-medium">UPS</th><th className="font-medium">Ind. asg.</th><th className="pr-3 font-medium">Group asg.</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {CHAPTERS.map((r) => (
            <tr key={r.chap}>
              <td className="py-2 pl-3.5 text-left"><span className="font-semibold text-ink">{r.chap}</span> <span className="text-[11.5px] text-slate-500">{r.name}</span></td>
              <td>{r.pspm ? <span className="chip bg-violet-50 text-violet-700">{r.pspm.replace(" & ", "&")}</span> : <span className="text-slate-300">–</span>}</td>
              <td>{r.ups ? <span className={`chip ${upsTone[r.ups]}`}>{r.ups}</span> : <span className="text-slate-300">–</span>}</td>
              <td>{dot(r.ind, "bg-brand-600")}</td>
              <td className="pr-3">{dot(r.grp, "bg-sky-500")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-3.5 py-2 border-t border-slate-100 text-[11.5px] text-slate-500">PSPM column shows the exam section (A, B or both) where the chapter is tested.</p>
    </div>
  );
}
