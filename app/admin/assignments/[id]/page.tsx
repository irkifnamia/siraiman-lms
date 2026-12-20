import Link from "next/link";
import { ReturnHead, ReturnProvider } from "@/components/ReturnPanel";
import { retItem } from "@/lib/returnState";
import { ReopenPanel } from "@/components/ReopenPanel";
import { attachmentsOf } from "@/lib/attachments";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, Download, FileText, Trash2 } from "lucide-react";
import { db, getClasses } from "@/lib/db";
import { driveConnected, fileHref } from "@/lib/drive";
import { fmtDate, relDue } from "@/lib/format";
import { Badge, Card, PageHeader, Section, Stat } from "@/components/ui";
import { AssignmentForm } from "@/components/AssignmentForm";
import { MarkRow } from "@/components/MarkRow";
import { ConfirmButton } from "@/components/Confirm";
import { deleteAssignment } from "@/app/actions/admin";
import { AiMarkButton } from "@/components/AiMarkButton";
import { aiConfigured } from "@/lib/aiMark";
import { REACH_SQL, targetLabel, targetTags } from "@/lib/target";

export default async function AssignmentDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; f?: string; class?: string; cat?: string }>;
}) {
  const { id } = await params;
  const { edit, f = "all", class: cf = "", cat } = await searchParams;
  const [classes, canUpload] = await Promise.all([getClasses(), driveConnected()]);

  if (id === "new") {
    return (
      <>
        <BackTo cat={cat} />
        <PageHeader title={cat === "assessment" ? "New assessment · runs in the app" : "New task"}
          sub={cat === "assessment" ? "Students submit in the app and you mark and return it, just like a task." : undefined} />
        <Card className="p-4"><AssignmentForm classes={classes} canUpload={canUpload} category={cat === "assessment" ? "assessment" : "task"} /></Card>
      </>
    );
  }

  const aid = Number(id);
  const [ar, rows] = await Promise.all([
    db()`SELECT * FROM assignments WHERE id = ${aid}`,
    db()`
      SELECT st.id, st.nickname, st.matric, st.class_code, sb.id AS sub_pk, sb.file_url, sb.file_name, sb.note,
             sb.submitted_at, sb.status, sb.mark, sb.feedback, sb.marked_file_url, sb.ai_status, sb.ai_detail->>'error' AS ai_error, sb.review_tag, sb.annotated_returned_at, sb.returned_at, sb.cp_points, sb.submitted_by, ex.due_at AS own_due, ex.note AS own_note,
             CASE WHEN jsonb_typeof(sb.annotations->'items') = 'array' THEN jsonb_array_length(sb.annotations->'items') ELSE 0 END AS ink,
             EXISTS (SELECT 1 FROM scheme_access sa WHERE sa.assignment_id = a.id AND sa.student_id = st.id) AS scheme_given
      FROM students st
      JOIN assignments a ON a.id = ${aid}
      LEFT JOIN submissions sb ON sb.student_id = st.id AND sb.assignment_id = a.id
      LEFT JOIN task_extensions ex ON ex.student_id = st.id AND ex.assignment_id = a.id
      WHERE st.active AND (${db().unsafe(REACH_SQL("a", "st"))} OR sb.id IS NOT NULL)
      ORDER BY st.class_code, st.nickname`,
  ]);
  const a = ar[0];
  if (!a) notFound();

  const subs = rows.filter((r) => r.file_url);
  const toMark = rows.filter((r) => r.sub_pk && r.status === "submitted");
  const returned = rows.filter((r) => r.status === "returned");
  const aiPending = rows.filter((r) => r.file_url && r.status === "submitted" && r.mark === null).length;
  const aiState = !aiConfigured() ? "no-key" : !a.scheme_url ? "no-scheme" : a.due_at && new Date(a.due_at) > new Date() ? "before-due" : "ready";
  const FILTERS: [string, string, (r: any) => boolean][] = [
    ["all", "All", () => true],
    ["submitted", "Submitted", (r) => !!r.file_url],
    ["tomark", "To mark", (r) => !!r.sub_pk && r.status === "submitted"],
    ["missing", "Missing", (r) => !r.file_url && !r.sub_pk],
    ["returned", "Returned mark", (r) => r.status === "returned"],
    ["rannot", "Returned annotated", (r) => !!r.annotated_returned_at],
    ["rscheme", "Returned scheme", (r) => !!r.scheme_given],
    ["review", "Check these", (r) => !!r.review_tag],
    ["own", "Own deadline", (r) => !!r.own_due],
  ];
  const inClass = rows.filter((r) => !cf || r.class_code === cf);
  const test = (FILTERS.find(([k]) => k === f) || FILTERS[0])[2];
  const filtered = inClass.filter(test);
  const byClass = filtered.reduce((m: Record<string, any[]>, r) => ((m[r.class_code] ||= []).push(r), m), {});
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ f, class: cf, ...o }).toString();
  const chip = (on: boolean) => `px-3 h-7 rounded-full text-[12px] border inline-flex items-center whitespace-nowrap ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-300 text-slate-600 hover:border-brand-300"}`;
  const taskClasses = a.class_code ? [a.class_code] : classes;

  return (
    <>
      <BackTo cat={a.category} />
      <PageHeader title={a.title}
        sub={<>{a.category === "assessment" && <><Badge tone="teal">Assessment</Badge>{" "}</>}{a.kind}{a.weight != null && ` · ${Number(a.weight)}%`} · {targetLabel(a)} · {a.due_at ? `${fmtDate(a.due_at, true)} · ${relDue(a.due_at)}` : "No due date"} {Number(a.cp_rules) === 2 ? <Badge tone="rose">closes 30 min after due</Badge> : <Badge>old CP rules</Badge>} {!a.published && <Badge>hidden</Badge>} {a.protected && <Badge tone="teal">protected</Badge>}</>}
        action={<Link href={edit ? `/admin/assignments/${a.id}` : `?edit=1`} className="btn-outline">{edit ? "Close" : "Edit"}</Link>} />

      {edit ? (
        <Card className="p-4 mb-5">
          <AssignmentForm a={a} classes={classes} canUpload={canUpload} />
          <form action={deleteAssignment} className="mt-3 pt-3 border-t border-slate-200">
            <input type="hidden" name="id" value={a.id} />
            <ConfirmButton message={`Delete this ${a.category === "assessment" ? "assessment" : "task"} and all its submissions?`}><Trash2 size={14} /> Delete {a.category === "assessment" ? "assessment" : "task"}</ConfirmButton>
          </form>
        </Card>
      ) : (a.description || attachmentsOf(a).length > 0 || a.scheme_url) && (
        <Card className="p-4 mb-5">
          {a.description && <p className="text-[13px] text-slate-600 whitespace-pre-line">{a.description}</p>}
          <div className="flex flex-wrap gap-2">
            {attachmentsOf(a).map((x, i, all) => <a key={i} href={fileHref(x.ref)!} target="_blank" className="btn-outline mt-3 max-w-full"><FileText size={15} /><span className="truncate">{all.length > 1 ? x.name : "Attachment"}</span></a>)}
            {a.scheme_url && <a href={fileHref(a.scheme_url)!} target="_blank" className="btn-outline mt-3"><ClipboardCheck size={15} /> Marking scheme</a>}
          </div>
        </Card>
      )}

      {targetTags(a).length > 0 && (
        <p className="mb-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-[12.5px] text-brand-800">
          Only for students in {a.class_code || "any class"} with {targetTags(a).map(([l, v]) => `${l} ${v}`).join(" and ")} ({rows.length} {rows.length === 1 ? "student" : "students"}). Others don't see it and get no CP for it. Change a student's tags on Student database.
        </p>
      )}
      <div className="grid grid-cols-4 gap-2.5 mb-5">
        <Stat label="Submitted" value={`${subs.length}/${rows.length}`} />
        <Stat label="To mark" value={toMark.length} />
        <Stat label="Returned" value={returned.length} />
        <Stat label="Average" value={returned.length ? `${Math.round(returned.reduce((x, r) => x + Number(r.mark), 0) / returned.length * 10) / 10}` : "—"} hint={`out of ${Number(a.max_mark)}`} />
      </div>

      <Section title="Mark & return" action={
        <div className="flex gap-2">
          <a href={`/api/export?type=task&id=${a.id}`} className="btn-ghost h-7 px-2 text-[12px]"><Download size={13} /> CSV</a>
        </div>}>
        <AiMarkButton aid={a.id} state={aiState} pending={aiPending} />
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <ReopenPanel aid={a.id} students={inClass.map((r) => ({ id: r.id, name: r.nickname, cls: r.class_code,
            state: r.file_url ? "Submitted" : r.sub_pk ? "Marked on paper" : "Missing", own: r.own_due ? fmtDate(r.own_due, true) : null }))} />
        </div>
        {taskClasses.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500 w-12">Class</span>
            <div className="inline-flex flex-wrap rounded-lg border border-slate-300 bg-white p-0.5">
              {[["", "All classes"], ...taskClasses.map((c: string) => [c, c])].map(([c, l]) => (
                <Link key={c || "all"} href={qs({ class: c })} className={`px-3 h-7 rounded-md text-[12px] inline-flex items-center whitespace-nowrap ${cf === c ? "bg-slate-800 text-white font-medium" : "text-slate-600 hover:bg-slate-100"}`}>
                  {l}<span className={`ml-1.5 tabular-nums ${cf === c ? "text-white/70" : "text-slate-400"}`}>{c ? rows.filter((r) => r.class_code === c).length : rows.length}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          {taskClasses.length > 1 && <span className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500 w-12 mr-0.5">Show</span>}
          {FILTERS.map(([k, l, t]) => {
            const n = inClass.filter(t).length;
            if ((k === "review" || k === "own") && !n && f !== k) return null;
            return <Link key={k} href={qs({ f: k })} className={chip(f === k)}>{l}<span className={`ml-1.5 tabular-nums ${f === k ? "text-white/80" : "text-slate-400"}`}>{n}</span></Link>;
          })}
        </div>
        <ReturnProvider aid={a.id} items={filtered.map((r) => retItem(r, !!a.scheme_url))}>
          {Object.keys(byClass).length ? Object.entries(byClass).map(([cls, list]) => (
            <div key={cls} className="mb-4">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-brand-200 bg-brand-100 px-2 py-0.5 text-[11.5px] font-semibold text-brand-800 mb-1.5">{cls} <span className="text-brand-700/70 font-normal">· {(list as any[]).length} students</span></div>
              <div className="card overflow-hidden">
                <ReturnHead ids={(list as any[]).map((st) => st.id)} />
                <div className="divide-y divide-slate-200">
                  {(list as any[]).map((st) => <MarkRow key={st.id} aid={a.id} max={Number(a.max_mark)} st={st} due={st.own_due ?? a.due_at} />)}
                </div>
              </div>
            </div>
          )) : <div className="card py-8 text-center text-[13px] text-slate-400">No students in this filter.</div>}
        </ReturnProvider>
        <p className="text-[11.5px] text-slate-400">Tip: you can enter marks for paper submissions too. Students see nothing until you tick it and press Return. A green tick means it has been returned; turn on Update returned to send a changed mark or annotated copy again.</p>
      </Section>
    </>
  );
}

function BackTo({ cat }: { cat?: string }) {
  const asm = cat === "assessment";
  return <Link href={asm ? "/admin/assessments" : "/admin/assignments"} className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 mb-3"><ArrowLeft size={14} /> {asm ? "Assessments" : "Tasks"}</Link>;
}
