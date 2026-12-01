import { ExternalLink } from "lucide-react";
import { fmtDate } from "@/lib/format";
import { Badge, Empty } from "./ui";

const TONE: Record<string, string> = { done: "green", ongoing: "teal", planned: "slate" };

export function PlanList({ rows: input, actions }: { rows: any[]; actions?: (r: any) => React.ReactNode }) {
  let rows = input;
  if (!rows.length) return <Empty text="The learning plan hasn't been published yet." />;
  // Weeks with dates get their status from the calendar: done once the next week starts, current this week.
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const d = (v: any) => (v ? new Date(v).toISOString().slice(0, 10) : null);
  rows = rows.map((r, i) => {
    const start = d(r.start_date);
    if (!start) return r;
    const next = d(rows.slice(i + 1).find((x) => x.start_date)?.start_date) ?? new Date(Date.parse(start) + 7 * 86400000).toISOString().slice(0, 10);
    return { ...r, status: today >= next ? "done" : today >= start ? "ongoing" : "planned", auto: true };
  });
  const cut = rows.findIndex((r) => !(r.auto && r.status === "done"));
  const done = cut === -1 ? rows : rows.slice(0, cut), rest = cut === -1 ? [] : rows.slice(cut);
  return (
    <>
    {done.length > 0 && (
      <details className="mb-3 group">
        <summary className="cursor-pointer list-none text-[12.5px] font-medium text-brand-700">
          <span className="group-open:hidden">Show {done.length} earlier week{done.length > 1 ? "s" : ""}</span><span className="hidden group-open:inline">Hide earlier weeks</span>
        </summary>
        <div className="mt-3"><Weeks rows={done} actions={actions} /></div>
      </details>
    )}
    <Weeks rows={rest} actions={actions} />
    </>
  );
}

function Weeks({ rows, actions }: { rows: any[]; actions?: (r: any) => React.ReactNode }) {
  return (
    <ol className="relative border-l border-slate-200 ml-2 space-y-3">
      {rows.map((r) => (
        <li key={r.id} className="ml-4">
          <span className={`absolute -left-[5px] mt-4 size-2.5 rounded-full ring-4 ring-slate-50 ${r.status === "done" ? "bg-emerald-500" : r.status === "ongoing" ? "bg-brand-500" : "bg-slate-300"}`} />
          <div className={`card p-3.5 ${r.status === "ongoing" ? "border-brand-300 ring-1 ring-brand-100" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11.5px] font-semibold text-brand-700">
                Week {r.week}{r.start_date && <span className="text-slate-400 font-normal"> · {fmtDate(r.start_date)}</span>}
              </div>
              <Badge tone={TONE[r.status]}>{r.status === "ongoing" ? "this week" : r.status}</Badge>
            </div>
            <div className="text-[14px] font-medium mt-1">{r.topic}</div>
            {r.subtopics && <p className="text-[12.5px] text-slate-600 mt-1 whitespace-pre-line">{r.subtopics}</p>}
            {r.objectives && <p className="text-[12px] text-slate-500 mt-1.5"><b className="font-medium text-slate-600">Outcomes:</b> {r.objectives}</p>}
            {r.activities && <p className="text-[12px] text-amber-800 bg-amber-50 rounded-md px-2 py-1 mt-1.5">{r.activities}</p>}
            <div className="flex items-center gap-3 mt-2">
              {r.resource_url && <a href={r.resource_url} target="_blank" className="inline-flex items-center gap-1 text-[12px] text-brand-600"><ExternalLink size={13} /> Material</a>}
              {actions?.(r)}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
