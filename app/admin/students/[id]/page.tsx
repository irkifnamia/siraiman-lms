import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Database, Eye, KeyRound, Power, Trash2 } from "lucide-react";
import { REACH_SQL } from "@/lib/target";
import { db, getClasses } from "@/lib/db";
import { fmtDate, pct, titleCase } from "@/lib/format";
import { Badge, Card, PageHeader, Section, Stat, statusOf } from "@/components/ui";
import { ConfirmButton } from "@/components/Confirm";
import { StudentForm } from "@/components/StudentForm";
import { cpHistory } from "@/lib/cp";
import { CpLineEdit } from "@/components/CpLineEdit";
import { NOTE_STATUS, dayRange, notesForStudent } from "@/lib/absenceNotes";
import { deleteStudent, resetPin, startPreview, toggleActive } from "@/app/actions/admin";
import { fmtPoints } from "@/lib/stats";
import { SemResults } from "@/components/SemResults";

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const classes = await getClasses();
  if (id === "new") {
    return (
      <>
        <Link href="/admin/students" className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 mb-3"><ArrowLeft size={14} /> Students</Link>
        <PageHeader title="Add student" />
        <Card className="p-4"><StudentForm classes={classes} /></Card>
      </>
    );
  }
  const s = (await db()`SELECT * FROM students WHERE id = ${Number(id)}`)[0];
  if (!s) notFound();
  const [all, keyin, results] = await Promise.all([
    db()`SELECT a.id, a.title, a.kind, a.due_at, a.max_mark, a.category, sb.status, sb.mark, sb.submitted_at
         FROM assignments a JOIN students st ON st.id = ${s.id} LEFT JOIN submissions sb ON sb.assignment_id=a.id AND sb.student_id=${s.id}
         WHERE a.published AND (${db().unsafe(REACH_SQL("a", "st"))} OR sb.id IS NOT NULL) ORDER BY a.due_at NULLS LAST`,
    db()`SELECT a.id, a.title, a.kind, a.held_on, a.max_mark, a.scale, m.mark, m.label FROM assessments a
         LEFT JOIN assessment_marks m ON m.assessment_id = a.id AND m.student_id = ${s.id}
         WHERE a.class_code IS NULL OR a.class_code = ${s.class_code} ORDER BY a.held_on NULLS LAST, a.id`,
    db()`SELECT sem, course, trial_mark::float AS trial_mark, trial_grade, pspm_grade, pspm_ng::float AS pspm_ng, gabungan, pngs::float AS pngs
         FROM student_results WHERE student_id = ${s.id} ORDER BY sem`,
  ]);
  const tasks = all.filter((t) => t.category !== "assessment");
  const assess: any[] = [
    ...all.filter((t) => t.category === "assessment").map((t) => ({ ...t, href: `/admin/assignments/${t.id}`, on: t.due_at, mode: "In app" })),
    ...keyin.map((a) => ({ ...a, status: a.mark !== null ? "returned" : null, href: `/admin/assessments/${a.id}`, on: a.held_on, mode: "Marks only" })),
  ];
  const aMarked = assess.filter((t) => t.mark !== null && t.scale !== "points");
  const aAvg = aMarked.length ? Math.round(aMarked.reduce((a, t) => a + pct(t.mark, t.max_mark)!, 0) / aMarked.length) : null;
  const [notes, cph] = await Promise.all([notesForStudent(s.id), cpHistory(s.id)]);
  const cpLines = cph.filter((h: any) => h.status !== "pending");
  const cpTotal = cpLines.filter((h: any) => h.status !== "rejected").reduce((a: number, h: any) => a + Number(h.points), 0);
  const marked = tasks.filter((t) => t.mark !== null);
  const avg = marked.length ? Math.round(marked.reduce((a, t) => a + pct(t.mark, t.max_mark)!, 0) / marked.length) : null;

  return (
    <>
      <Link href={`/admin/students?class=${s.class_code}`} className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 mb-3"><ArrowLeft size={14} /> {s.class_code}</Link>
      <PageHeader title={titleCase(s.full_name)} sub={<>{s.nickname} · {s.matric} · {s.class_code} · {s.system} {!s.active && <Badge tone="rose">inactive</Badge>}</>}
        action={<div className="flex gap-2">
          <Link href={`/admin/database/${s.id}`} className="btn-outline px-2.5" title="Academic record (Student database)"><Database size={15} /></Link>
          <form action={startPreview}><input type="hidden" name="id" value={s.id} /><button className="btn-outline"><Eye size={15} /> Student view</button></form>
        </div>} />

      <div className="grid grid-cols-3 gap-2.5 mb-5">
        <Stat label="Assessment avg" value={aAvg === null ? "—" : `${aAvg}%`} hint={`${aMarked.length} marked`} />
        <Stat label="Task avg" value={avg === null ? "—" : `${avg}%`} hint={`${marked.length} marked · ${tasks.filter((t) => t.status).length}/${tasks.length} submitted`} />
        <Stat label="Class points" value={cpTotal} />
      </div>

      <div className="grid md:grid-cols-[1fr_1fr] gap-x-5">
        <Section title={`Class points · ${cpTotal}`} action={<Link href="/admin/cp?tab=keyin" className="text-[12px] text-brand-700 font-medium">Key in</Link>}>
          {cpLines.length ? (
            <div className="card divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {cpLines.map((h: any, i: number) => <CpLineEdit key={`${h.src}-${h.id ?? h.item_id}-${h.points}-${i}`} h={h} sid={s.id} />)}
            </div>
          ) : <p className="text-[12.5px] text-slate-500">No class points yet.</p>}
        </Section>
        {notes.length > 0 && (
          <Section title="Absence reports" action={<Link href="/admin/student-absences?status=all" className="text-[12px] text-brand-700 font-medium">Review</Link>}>
            <div className="card divide-y divide-slate-100">
              {notes.map((n: any) => (
                <div key={n.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1"><div className="text-[13px] font-medium">{dayRange(n.start_date, n.end_date)}</div><div className="text-[11px] text-slate-400">{n.reason}</div></div>
                  <Badge tone={(NOTE_STATUS[n.status] ?? NOTE_STATUS.pending)[1]}>{(NOTE_STATUS[n.status] ?? NOTE_STATUS.pending)[0]}</Badge>
                </div>
              ))}
            </div>
          </Section>
        )}
        <Section title="Assessments">
          <div className="card divide-y divide-slate-100">
            {assess.length ? assess.map((t) => {
              const st = t.mode === "In app" ? statusOf(t.status ? t : null, t.due_at) : { tone: "slate", label: "Not marked" };
              return (
                <Link key={t.href} href={t.href} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1"><div className="text-[13px] font-medium truncate">{t.title}</div><div className="text-[11px] text-slate-400">{t.mode} · {t.kind}{t.on && ` · ${fmtDate(t.on)}`}</div></div>
                  {t.mark !== null ? <span className="text-[13px] font-semibold text-brand-700 tabular-nums">{t.scale === "points" ? fmtPoints(t.mark, t.label) : `${Number(t.mark)}/${Number(t.max_mark)}`}</span> : <Badge tone={st.tone}>{st.label}</Badge>}
                </Link>
              );
            }) : <div className="px-3.5 py-6 text-center text-[12.5px] text-slate-400">No assessments yet</div>}
          </div>
        </Section>

        <Section title="Semester results">
          <SemResults sid={s.id} rows={results as any} />
          <p className="text-[11.5px] text-slate-500 mt-2">Past semesters' official results, named after the course: e.g. SM015 TRIAL, SM015 (grade and NG), GRED ALL SEM 1 and PNGS 1. The student sees them on My info. Assessments and leaderboards are only for the current semester.</p>
        </Section>

        <Section title="Tasks">
          <div className="card divide-y divide-slate-100">
            {tasks.length ? tasks.map((t) => {
              const st = statusOf(t.status ? t : null, t.due_at);
              return (
                <Link key={t.id} href={`/admin/assignments/${t.id}`} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1"><div className="text-[13px] font-medium truncate">{t.title}</div><div className="text-[11px] text-slate-400">{t.submitted_at ? fmtDate(t.submitted_at, true) : t.kind}</div></div>
                  {t.mark !== null ? <span className="text-[13px] font-semibold text-brand-700 tabular-nums">{Number(t.mark)}/{Number(t.max_mark)}</span> : <Badge tone={st.tone}>{st.label}</Badge>}
                </Link>
              );
            }) : <div className="px-3.5 py-6 text-center text-[12.5px] text-slate-400">No tasks yet</div>}
          </div>
        </Section>

        <Section title="Profile">
          <Card className="p-4"><StudentForm s={s} classes={classes} /></Card>
          <div className="flex flex-wrap gap-2 mt-3">
            <form action={resetPin}><input type="hidden" name="id" value={s.id} /><button className="btn-outline"><KeyRound size={14} /> Reset PIN</button></form>
            <form action={toggleActive}><input type="hidden" name="id" value={s.id} /><button className="btn-outline"><Power size={14} /> {s.active ? "Deactivate" : "Activate"}</button></form>
            <form action={deleteStudent}><input type="hidden" name="id" value={s.id} /><ConfirmButton message="Delete this student and all their submissions?"><Trash2 size={14} /> Delete</ConfirmButton></form>
          </div>
          <p className="text-[11.5px] text-slate-400 mt-2">
            PIN: {s.pin_hash ? "custom" : `default (${s.matric.slice(-4)})`} · Last login: {s.last_login ? fmtDate(s.last_login, true) : "never"}
          </p>
        </Section>
      </div>
    </>
  );
}
