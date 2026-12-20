import Link from "next/link";
import { Download } from "lucide-react";
import { db, getClasses } from "@/lib/db";
import { itemsOf } from "@/lib/analysis";
import { itemHref } from "@/lib/work";
import { pct } from "@/lib/format";
import { isPoints } from "@/lib/stats";
import { reaches, targetTags } from "@/lib/target";
import { Empty, PageHeader } from "@/components/ui";

/** Class × item matrix. Tasks, or assessments (in the app + marks only). Class points have their own leaderboard. */
export default async function Gradebook({ searchParams }: { searchParams: Promise<{ class?: string; cat?: string }> }) {
  const classes = await getClasses();
  const { class: cls = classes[0], cat: catQ } = await searchParams;
  const cat = catQ === "assessment" ? "assessment" : "task";
  const [all, students, subs, keyin] = await Promise.all([
    itemsOf(cat),
    db()`SELECT id, nickname, matric, class_code, pka, zone1, zone2, zone3 FROM students WHERE active AND class_code = ${cls} ORDER BY nickname`,
    db()`SELECT sb.student_id, 't' || sb.assignment_id AS item, sb.mark, sb.status, sb.file_url FROM submissions sb JOIN students s ON s.id = sb.student_id WHERE s.class_code = ${cls}`,
    cat === "assessment"
      ? db()`SELECT m.student_id, 'a' || m.assessment_id AS item, m.mark, m.label, CASE WHEN a.published THEN 'returned' END AS status, NULL AS file_url
          FROM assessment_marks m JOIN assessments a ON a.id = m.assessment_id JOIN students s ON s.id = m.student_id WHERE s.class_code = ${cls}`
      : Promise.resolve([] as any[]),
  ]);
  const tasks = all.filter((t) => !t.class_code || t.class_code === cls);
  const key = (s: number, a: string) => `${s}:${a}`;
  const map = new Map([...subs, ...keyin].map((x) => [key(x.student_id, x.item), x]));
  const colAvg = tasks.map((t) => {
    const ms = students.map((s) => map.get(key(s.id, t.item))?.mark).filter((m) => m !== null && m !== undefined).map(Number);
    if (!ms.length) return null;
    const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
    return isPoints(t) ? mean.toFixed(2) : pct(mean, t.max_mark);
  });
  const chip = (on: boolean) => `px-3 h-7 rounded-full text-[12px] border inline-flex items-center ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;

  return (
    <>
      <PageHeader title="Gradebook" sub={`${cat === "assessment" ? "Assessment" : "Task"} marks by class · grey = not yet returned or hidden`}
        action={<a href={`/api/export?type=gradebook&cat=${cat}&class=${cls}`} className="btn-outline"><Download size={15} /> CSV</a>} />
      <div className="grid grid-cols-2 gap-1 p-1 mb-3 rounded-xl bg-slate-100 max-w-xs">
        {[["assessment", "Assessments"], ["task", "Tasks"]].map(([k, l]) => (
          <Link key={k} href={`?cat=${k}&class=${cls}`} className={`h-8 rounded-lg grid place-items-center text-[12.5px] font-semibold ${cat === k ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{l}</Link>
        ))}
      </div>
      <div className="flex gap-1.5 mb-3">
        {classes.map((c) => <Link key={c} href={`?cat=${cat}&class=${c}`} className={chip(c === cls)}>{c}</Link>)}
      </div>
      {!tasks.length ? <Empty text={`No ${cat === "assessment" ? "assessments" : "tasks"} for this class yet.`} /> : (
        <div className="card overflow-auto max-h-[70dvh]">
          <table className="text-[12.5px] border-separate border-spacing-0 min-w-full">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50">
                <th className="th sticky left-0 bg-slate-50 z-10 min-w-36">Student</th>
                {tasks.map((t) => (
                  <th key={t.item} className="th text-center min-w-20 normal-case tracking-normal font-medium">
                    <Link href={itemHref(t.item)} className="hover:text-brand-700 line-clamp-2" title={t.title}>{t.title}</Link>
                    <div className="text-slate-400 font-normal">/{Number(t.max_mark)}{targetTags(t).map(([l, v]) => ` · ${l.replace(".0", "")} ${v}`).join("")}{cat === "assessment" && (t.mode === "app" ? " · app" : isPoints(t) ? " · points" : " · key-in")}</div>
                  </th>
                ))}
                <th className="th text-center">Avg %</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const ps = tasks.filter((t) => !isPoints(t)).map((t) => { const m = map.get(key(s.id, t.item)); return m?.mark != null ? pct(m.mark, t.max_mark) : null; }).filter((x) => x !== null) as number[];
                const avg = ps.length ? Math.round(ps.reduce((a, b) => a + b, 0) / ps.length) : null;
                return (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="td sticky left-0 bg-white font-medium"><Link href={`/admin/students/${s.id}`} className="hover:text-brand-700">{s.nickname}</Link></td>
                    {tasks.map((t) => {
                      const m = map.get(key(s.id, t.item));
                      return (
                        <td key={t.item} className="td text-center tabular-nums">
                          {m?.mark != null ? <span className={m.status === "returned" ? "text-slate-800" : "text-slate-400"} title={isPoints(t) ? `${m.label ?? ""} ${Number(m.mark).toFixed(2)}`.trim() : undefined}>{isPoints(t) ? (m.label || Number(m.mark).toFixed(2)) : Number(m.mark)}</span>
                            : m?.file_url ? <span className="text-amber-500" title="Submitted, not marked">●</span>
                            : t.mode === "app" && !reaches(t, s) ? <span className="text-slate-300 text-[11px]" title="Not for this student (zone/PKA filter)">n/a</span>
                            : <span className="text-slate-200">—</span>}
                        </td>
                      );
                    })}
                    <td className={`td text-center font-semibold tabular-nums ${avg === null ? "text-slate-300" : avg >= 80 ? "text-emerald-600" : avg >= 50 ? "text-brand-700" : "text-rose-600"}`}>{avg ?? "—"}</td>
                  </tr>
                );
              })}
              <tr className="bg-slate-50 font-medium">
                <td className="td sticky left-0 bg-slate-50 text-[11.5px] text-slate-500">Class avg % <span className="text-slate-400">(points: mean)</span></td>
                {colAvg.map((v, i) => <td key={i} className="td text-center tabular-nums text-slate-600">{v ?? "—"}</td>)}
                <td className="td" />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
