import { FileText } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { driveConnected, fileHref } from "@/lib/drive";
import { NOTE_REASONS, NOTE_STATUS, dayRange, notesForStudent } from "@/lib/absenceNotes";
import { Badge, Card, PageHeader, Section } from "@/components/ui";
import { AbsenceNoteForm } from "@/components/AbsenceNoteForm";
import { ConfirmButton } from "@/components/Confirm";
import { withdrawNote } from "@/app/actions/student";
import { BRAND } from "@/lib/brand";

export default async function MyAbsence() {
  const s = await requireStudent();
  const [notes, drive] = await Promise.all([notesForStudent(s.sid), driveConnected()]);
  const sp = s.preview;
  return (
    <>
      <PageHeader title="Absence" sub={sp ? `You're recording this for ${s.name}. It will show as sent by you.` : `Missed a class? Tell ${BRAND.teacher} why and attach your MC or letter.`} />
      <Section title="Report an absence"><Card className="p-4"><AbsenceNoteForm reasons={NOTE_REASONS} canUpload={drive} label={sp ? `Record for ${s.name}` : undefined} /></Card></Section>
      <Section title="Sent">
        {notes.length ? (
          <div className="card divide-y divide-slate-100">
            {notes.map((n: any) => {
              const [label, tone] = NOTE_STATUS[n.status] ?? NOTE_STATUS.pending;
              return (
                <div key={n.id} className="px-3.5 py-3 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[13.5px] font-semibold text-ink">{dayRange(n.start_date, n.end_date)}</div>
                      <div className="text-[12px] text-slate-500">{n.reason}{n.by_lecturer && ` · recorded by ${BRAND.teacher}`}</div>
                    </div>
                    <Badge tone={tone}>{label}</Badge>
                  </div>
                  {n.detail && <p className="text-[12.5px] text-slate-600">{n.detail}</p>}
                  {n.file_url && <a href={fileHref(n.file_url)!} target="_blank" className="inline-flex items-center gap-1 text-[12px] text-brand-700 font-medium"><FileText size={13} /> {n.file_name || "Document"}</a>}
                  {n.remark && <p className="text-[12.5px] rounded-lg bg-slate-50 px-2.5 py-1.5"><b>{BRAND.teacher}:</b> {n.remark}</p>}
                  {n.status === "pending" && (
                    <form action={withdrawNote}><input type="hidden" name="id" value={n.id} />
                      <ConfirmButton message="Withdraw this absence report?" className="text-[12px] text-slate-400 hover:text-rose-600">Withdraw</ConfirmButton></form>
                  )}
                </div>
              );
            })}
          </div>
        ) : <p className="text-[12.5px] text-slate-500">Nothing sent yet.</p>}
      </Section>
    </>
  );
}
