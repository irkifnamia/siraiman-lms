import Link from "next/link";
import { ChevronRight, Plus, EyeOff, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { fmtDate, relDue } from "@/lib/format";
import { Badge, Empty, KindIcon, PageHeader } from "@/components/ui";
import { REACH_SQL, targetLabel } from "@/lib/target";

export default async function Assignments() {
  const rows = await db()`
    SELECT a.*,
      (SELECT count(*) FROM submissions WHERE assignment_id=a.id AND file_url IS NOT NULL)::int subs,
      (SELECT count(*) FROM submissions WHERE assignment_id=a.id AND status='submitted')::int pending,
      (SELECT count(*) FROM submissions WHERE assignment_id=a.id AND status='returned')::int returned,
      (SELECT count(*) FROM students s WHERE s.active AND ${db().unsafe(REACH_SQL("a", "s"))})::int total
    FROM assignments a WHERE a.category = 'task' ORDER BY a.due_at DESC NULLS FIRST, a.id DESC`;

  return (
    <>
      <PageHeader title="Tasks" sub={<>Mini tasks, zone tasks, PKA tasks, ole-ole and others · AMAT, UPS, Ultimate Spark go under <Link href="/admin/assessments" className="text-brand-700 font-medium">Assessments</Link></>}
        action={<Link href="/admin/assignments/new" className="btn-primary"><Plus size={15} /> New</Link>} />
      {rows.length ? (
        <div className="card divide-y divide-slate-200">
          {rows.map((a) => (
            <Link key={a.id} href={`/admin/assignments/${a.id}`} className="row flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
              <KindIcon kind={a.kind} size={34} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[13.5px] font-medium">
                  {!a.published && <EyeOff size={13} className="text-slate-400" />}{a.protected && <ShieldCheck size={13} className="text-brand-600 shrink-0" />}<span className="truncate">{a.title}</span>
                </div>
                <div className="text-[11.5px] text-slate-500">
                  {a.kind} · {targetLabel(a)} · {a.due_at ? `${fmtDate(a.due_at, true)} (${relDue(a.due_at)})` : "No due date"}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[12.5px] font-medium tabular-nums">{a.subs}/{a.total}</div>
                {a.pending > 0 ? <Badge tone="amber">{a.pending} to mark</Badge> : a.returned > 0 ? <Badge tone="green">{a.returned} returned</Badge> : null}
              </div>
              <ChevronRight size={15} className="text-slate-300" />
            </Link>
          ))}
        </div>
      ) : <Empty text="No tasks yet."><Link href="/admin/assignments/new" className="btn-primary">Create the first task</Link></Empty>}
    </>
  );
}
