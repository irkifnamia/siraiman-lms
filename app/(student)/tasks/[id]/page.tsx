import Link from "next/link";
import { ProtectedViewer } from "@/components/ProtectedViewer";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, ExternalLink, FileText, MessageSquare } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { withOwnDue } from "@/lib/queries";
import { attachmentsOf } from "@/lib/attachments";
import { driveConnected, fileHref } from "@/lib/drive";
import { fmtDate, pct, relDue } from "@/lib/format";
import { Badge, Card, statusOf } from "@/components/ui";
import { SubmitForm } from "@/components/SubmitForm";
import { CP, CP2, closesAt } from "@/lib/cp";
import { REACH_SQL } from "@/lib/target";

export default async function TaskDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireStudent();
  const [ar, sr, canUpload, sch] = await Promise.all([
    db()`SELECT a.*, ex.due_at AS own_due FROM assignments a JOIN students st ON st.id = ${s.sid}
         LEFT JOIN task_extensions ex ON ex.assignment_id = a.id AND ex.student_id = st.id
         WHERE a.id = ${Number(id)} AND a.published AND ${db().unsafe(REACH_SQL("a", "st"))}`,
    db()`SELECT * FROM submissions WHERE assignment_id = ${Number(id)} AND student_id = ${s.sid} AND (file_url IS NOT NULL OR status = 'returned')`,
    driveConnected(),
    db()`SELECT 1 FROM scheme_access WHERE assignment_id = ${Number(id)} AND student_id = ${s.sid}`,
  ]);
  const a = withOwnDue(ar as any[])[0];
  if (!a) notFound();
  const sub = sr[0];
  // The three returns are separate: mark (status 'returned'), annotated copy, marking scheme.
  const markBack = sub?.status === "returned";
  const annotatedBack = !!(sub?.annotated_returned_at && sub?.marked_file_url);
  const schemeBack = !!(sch.length && a?.scheme_url);
  const st = statusOf(sub, a.due_at);
  const closes = closesAt(a);
  const closed = !!closes && closes.getTime() <= Date.now();
  const me = a.protected ? (await db()`SELECT full_name, matric FROM students WHERE id = ${s.sid}`)[0] : null;
  const mark = me ? `${me.full_name} · ${me.matric} · ${new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)}` : "";

  return (
    <>
      <Link href={a.category === "assessment" ? "/tasks?cat=assessment" : "/tasks"} className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 mb-3"><ArrowLeft size={14} /> {a.category === "assessment" ? "Assessments" : "Tasks"}</Link>
      <Card className="p-4 mb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11.5px] text-brand-600 font-medium">{a.category === "assessment" ? `Assessment · ${a.kind}` : a.kind}</div>
            <h1 className="text-[17px] font-semibold leading-snug mt-0.5">{a.title}</h1>
          </div>
          <Badge tone={st.tone}>{st.label}</Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-3 text-[12px]">
          <div><div className="text-slate-400">{a.own_due ? "Your new deadline" : "Due"}</div><div className="font-medium">{a.due_at ? fmtDate(a.due_at, true) : "—"}</div><div className="text-slate-400 text-[11px]">{relDue(a.due_at)}</div>{closes && <div className="text-[11px] text-rose-600 mt-0.5">{closed ? "Submission closed" : "Closes"} {fmtDate(closes, true)}</div>}</div>
          <div><div className="text-slate-400">Full mark</div><div className="font-medium">{Number(a.max_mark)}</div></div>
        </div>
        {a.description && <p className="text-[13px] text-slate-600 mt-3 whitespace-pre-line">{a.description}</p>}
        {a.protected
          ? attachmentsOf(a).map((x, i, all) => (
              <div key={i} className="mt-3">
                {all.length > 1 && <div className="text-[12px] font-medium text-slate-600 mb-1">{x.name}</div>}
                <ProtectedViewer aid={a.id} mark={mark} i={i} />
              </div>
            ))
          : attachmentsOf(a).length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {attachmentsOf(a).map((x, i, all) => (
                  <a key={i} href={fileHref(x.ref)!} target="_blank" className="btn-outline max-w-full"><FileText size={15} /><span className="truncate">{all.length > 1 ? x.name : "Question / attachment"}</span></a>
                ))}
              </div>
            )}
      </Card>

      {(markBack || annotatedBack || schemeBack) && (
        <Card className="p-4 mb-3 border-brand-200 bg-brand-50/50">
          <div className="flex items-center justify-between">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-brand-700">{markBack ? "Marked & returned" : "Returned"}</div>
            {markBack && <div className="text-[11.5px] text-slate-500">{fmtDate(sub.returned_at)}</div>}
          </div>
          {markBack && (
            <div className="mt-2 text-[28px] font-semibold text-brand-700">
              {Number(sub.mark)}<span className="text-[15px] text-slate-400 font-normal"> / {Number(a.max_mark)}</span>
              <span className="text-[13px] text-slate-500 font-normal ml-2">{pct(sub.mark, a.max_mark)}%</span>
            </div>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            {annotatedBack && <a href={fileHref(sub.marked_file_url)!} target="_blank" className="btn-primary"><FileText size={15} /> Marked copy</a>}
            {annotatedBack && sub.file_url && <a href={fileHref(sub.file_url)!} target="_blank" className="btn-outline"><ExternalLink size={15} /> Your original</a>}
            {schemeBack && <a href={fileHref(a.scheme_url)!} target="_blank" className="btn-outline"><ClipboardCheck size={15} /> Marking scheme</a>}
          </div>
          {markBack && sub.feedback && (
            <div className="mt-2 flex gap-2 text-[13px] text-slate-700"><MessageSquare size={15} className="mt-0.5 text-brand-600 shrink-0" /><p className="whitespace-pre-line">{sub.feedback}</p></div>
          )}
        </Card>
      )}

      {sub && (
        <Card className="p-4 mb-3">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Your submission</div>
          {sub.file_url ? (
            <a href={fileHref(sub.file_url)!} target="_blank" className="flex items-center gap-2 text-[13px] text-brand-700 font-medium">
              <ExternalLink size={14} /> {sub.file_name || "Open"}
            </a>
          ) : <div className="text-[13px] text-slate-600">{sub.file_name || "Submitted in class"}</div>}
          <div className="text-[11.5px] text-slate-400 mt-1">Submitted {fmtDate(sub.submitted_at, true)}</div>
          {sub.note && <p className="text-[12.5px] text-slate-600 mt-2">“{sub.note}”</p>}
        </Card>
      )}

      {closes && !closed && !sub && (
        <p className="text-[11.5px] text-slate-500 mb-2 px-1">
          {a.category === "assessment"
            ? <>Submit by the deadline. Late submissions are taken for {CP2.closeMin} minutes after it; after that submission closes. Assessments give no class points.</>
            : <>Submit by the deadline. Late submissions are taken for {CP2.closeMin} minutes after it ({CP.late} CP); after that submission closes and no submission is {CP2.none} CP.</>}
        </p>
      )}
      {closed && !markBack && (
        <Card className="p-4 border-rose-200 bg-rose-50/50">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-rose-700">Submission closed</div>
          <p className="text-[13px] text-slate-600 mt-1">
            {sub ? "Your submission above is the one that counts." : "Nothing was submitted for this task."} Submission closed at {fmtDate(closes, true)}, {CP2.closeMin} minutes after the deadline.
          </p>
        </Card>
      )}
      {!closed && !markBack && !annotatedBack && !schemeBack && (
        <Card className="p-4">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-slate-400 mb-3">{sub ? "Resubmit" : "Submit your work"}</div>
          <SubmitForm id={a.id} canUpload={canUpload} resubmit={!!sub} />
        </Card>
      )}
    </>
  );
}
