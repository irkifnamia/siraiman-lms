import Link from "next/link";
import { BellOff, ChevronRight, Plus } from "lucide-react";
import { absenceList, fmtDay } from "@/lib/absence";
import { Badge, Empty, PageHeader, Stat } from "@/components/ui";

export default async function Absences() {
  const rows = await absenceList();
  const owed = rows.reduce((a: number, r: any) => a + r.owed, 0), done = rows.reduce((a: number, r: any) => a + r.done, 0);
  const scheduled = rows.reduce((a: number, r: any) => a + r.scheduled, 0);
  const missed = rows.reduce((a: number, r: any) => a + r.sessions, 0);
  return (
    <>
      <PageHeader title="Absence & replacement" sub="Classes you'll miss and how they're made up"
        action={<Link href="/admin/absences/new" className="btn-primary"><Plus size={15} /> Absence</Link>} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        <Stat label="Classes missed" value={missed} />
        <Stat label="Replacements owed" value={<span className={owed ? "text-rose-600" : ""}>{owed}</span>} hint="no date yet" />
        <Stat label="Scheduled" value={<span className={scheduled ? "text-sky-700" : ""}>{scheduled}</span>} hint="date set, not yet taught" />
        <Stat label="Replaced" value={<span className={done ? "text-emerald-700" : ""}>{done}</span>} />
      </div>
      {rows.length ? (
        <div className="card divide-y divide-slate-100">
          {rows.map((r: any) => (
            <Link key={r.id} href={`/admin/absences/${r.id}`} className="row flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold text-ink">{fmtDay(r.start_date)}{r.end_date !== r.start_date && ` – ${fmtDay(r.end_date)}`}</div>
                <div className="text-[11.5px] text-slate-500 flex items-center gap-1">{r.reason}{r.note && ` · ${r.note}`} · {r.sessions} class{r.sessions === 1 ? "" : "es"}{!r.notify && <><span>·</span><BellOff size={11} /> silent</>}</div>
              </div>
              {r.owed ? <Badge tone="rose">{r.owed} owed</Badge> : r.scheduled ? <Badge tone="blue">{r.scheduled} scheduled</Badge> : r.sessions ? <Badge tone="green">Settled</Badge> : <Badge>No classes</Badge>}
              <ChevronRight size={15} className="text-slate-300" />
            </Link>
          ))}
        </div>
      ) : <Empty text="No absences recorded."><Link href="/admin/absences/new" className="btn-primary">Record an absence</Link></Empty>}
    </>
  );
}
