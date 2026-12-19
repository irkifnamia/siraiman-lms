import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { studentById, tasksForStudent } from "@/lib/queries";
import { leaderboard, markedRows } from "@/lib/analysis";
import { cpBoard } from "@/lib/cp";
import { describe, fmtPoints, gradeOf, r1 } from "@/lib/stats";
import { fmtDate } from "@/lib/format";
import { CourseWeights } from "@/components/CourseStructure";
import { Badge, Card, Empty, PageHeader, Section, Stat, gradeTone } from "@/components/ui";
import { BRAND } from "@/lib/brand";

export default async function Performance() {
  const s = await requireStudent();
  const [tasks, me, rows, aRows, assess, cp] = await Promise.all([
    tasksForStudent(s.sid, s.cls!), studentById(s.sid), markedRows(true, "task"), markedRows(true, "assessment"),
    db()`SELECT a.id, a.title, a.kind, a.max_mark::float AS max, a.weight::float AS weight, a.held_on, a.scale,
           m.mark::float AS mark, m.grp, m.remark, m.label,
           (SELECT avg(100.0 * m2.mark / a.max_mark) FROM assessment_marks m2 JOIN students s2 ON s2.id = m2.student_id
             WHERE m2.assessment_id = a.id AND m2.mark IS NOT NULL AND s2.class_code = ${s.cls})::float AS class_avg
         FROM assessments a LEFT JOIN assessment_marks m ON m.assessment_id = a.id AND m.student_id = ${s.sid}
         WHERE a.published AND (a.class_code IS NULL OR a.class_code = ${s.cls})
         ORDER BY a.held_on NULLS LAST, a.id`,
    cpBoard(s.cls!),
  ]);
  const returned = tasks.filter((t) => t.sub_status === "returned" && t.category !== "assessment");
  const appAssess = tasks.filter((t) => t.category === "assessment");

  // Rankings use only marks students can see, within the student's own class, one leaderboard per category.
  const overall = leaderboard(rows, { cls: s.cls });
  const mine = overall.find((b) => b.student_id === s.sid);
  const aOverall = leaderboard(aRows, { cls: s.cls });
  const aMine = aOverall.find((b) => b.student_id === s.sid);
  const cpMe = (cp as any[]).find((r) => r.id === s.sid);
  const rankOf = (r: any[], item: string) => {
    const lb = leaderboard(r, { cls: s.cls, item });
    return { me: lb.find((b) => b.student_id === s.sid), of: lb.length, avg: describe(lb.map((b) => b.score))?.mean };
  };

  // One list for assessments: in the app (returned marks) and marks only (keyed in).
  const assessList = [
    ...appAssess.map((t) => ({ key: `t${t.id}`, href: `/tasks/${t.id}`, title: t.title, kind: t.kind, weight: t.weight != null ? Number(t.weight) : null,
      max: Number(t.max_mark), mark: t.sub_status === "returned" && t.mark != null ? Number(t.mark) : null, on: t.due_at, grp: null, remark: null, points: false, label: null,
      status: t.sub_status === "returned" ? null : t.sub_id ? "Submitted" : "Not submitted" })),
    ...assess.map((a) => ({ key: `a${a.id}`, href: null, title: a.title, kind: a.kind, weight: a.weight, max: a.max, mark: a.mark, on: a.held_on, grp: a.grp, remark: a.remark,
      points: a.scale === "points", label: a.label as string | null,
      status: a.mark == null ? "Not marked" : null })),
  ].sort((x, y) => (x.on ? +new Date(x.on) : Infinity) - (y.on ? +new Date(y.on) : Infinity));
  const weighted = assessList.filter((a) => a.weight != null && a.mark != null && !a.points);
  const wGot = weighted.reduce((x, a) => x + (a.mark! / a.max) * a.weight!, 0);
  const wMax = weighted.reduce((x, a) => x + a.weight!, 0);
  const sub = "text-[13px] text-slate-400 font-normal";
  const medal = (r?: number) => (r && r <= 3 ? ["🥇", "🥈", "🥉"][r - 1] + " " : "");

  return (
    <>
      <PageHeader title="My performance" sub={`Assessments, tasks and class points · rankings within ${s.cls}`} />
      <div className="grid grid-cols-3 gap-2.5 mb-5">
        <Stat label="Assessments" value={aMine ? <span>{medal(aMine.rank)}#{aMine.rank}<span className={sub}>/{aOverall.length}</span></span> : "—"}
          hint={aMine ? `avg ${r1(aMine.score)}%` : "no marks yet"} />
        <Stat label="Tasks" value={mine ? <span>{medal(mine.rank)}#{mine.rank}<span className={sub}>/{overall.length}</span></span> : "—"}
          hint={mine ? `avg ${r1(mine.score)}%` : "no marks yet"} />
        <Stat label="Class points" value={cpMe ? <span>{medal(cpMe.total > 0 ? Number(cpMe.rank) : 0)}#{cpMe.rank}<span className={sub}>/{cpMe.of}</span></span> : "—"}
          hint={cpMe ? `${cpMe.total} CP` : undefined} />
      </div>

      {[aMine, mine].some((m) => m && m.rank <= 3) && (
        <div className="card px-4 py-3 mb-5 flex items-center gap-3 border-marigold/50 bg-marigold/10">
          <Trophy size={20} className="text-amber-600" />
          <div className="text-[13px]"><b>Top 3 in class for {[aMine && aMine.rank <= 3 && "assessments", mine && mine.rank <= 3 && "tasks"].filter(Boolean).join(" and ")}</b> — keep it up!</div>
        </div>
      )}

      <Section title="Academic background">
        <Card className="p-3.5 grid grid-cols-4 gap-2 text-center">
          {[["SPM Add Math", me.spm_addmath], ["SPM Math", me.spm_math], [BRAND.semGrades[0], me.dm015], [BRAND.semGrades[1], me.dm025]].map(([l, g]) => (
            <div key={l}><div className="text-[10.5px] text-slate-500 leading-tight min-h-7">{l}</div><div className="mt-1"><Badge tone={gradeTone(g)}>{g || "—"}</Badge></div></div>
          ))}
        </Card>
      </Section>

      <Section title="1. Assessments" action={wMax ? <span className="text-[12px] text-slate-500"><b className="text-ink num">{r1(wGot)}</b>/{r1(wMax)}% of course so far</span> : undefined}>
        <div className="mb-3"><CourseWeights /></div>
        {assessList.length ? (
          <div className="card divide-y divide-slate-100">
            {assessList.map((a) => {
              const p = a.mark != null ? (a.mark / a.max) * 100 : null;
              const r = p != null ? rankOf(aRows, a.key) : null;
              const inner = (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-medium truncate">{a.title}</div>
                    <div className="text-[11.5px] text-slate-500">
                      {a.kind}{a.grp && ` · ${a.grp}`}{a.weight != null && ` · ${a.weight}% of course`}{r && <> · rank <b className="text-slate-700">{r.me?.rank ?? "—"}</b>/{r.of} · class avg {a.points ? (r.avg != null ? ((r.avg * a.max) / 100).toFixed(2) : "—") : `${r1(r.avg)}%`}</>}
                    </div>
                    {a.remark && <div className="text-[12px] text-slate-600 mt-0.5">“{a.remark}”</div>}
                  </div>
                  {p != null && a.points ? (
                    <div className="text-right">
                      <div className="text-[14px] font-bold text-ink num">{fmtPoints(a.mark)}<span className="text-slate-400 font-normal text-[12px]">/{a.max}</span></div>
                      {a.label && <Badge tone={gradeTone(a.label)}>{a.label}</Badge>}
                    </div>
                  ) : p != null ? (
                    <div className="text-right">
                      <div className="text-[14px] font-bold text-ink num">{a.mark}<span className="text-slate-400 font-normal text-[12px]">/{a.max}</span></div>
                      <Badge tone={gradeTone(gradeOf(p))}>{gradeOf(p)}</Badge>
                    </div>
                  ) : <Badge>{a.status}</Badge>}
                </>
              );
              return a.href
                ? <Link key={a.key} href={a.href} className="row flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">{inner}</Link>
                : <div key={a.key} className="flex items-center gap-3 px-3.5 py-3">{inner}</div>;
            })}
          </div>
        ) : <Empty text="No assessments yet." />}
      </Section>

      <Section title="2. Tasks">
        {returned.length ? (
          <div className="card divide-y divide-slate-100">
            {returned.map((t) => {
              const r = rankOf(rows, `t${t.id}`);
              const p = (Number(t.mark) / Number(t.max_mark)) * 100;
              return (
                <Link key={t.id} href={`/tasks/${t.id}`} className="row flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-medium truncate">{t.title}</div>
                    <div className="text-[11.5px] text-slate-500">Rank <b className="text-slate-700">{r.me?.rank ?? "—"}</b>/{r.of} · class avg {r1(r.avg)}%</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[14px] font-bold text-ink num">{Number(t.mark)}<span className="text-slate-400 font-normal text-[12px]">/{Number(t.max_mark)}</span></div>
                    <Badge tone={gradeTone(gradeOf(p))}>{gradeOf(p)}</Badge>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : <Empty text="No marked tasks yet." />}
      </Section>

      <Section title="3. Class points">
        <Link href="/cp" className="card flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
          <Trophy size={20} className="text-amber-600 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-medium"><b className="num">{cpMe?.total ?? 0}</b> CP · rank {cpMe?.rank ?? "—"}/{cpMe?.of ?? "—"} in {s.cls}</div>
            <div className="text-[11.5px] text-slate-500">Tasks {cpMe?.auto_task ?? 0} · Assessments {cpMe?.auto_assess ?? 0} · Class {cpMe?.involve ?? 0} · Added {cpMe?.manual ?? 0}</div>
          </div>
          <ChevronRight size={15} className="text-slate-300" />
        </Link>
      </Section>
    </>
  );
}
