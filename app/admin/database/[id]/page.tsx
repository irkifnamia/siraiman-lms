import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Eye, Pencil } from "lucide-react";
import { REACH_SQL } from "@/lib/target";
import { db } from "@/lib/db";
import { fmtDate, pct, titleCase } from "@/lib/format";
import { Badge, Card, PageHeader, Section, Stat, gradeTone, statusOf } from "@/components/ui";
import { markedRows } from "@/lib/analysis";
import { cpBoard } from "@/lib/cp";
import { NOTE_STATUS, dayRange, notesForStudent } from "@/lib/absenceNotes";
import { FLAG_RULES, classMeans, studentRecords } from "@/lib/studentDb";
import { fmtPoints, gradeOf } from "@/lib/stats";
import { NotesForm } from "@/components/NotesForm";
import { TagSelect } from "@/components/TagSelect";
import { TAGS, TAG_FIELDS } from "@/lib/tags";
import { startPreview } from "@/app/actions/admin";
import { BRAND } from "@/lib/brand";
import { semLabels } from "@/lib/semLabels";

const f2 = (v: number | null | undefined) => (v === null || v === undefined ? "—" : Number(v).toFixed(2));

export default async function StudentRecord({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const r = (await studentRecords({ withInactive: true })).find((x) => x.id === id);
  if (!r) notFound();

  const [all, keyin, asmRows, taskRows, board, notes] = await Promise.all([
    db()`SELECT a.id, a.title, a.kind, a.due_at, a.max_mark, a.category, sb.status, sb.mark, sb.submitted_at
         FROM assignments a JOIN students st ON st.id = ${id} LEFT JOIN submissions sb ON sb.assignment_id=a.id AND sb.student_id=${id}
         WHERE a.published AND (${db().unsafe(REACH_SQL("a", "st"))} OR sb.id IS NOT NULL) ORDER BY a.due_at NULLS LAST, a.id`,
    db()`SELECT a.id, a.title, a.kind, a.held_on, a.max_mark, a.scale, m.mark, m.label FROM assessments a
         LEFT JOIN assessment_marks m ON m.assessment_id = a.id AND m.student_id = ${id}
         WHERE a.class_code IS NULL OR a.class_code = ${r.class_code} ORDER BY a.held_on NULLS LAST, a.id`,
    markedRows(false, "assessment"),
    markedRows(false, "task"),
    cpBoard(r.class_code ?? ""),
    notesForStudent(id),
  ]);
  const mean = classMeans([...asmRows, ...taskRows]);
  const cp = (board as any[]).find((x) => x.id === id);

  const tasks = all.filter((t) => t.category !== "assessment");
  const assess: any[] = [
    ...all.filter((t) => t.category === "assessment").map((t) => ({ ...t, item: `t${t.id}`, on: t.due_at, mode: "In app", scale: "mark" })),
    ...keyin.map((a) => ({ ...a, item: `a${a.id}`, on: a.held_on, mode: "Marks only" })),
  ];
  const hasTrial = r.sems.some((s) => s.trial_mark != null || s.trial_grade), hasPspm = r.sems.some((s) => s.pspm_grade || s.pspm_ng != null);
  const hasCourse = r.sems.some((s) => s.course);
  const L = semLabels(r.last?.sem, r.last?.course);

  return (
    <>
      <Link href={`/admin/database?class=${r.class_code ?? ""}`} className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 mb-3"><ArrowLeft size={14} /> Student database</Link>
      <PageHeader title={titleCase(r.full_name)}
        sub={<>{r.nickname} · {r.matric} · {r.class_code} · {r.system} {!r.active && <Badge tone="rose">inactive</Badge>}</>}
        action={<div className="flex gap-2">
          <Link href={`/admin/students/${id}`} className="btn-outline px-2.5" title="Edit profile"><Pencil size={15} /></Link>
          <form action={startPreview}><input type="hidden" name="id" value={id} /><button className="btn-outline px-2.5" title="Student view"><Eye size={15} /></button></form>
        </div>} />

      {r.flags.length > 0 && (
        <div className="card border-rose-200 bg-rose-50/60 p-3.5 mb-4">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-rose-700 mb-1.5"><AlertTriangle size={15} /> {r.flags.length} flag{r.flags.length === 1 ? "" : "s"}</div>
          <ul className="text-[12.5px] text-rose-800 space-y-0.5 list-disc pl-5">
            {r.flags.map((f) => <li key={f}>{FLAG_RULES[f].label}</li>)}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        <Stat label="Assessment avg" value={r.asmAvg === null ? "—" : `${Math.round(r.asmAvg)}%`} hint={`${r.asmN} marked`} />
        <Stat label="Task avg" value={r.taskAvg === null ? "—" : `${Math.round(r.taskAvg)}%`} hint={`${r.taskN} marked`} />
        <Stat label="Tasks submitted" value={r.due ? `${r.done}/${r.due}` : "—"} hint={r.missing ? `${r.missing} missing · ${r.late} late` : r.late ? `${r.late} late` : "past deadline"} />
        <Stat label="Class points" value={r.cp} hint={r.cpRank ? `#${r.cpRank} of ${r.cpOf} in ${r.class_code}` : undefined} />
      </div>

      <div className="grid md:grid-cols-2 gap-x-5">
        <div className="md:col-span-2">
          <Section title="Intervention">
            <Card className="p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TAG_FIELDS.map((f) => (
                <label key={f} className="block"><span className="label">{TAGS[f].label}</span><TagSelect sid={id} field={f} value={r[f]} /></label>
              ))}
            </Card>
          </Section>
        </div>

        <Section title="Academic background">
          <Card className="p-4">
            <div className="grid grid-cols-4 gap-2 text-center">
              {([["SPM Add Math", r.spm_addmath], ["SPM Math", r.spm_math], [BRAND.semGrades[0], r.dm015], [BRAND.semGrades[1], r.dm025]] as [string, string | null][]).map(([k, g]) => (
                <div key={k}><div className="text-[10.5px] text-slate-500 leading-tight min-h-7">{k}</div><div className="mt-1"><Badge tone={gradeTone(g)}>{g || "—"}</Badge></div></div>
              ))}
            </div>
            <div className="text-[12px] text-slate-500 mt-3">System: <b className="text-ink">{r.system === "SDS" ? "SDS (1-year programme)" : r.system === "SES" ? "SES (2-year programme)" : r.system || "—"}</b></div>
          </Card>
        </Section>

        <Section title="Past semester results" action={<Link href={`/admin/students/${id}`} className="text-[12px] text-brand-700 font-medium">Edit</Link>}>
          {r.sems.length ? (
            <div className="card overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead className="text-[11px] text-slate-500 text-left border-b border-slate-100">
                  <tr>
                    <th className="pl-3.5 pr-2 py-2 font-medium">Sem</th>
                    {hasCourse && <th className="px-2 py-2 font-medium">Course</th>}
                    {hasTrial && <th className="px-2 py-2 font-medium">{L.trial}</th>}
                    {hasPspm && <th className="px-2 py-2 font-medium">{L.pspm}</th>}
                    <th className="px-2 py-2 font-medium">{L.gred}</th>
                    <th className="pl-2 pr-3.5 py-2 font-medium text-right">{L.pngs}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {r.sems.map((s, i) => (
                    <tr key={`${s.sem}-${s.course ?? ""}-${i}`}>
                      <td className="pl-3.5 pr-2 py-2 font-semibold text-brand-700 whitespace-nowrap">{s.sem}</td>
                      {hasCourse && <td className="px-2 py-2">{s.course || "—"}</td>}
                      {hasTrial && <td className="px-2 py-2 num whitespace-nowrap">{s.trial_mark != null ? Number(s.trial_mark) : "—"} {s.trial_grade && <Badge tone={gradeTone(s.trial_grade)}>{s.trial_grade}</Badge>}</td>}
                      {hasPspm && <td className="px-2 py-2 num whitespace-nowrap">{s.pspm_grade && <Badge tone={gradeTone(s.pspm_grade)}>{s.pspm_grade}</Badge>} {s.pspm_ng != null ? f2(s.pspm_ng) : ""}</td>}
                      <td className="px-2 py-2">{s.gabungan || "—"}</td>
                      <td className="pl-2 pr-3.5 py-2 text-right font-bold num">{f2(s.pngs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-[12.5px] text-slate-500">No past semester results yet. Add them on the student's page.</p>}
        </Section>

        <Section title={`Assessments · ${BRAND.course}`}>
          <div className="card divide-y divide-slate-100">
            {assess.length ? assess.map((t) => {
              const points = t.scale === "points";
              const p = t.mark !== null && !points ? pct(t.mark, t.max_mark) : null;
              const m = mean.get(`${t.item}|${r.class_code}`);
              const st = t.mode === "In app" ? statusOf(t.status ? t : null, t.due_at) : { tone: "slate", label: "Not marked" };
              return (
                <Link key={t.item} href={t.mode === "In app" ? `/admin/assignments/${t.id}` : `/admin/assessments/${t.id}`} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium truncate">{t.title}</div>
                    <div className="text-[11px] text-slate-400">{t.mode} · {t.kind}{t.on && ` · ${fmtDate(t.on)}`}{m != null && !points && ` · class avg ${Math.round(m)}%`}</div>
                  </div>
                  {t.mark === null ? <Badge tone={st.tone}>{st.label}</Badge>
                    : points ? <span className="text-[13px] font-semibold text-brand-700 num">{fmtPoints(t.mark, t.label)}</span>
                    : <div className="text-right"><div className="text-[13px] font-semibold text-brand-700 num">{Number(t.mark)}/{Number(t.max_mark)}</div><div className="text-[11px] text-slate-500 num">{Math.round(p!)}% · {gradeOf(p!)}</div></div>}
                </Link>
              );
            }) : <div className="px-3.5 py-6 text-center text-[12.5px] text-slate-400">No assessments yet</div>}
          </div>
        </Section>

        <Section title="Tasks">
          <div className="card divide-y divide-slate-100">
            {tasks.length ? tasks.map((t) => {
              const st = statusOf(t.status ? t : null, t.due_at);
              const late = t.submitted_at && t.due_at && new Date(t.submitted_at) > new Date(t.due_at);
              const m = mean.get(`t${t.id}|${r.class_code}`);
              const p = t.mark !== null ? pct(t.mark, t.max_mark) : null;
              return (
                <Link key={t.id} href={`/admin/assignments/${t.id}`} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium truncate">{t.title}</div>
                    <div className="text-[11px] text-slate-400">{t.submitted_at ? `Sent ${fmtDate(t.submitted_at, true)}` : t.due_at ? `Due ${fmtDate(t.due_at, true)}` : t.kind}{late && <span className="text-amber-600"> · late</span>}{m != null && ` · class avg ${Math.round(m)}%`}</div>
                  </div>
                  {p !== null ? <div className="text-right"><div className="text-[13px] font-semibold text-brand-700 num">{Number(t.mark)}/{Number(t.max_mark)}</div><div className="text-[11px] text-slate-500 num">{Math.round(p)}%</div></div> : <Badge tone={st.tone}>{st.label}</Badge>}
                </Link>
              );
            }) : <div className="px-3.5 py-6 text-center text-[12.5px] text-slate-400">No tasks yet</div>}
          </div>
        </Section>

        <Section title={`Class points · ${r.cp}`} action={<Link href={`/admin/students/${id}`} className="text-[12px] text-brand-700 font-medium">All lines</Link>}>
          <Card className="divide-y divide-slate-100">
            {([["Tasks", cp?.auto_task], ["Assessments", cp?.auto_assess], ["Class involvement", cp?.involve], ["Added by you", cp?.manual]] as [string, any][]).map(([k, v]) => (
              <div key={k} className="flex items-center px-3.5 py-2 text-[13px]"><span className="flex-1 text-slate-600">{k}</span><span className={`num font-semibold ${Number(v ?? 0) < 0 ? "text-rose-600" : ""}`}>{Number(v ?? 0)}</span></div>
            ))}
          </Card>
        </Section>

        <Section title="Absence reports">
          {notes.length ? (
            <div className="card divide-y divide-slate-100">
              {notes.map((n: any) => (
                <div key={n.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1"><div className="text-[13px] font-medium">{dayRange(n.start_date, n.end_date)}</div><div className="text-[11px] text-slate-400">{n.reason}</div></div>
                  <Badge tone={(NOTE_STATUS[n.status] ?? NOTE_STATUS.pending)[1]}>{(NOTE_STATUS[n.status] ?? NOTE_STATUS.pending)[0]}</Badge>
                </div>
              ))}
            </div>
          ) : <p className="text-[12.5px] text-slate-500">No absence reports.</p>}
        </Section>

        <div className="md:col-span-2">
          <Section title="Intervention notes">
            <NotesForm sid={id} notes={r.notes} />
          </Section>
        </div>
      </div>
    </>
  );
}
