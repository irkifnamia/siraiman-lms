import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, PencilLine, Smartphone, Trash2 } from "lucide-react";
import { db, getClasses } from "@/lib/db";
import { describe, isPoints, r1 } from "@/lib/stats";
import { fmtDate } from "@/lib/format";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { AssessmentForm } from "@/components/AssessmentForm";
import { MarkSheet } from "@/components/MarkSheet";
import { ConfirmButton } from "@/components/Confirm";
import { deleteAssessment, toggleAssessmentPublish } from "@/app/actions/admin";

export default async function Assessment({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; mode?: string }> }) {
  const { id } = await params;
  const { edit, mode } = await searchParams;
  const classes = await getClasses();
  const back = <Link href="/admin/assessments" className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 mb-3"><ArrowLeft size={14} /> Assessments</Link>;
  if (id === "new" && mode === "keyin") return (<>{back}<PageHeader title="New assessment · marks only" sub="It runs outside the app. You key in the marks here and they count on the leaderboard." /><Card className="p-4"><AssessmentForm classes={classes} /></Card></>);
  if (id === "new") return (
    <>
      {back}
      <PageHeader title="New assessment" sub="How will this assessment run?" />
      <div className="grid sm:grid-cols-2 gap-3">
        <Link href="/admin/assignments/new?cat=assessment" className="card p-4 hover:border-brand-300 block">
          <span className="grid place-items-center size-10 rounded-xl bg-brand-50 text-brand-700 mb-2"><Smartphone size={18} /></span>
          <div className="text-[14px] font-semibold text-ink">1. In the app</div>
          <p className="text-[12.5px] text-slate-500 mt-1">Same as a task: question paper, due date, students submit, you mark (marking scheme, Mark with Claude) and return.</p>
        </Link>
        <Link href="/admin/assessments/new?mode=keyin" className="card p-4 hover:border-brand-300 block">
          <span className="grid place-items-center size-10 rounded-xl bg-amber-50 text-amber-700 mb-2"><PencilLine size={18} /></span>
          <div className="text-[14px] font-semibold text-ink">2. Outside the app · marks only</div>
          <p className="text-[12.5px] text-slate-500 mt-1">The paper is done in class or in the hall (e.g. AMAT, UPS). You key in or paste the marks so they count on the leaderboard.</p>
        </Link>
      </div>
    </>
  );

  const a = (await db()`SELECT * FROM assessments WHERE id = ${Number(id)}`)[0];
  if (!a) notFound();
  const rows = await db()`
    SELECT s.id, s.nickname, s.matric, s.class_code, m.mark::float AS mark, m.grp, m.remark, m.sub_status, m.label
    FROM students s LEFT JOIN assessment_marks m ON m.student_id = s.id AND m.assessment_id = ${a.id}
    WHERE s.active AND (${a.class_code}::text IS NULL OR s.class_code = ${a.class_code})
    ORDER BY s.class_code, s.nickname`;
  const max = Number(a.max_mark);
  const points = isPoints(a);
  const st = describe(rows.filter((r) => r.mark != null).map((r) => (points ? r.mark : (r.mark / max) * 100)));
  const f = (x: number) => (points ? x.toFixed(2) : `${r1(x)}%`);

  return (
    <>
      {back}
      <PageHeader title={a.title}
        sub={<>{points ? "Points with a grade" : "Marks only"} · {a.kind} · {a.class_code || "All classes"} · {points ? "highest points" : "full mark"} {max}{a.weight != null && ` · weight ${Number(a.weight)}%`}{a.held_on && ` · ${fmtDate(a.held_on)}`}</>}
        action={<Link href={edit ? `/admin/assessments/${a.id}` : "?edit=1"} className="btn-outline">{edit ? "Close" : "Edit"}</Link>} />
      {edit && (
        <Card className="p-4 mb-5">
          <AssessmentForm a={a} classes={classes} />
          <form action={deleteAssessment} className="mt-4 pt-3 border-t border-slate-100"><input type="hidden" name="id" value={a.id} />
            <ConfirmButton message="Delete this assessment and all its marks?"><Trash2 size={14} /> Delete assessment</ConfirmButton></form>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-2.5 mb-4">
        <Stat label="Entered" value={`${st?.n ?? 0}/${rows.length}`} />
        <Stat label="Mean" value={st ? f(st.mean) : "—"} hint={st ? `High ${points ? st.max.toFixed(2) : r1(st.max)} · Low ${points ? st.min.toFixed(2) : r1(st.min)}` : undefined} />
        <div className="card p-3.5">
          <div className="text-[11.5px] text-slate-500">Students see marks</div>
          <div className="mt-1">{a.published ? <Badge tone="green">Visible</Badge> : <Badge>Hidden</Badge>}</div>
          <form action={toggleAssessmentPublish} className="mt-1.5"><input type="hidden" name="id" value={a.id} />
            <button className="text-[12px] text-brand-700 font-medium inline-flex items-center gap-1">{a.published ? <><EyeOff size={12} /> Hide</> : <><Eye size={12} /> Show to students</>}</button></form>
        </div>
      </div>

      {points && <p className="text-[12px] text-slate-500 mb-3">Points results show as grade and points, rank on their own when you pick this item in Analysis, and stay out of the overall average %.</p>}
      <MarkSheet aid={a.id} max={max} group={a.kind === "Group assignment"} rows={rows as any} points={points} />
    </>
  );
}
