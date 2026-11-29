import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { absenceById, fmtDay } from "@/lib/absence";
import { allSlots } from "@/lib/timetable";
import { Card, Empty, PageHeader, Section } from "@/components/ui";
import { AbsenceForm } from "@/components/AbsenceForm";
import { SessionCard } from "@/components/SessionCard";
import { BulkReplace } from "@/components/BulkReplace";
import { ConfirmButton } from "@/components/Confirm";
import { deleteAbsence, updateAbsence } from "@/app/actions/admin";

const REASONS = ["Leave", "Medical leave", "Course / training", "Meeting", "Official duty", "Other"];

export default async function Absence({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = <Link href="/admin/absences" className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 mb-3"><ArrowLeft size={14} /> Absence & replacement</Link>;
  if (id === "new") {
    const slots = await allSlots();
    return (<>{back}<PageHeader title="Record an absence" sub="Classes on these dates are taken from your timetable" /><Card className="p-4"><AbsenceForm slots={slots} /></Card></>);
  }
  const a = await absenceById(Number(id));
  if (!a) notFound();
  return (
    <>
      {back}
      <PageHeader title={`${fmtDay(a.start_date)}${a.end_date !== a.start_date ? ` – ${fmtDay(a.end_date)}` : ""}`} sub={`${a.reason}${a.note ? ` · ${a.note}` : ""}`} />
      <Card className="p-3.5 mb-5">
        <form action={updateAbsence} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="id" value={a.id} />
          <select name="reason" defaultValue={a.reason} className="input w-auto">{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
          <input name="note" defaultValue={a.note ?? ""} placeholder="Note" className="input flex-1 min-w-40" />
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="notify" defaultChecked={a.notify} className="accent-brand-600 size-4" /> Tell affected classes</label>
          <button className="btn-outline">Update</button>
        </form>
      </Card>
      {a.sessions.length > 1 && <BulkReplace sessions={a.sessions} />}
      <Section title={`Missed classes · ${a.sessions.length}`}>
        {a.sessions.length ? <div className="space-y-3">{a.sessions.map((s: any) => <SessionCard key={`${s.id}-${s.outcome}-${s.repl_date}-${s.repl_start}-${s.repl_end}-${s.repl_venue}-${s.repl_done}`} s={s} />)}</div>
          : <Empty text="No classes in this absence." />}
      </Section>
      <form action={deleteAbsence}><input type="hidden" name="id" value={a.id} />
        <ConfirmButton message="Delete this absence record? Students' notices about it will disappear."><Trash2 size={14} /> Delete record</ConfirmButton></form>
    </>
  );
}
