import Link from "next/link";
import { FileText } from "lucide-react";
import { getClasses } from "@/lib/db";
import { fileHref } from "@/lib/drive";
import { titleCase } from "@/lib/format";
import { NOTE_STATUS, dayRange, notesList } from "@/lib/absenceNotes";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { NoteReview } from "@/components/NoteReview";

export default async function StudentAbsences({ searchParams }: { searchParams: Promise<{ status?: string; class?: string }> }) {
  const { status = "pending", class: cls = "" } = await searchParams;
  const st = status === "all" ? "" : status;
  const [rows, classes, pend] = await Promise.all([notesList(st, cls), getClasses(), notesList("pending", "")]);
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ status, class: cls, ...o }).toString();
  const chip = (on: boolean) => `px-3 h-7 rounded-full text-[12px] border inline-flex items-center ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;
  return (
    <>
      <PageHeader title="Student absences" sub="Reasons and documents sent by students" />
      <div className="flex flex-wrap gap-1.5 mb-2">
        {[["pending", `To review${pend.length ? ` · ${pend.length}` : ""}`], ["accepted", "Accepted"], ["rejected", "Not accepted"], ["all", "All"]].map(([k, l]) => <Link key={k} href={qs({ status: k })} className={chip(status === k)}>{l}</Link>)}
      </div>
      <div className="flex flex-wrap gap-1.5 mb-4">
        {["", ...classes].map((c) => <Link key={c || "all"} href={qs({ class: c })} className={chip(cls === c)}>{c || "All classes"}</Link>)}
      </div>
      {rows.length ? (
        <div className="card divide-y divide-slate-100">
          {rows.map((n: any) => {
            const [label, tone] = NOTE_STATUS[n.status] ?? NOTE_STATUS.pending;
            return (
              <div key={n.id} className="px-3.5 py-3 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/admin/students/${n.student_id}`} className="text-[13.5px] font-semibold text-ink">{titleCase(n.full_name)}</Link>
                    <div className="text-[12px] text-slate-500">{n.class_code} · {dayRange(n.start_date, n.end_date)} · {n.reason}{n.by_lecturer && " · recorded by you"}</div>
                  </div>
                  <Badge tone={tone}>{label}</Badge>
                </div>
                {n.detail && <p className="text-[12.5px] text-slate-600">{n.detail}</p>}
                {n.file_url ? <a href={fileHref(n.file_url)!} target="_blank" className="inline-flex items-center gap-1 text-[12px] text-brand-700 font-medium"><FileText size={13} /> {n.file_name || "Document"}</a>
                  : <div className="text-[11.5px] text-slate-400">No document attached</div>}
                <NoteReview id={n.id} status={n.status} remark={n.remark} />
              </div>
            );
          })}
        </div>
      ) : <Empty text={status === "pending" ? "Nothing to review." : "No absence reports here."} />}
    </>
  );
}
