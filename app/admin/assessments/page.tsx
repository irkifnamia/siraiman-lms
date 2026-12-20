import Link from "next/link";
import { ChevronRight, EyeOff, Plus, Smartphone, PencilLine } from "lucide-react";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ChapterMap, CourseWeights } from "@/components/CourseStructure";

/** Assessments in both modes: run in the app (assignments.category = 'assessment') and marks keyed in (assessments table). */
export default async function Assessments() {
  const [keyin, app] = await Promise.all([
    db()`SELECT a.*, (SELECT count(*) FROM assessment_marks m WHERE m.assessment_id = a.id AND m.mark IS NOT NULL)::int entered,
        (SELECT count(*) FROM students s WHERE s.active AND (a.class_code IS NULL OR s.class_code = a.class_code))::int total
      FROM assessments a`,
    db()`SELECT a.*,
        (SELECT count(*) FROM submissions WHERE assignment_id=a.id AND file_url IS NOT NULL)::int subs,
        (SELECT count(*) FROM submissions WHERE assignment_id=a.id AND status='submitted')::int pending,
        (SELECT count(*) FROM submissions WHERE assignment_id=a.id AND status='returned')::int returned,
        (SELECT count(*) FROM students WHERE active AND (a.class_code IS NULL OR class_code=a.class_code))::int total
      FROM assignments a WHERE a.category = 'assessment'`,
  ]);
  const rows: any[] = [
    ...app.map((a) => ({ ...a, mode: "app", on: a.due_at, href: `/admin/assignments/${a.id}` })),
    ...keyin.map((a) => ({ ...a, mode: "keyin", on: a.held_on, href: `/admin/assessments/${a.id}` })),
  ].sort((x: any, y: any) => (y.on ? +new Date(y.on) : Infinity) - (x.on ? +new Date(x.on) : Infinity) || +new Date(y.created_at) - +new Date(x.created_at));
  return (
    <>
      <PageHeader title="Assessments" sub="AMAT, UPS, assignments, Ultimate Spark · run in the app or key in marks"
        action={<Link href="/admin/assessments/new" className="btn-primary"><Plus size={15} /> New</Link>} />
      <details className="mb-5 group">
        <summary className="cursor-pointer list-none flex items-center justify-between text-[14px] font-semibold mb-2">Course assessment structure <span className="text-[12px] font-medium text-brand-700 group-open:hidden">Show</span><span className="text-[12px] font-medium text-brand-700 hidden group-open:inline">Hide</span></summary>
        <div className="space-y-3"><CourseWeights /><ChapterMap /></div>
      </details>
      {rows.length ? (
        <div className="card divide-y divide-slate-100">
          {rows.map((a) => (
            <Link key={`${a.mode}${a.id}`} href={a.href} className="row flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
              <span className={`grid place-items-center size-[34px] rounded-xl shrink-0 ${a.mode === "app" ? "bg-brand-50 text-brand-700" : "bg-amber-50 text-amber-700"}`}>
                {a.mode === "app" ? <Smartphone size={16} /> : <PencilLine size={16} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">{!a.published && <EyeOff size={13} className="text-slate-400" />}<span className="truncate">{a.title}</span></div>
                <div className="text-[11.5px] text-slate-500">
                  {a.mode === "app" ? "In the app" : a.scale === "points" ? "Points" : "Marks only"} · {a.kind} · {a.class_code || "All classes"} · /{Number(a.max_mark)}{a.weight != null && ` · ${Number(a.weight)}%`}{a.on && ` · ${fmtDate(a.on)}`}
                </div>
              </div>
              <div className="text-right shrink-0 space-y-1">
                {a.mode === "app" ? (
                  <>
                    <div className="text-[13px] font-bold num text-ink">{a.subs}/{a.total}</div>
                    {a.pending > 0 ? <Badge tone="amber">{a.pending} to mark</Badge> : a.returned > 0 ? <Badge tone="green">{a.returned} returned</Badge> : !a.published ? <Badge>Hidden</Badge> : null}
                  </>
                ) : (
                  <>
                    <div className="text-[13px] font-bold num text-ink">{a.entered}/{a.total}</div>
                    {a.published ? <Badge tone="green">Visible</Badge> : <Badge>Hidden</Badge>}
                  </>
                )}
              </div>
              <ChevronRight size={15} className="text-slate-300" />
            </Link>
          ))}
        </div>
      ) : <Empty text="No assessments yet. Run one in the app like a task, or key in marks for one done outside the app."><Link href="/admin/assessments/new" className="btn-primary">New assessment</Link></Empty>}
    </>
  );
}
