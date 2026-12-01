import { CalendarOff, ExternalLink, PenLine } from "lucide-react";
import { fmtDate } from "@/lib/format";
import { Badge, Empty } from "./ui";

const TONE: Record<string, string> = { done: "green", ongoing: "teal", planned: "slate" };

export function PlanList({ rows: input, actions, showLecture }: { rows: any[]; actions?: (r: any) => React.ReactNode; showLecture?: boolean }) {
  let rows = input;
  if (!rows.length) return <Empty text="The lesson plan hasn't been published yet." />;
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
        <div className="mt-3"><Weeks rows={done} actions={actions} showLecture={showLecture} /></div>
      </details>
    )}
    <Weeks rows={rest} actions={actions} showLecture={showLecture} />
    </>
  );
}

const items = (t?: string | null) => (t ? t.split(/;\s*/).map((x) => x.trim()).filter(Boolean) : []);
const BREAK = /break|holiday|christmas|raya|thaipusam|mikraj|ramadhan|new year|^\d/i;
const range = (v: any) => {
  if (!v) return null;
  const a = new Date(v), b = new Date(a.getTime() + 4 * 86400000);
  const f = (d: Date, m: boolean) => d.toLocaleDateString("en-MY", { day: "numeric", ...(m ? { month: "short" } : {}) });
  return `${f(a, a.getMonth() !== b.getMonth())} – ${f(b, true)}`;
};

function Block({ label, list, muted }: { label: string; list: string[]; muted?: boolean }) {
  if (!list.length) return null;
  return (
    <div className="grid grid-cols-[64px_1fr] gap-2 mt-2">
      <div className={`text-[10.5px] font-semibold pt-0.5 ${muted ? "text-slate-400" : "text-brand-700"}`}>{label}</div>
      <ul className={`space-y-0.5 text-[12.5px] ${muted ? "text-slate-500" : "text-slate-700"}`}>
        {list.map((x, i) => <li key={i} className="flex gap-1.5"><span className={`mt-[7px] size-1 rounded-full shrink-0 ${muted ? "bg-slate-300" : "bg-brand-400"}`} />{x}</li>)}
      </ul>
    </div>
  );
}

function Weeks({ rows, actions, showLecture }: { rows: any[]; actions?: (r: any) => React.ReactNode; showLecture?: boolean }) {
  return (
    <ol className="relative border-l border-slate-200 ml-2 space-y-3">
      {rows.map((r) => {
        const acts = r.activities ? String(r.activities).split(/\s*·\s*/).map((x: string) => x.replace(/^Then /, "")).filter(Boolean) : [];
        return (
        <li key={r.id} className="ml-4">
          <span className={`absolute -left-[5px] mt-4 size-2.5 rounded-full ring-4 ring-slate-50 ${r.status === "done" ? "bg-emerald-500" : r.status === "ongoing" ? "bg-brand-500" : "bg-slate-300"}`} />
          <div className={`card p-3.5 ${r.status === "ongoing" ? "border-brand-300 ring-1 ring-brand-100" : ""}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11.5px] font-semibold text-brand-700">
                Week {r.week}{r.start_date && <span className="text-slate-400 font-normal"> · {range(r.start_date)}</span>}
              </div>
              <Badge tone={TONE[r.status]}>{r.status === "ongoing" ? "this week" : r.status}</Badge>
            </div>
            <div className="text-[14.5px] font-semibold text-ink mt-1 leading-snug">
              {String(r.topic).split(/\s*·\s*(?=Chapter)/).map((t: string, i: number) => <div key={i}>{t}</div>)}
            </div>
            <Block label="Tutorial" list={items(r.subtopics)} />
            {showLecture && <Block label="Lecture" list={items(r.lecture)} muted />}
            {acts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2.5 border-t border-slate-100">
                {acts.map((a: string, i: number) => BREAK.test(a)
                  ? <span key={i} className="chip bg-slate-100 text-slate-600 gap-1"><CalendarOff size={11} />{a}</span>
                  : <span key={i} className="chip bg-amber-50 text-amber-800 gap-1"><PenLine size={11} />{a}</span>)}
              </div>
            )}
            {r.objectives && <p className="text-[12px] text-slate-500 mt-2"><b className="font-medium text-slate-600">Outcomes:</b> {r.objectives}</p>}
            {(r.resource_url || actions) && (
              <div className="flex items-center gap-3 mt-2">
                {r.resource_url && <a href={r.resource_url} target="_blank" className="inline-flex items-center gap-1 text-[12px] text-brand-600"><ExternalLink size={13} /> Material</a>}
                {actions?.(r)}
              </div>
            )}
          </div>
        </li>
        );
      })}
    </ol>
  );
}
