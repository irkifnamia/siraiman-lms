import Link from "next/link";
import { Suspense } from "react";
import { Download, Trophy, TriangleAlert } from "lucide-react";
import { db, getClasses } from "@/lib/db";
import { itemsOf, leaderboard, markedRows } from "@/lib/analysis";
import { CATEGORIES, asCategory, itemHref } from "@/lib/work";
import { cpBoard, sign } from "@/lib/cp";
import { BANDS, describe, gradeOf, isPoints, r1 } from "@/lib/stats";
import { titleCase } from "@/lib/format";
import { Badge, Card, Empty, PageHeader, Section, Stat, gradeTone } from "@/components/ui";
import { AutoSelect } from "@/components/AutoSelect";

const PASS = 50;

export default async function Analysis({ searchParams }: { searchParams: Promise<{ class?: string; item?: string; ret?: string; cat?: string }> }) {
  const { class: cls = "", item: itemQ = "", ret = "", cat: catQ } = await searchParams;
  const cat = asCategory(catQ);
  const classes = await getClasses();
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ cat, class: cls, item: itemQ, ret, ...o }).toString();
  const chip = (on: boolean) => `px-3 h-7 rounded-full text-[12px] border inline-flex items-center whitespace-nowrap ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;
  const catTabs = (
    <div className="grid grid-cols-3 gap-1 p-1 mb-3 rounded-xl bg-slate-100">
      {CATEGORIES.map((c) => (
        <Link key={c.key} href={`?${new URLSearchParams({ cat: c.key, class: cls })}`}
          className={`h-8 rounded-lg grid place-items-center text-[12.5px] font-semibold ${cat === c.key ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{c.label}</Link>
      ))}
    </div>
  );
  const classChips = (
    <div className="flex gap-1.5 overflow-x-auto pb-1 mb-2 -mx-1 px-1">
      <Link href={qs({ class: "" })} className={chip(!cls)}>All classes</Link>
      {classes.map((c) => <Link key={c} href={qs({ class: c })} className={chip(cls === c)}>{c}</Link>)}
    </div>
  );
  if (cat === "cp") return <CpAnalysis cls={cls} catTabs={catTabs} classChips={classChips} />;

  const returnedOnly = ret === "1";
  const noun = cat === "assessment" ? "assessment" : "task";
  const [tasks, rows] = await Promise.all([itemsOf(cat), markedRows(returnedOnly, cat)]);
  const visibleTasks = tasks.filter((t) => !cls || !t.class_code || t.class_code === cls);
  const task = itemQ ? tasks.find((t) => t.item === itemQ) : null;
  const taskId = task ? task.item : null;
  const board = leaderboard(rows, { cls, item: taskId });
  const itemSelect = (
    <div className="flex gap-2 mb-5">
      <Suspense>
        <AutoSelect name="item" value={taskId ?? ""} className="input flex-1 min-w-0"
          options={[["", `All ${noun}s · overall average`], ...visibleTasks.map((t) => [t.item, `${t.title} (${cat === "assessment" ? (t.mode === "app" ? "in app · " : isPoints(t) ? "points · " : "marks only · ") : ""}${t.kind}${t.class_code ? " · " + t.class_code : ""})`] as [string, string])]} />
      </Suspense>
      <Link href={qs({ ret: returnedOnly ? "" : "1" })} className={`btn-outline shrink-0 ${returnedOnly ? "!border-brand-400 !text-brand-700" : ""}`} title="Only count marks students can already see (returned, or shown to students)">
        {returnedOnly ? "Visible only" : "All marks"}
      </Link>
    </div>
  );
  if (task && isPoints(task)) return <PointsAnalysis task={task} board={board} cls={cls} classes={classes} qs={qs} cat={cat} header={<>{catTabs}{classChips}{itemSelect}</>} />;
  const st = describe(board.map((b) => b.score));
  const passRate = board.length ? Math.round((board.filter((b) => b.score >= PASS).length / board.length) * 100) : null;
  const dist = BANDS.map((b) => ({ ...b, n: board.filter((x) => gradeOf(x.score) === b.g).length }));
  const maxBin = Math.max(1, ...dist.map((d) => d.n));

  const classCmp = !cls ? classes.map((c) => {
    const lb = leaderboard(rows, { cls: c, item: taskId });
    const d = describe(lb.map((x) => x.score));
    return { c, d, top: lb[0], pass: lb.length ? Math.round((lb.filter((x) => x.score >= PASS).length / lb.length) * 100) : null };
  }) : [];

  const taskCmp = !taskId ? visibleTasks.filter((t) => !isPoints(t)).map((t) => {
    const pcts = rows.filter((x) => x.item === t.item && (!cls || x.class_code === cls)).map((x) => Number(x.pct));
    const d = describe(pcts);
    return { t, d, pass: pcts.length ? Math.round((pcts.filter((p) => p >= PASS).length / pcts.length) * 100) : null };
  }).filter((x) => x.d) : [];

  const medal = ["🥇", "🥈", "🥉"];
  const scopeLabel = `${task ? task.title : `All ${noun}s (average %)`} · ${cls || "All classes"}`;

  return (
    <>
      <PageHeader title="Analysis" sub={scopeLabel}
        action={<a href={`/api/export?type=leaderboard&cat=${cat}&class=${cls}&item=${taskId ?? ""}&ret=${ret}`} className="btn-outline px-2.5" title="Export leaderboard CSV"><Download size={15} /></a>} />

      {catTabs}
      {classChips}
      {itemSelect}

      {!st ? <Empty text={cat === "assessment" ? "No assessment marks yet for this selection. Mark in-app assessments under Mark & return, or key in marks on a marks-only assessment." : "No marks yet for this selection. Enter marks under Tasks → Mark & return."} /> : (
        <>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2.5 mb-6">
            <Stat label="Students" value={st.n} />
            <Stat label="Mean" value={`${r1(st.mean)}%`} hint={`SD ${r1(st.sd)}`} />
            <Stat label="Median" value={`${r1(st.median)}%`} hint={`IQR ${r1(st.q1)}–${r1(st.q3)}`} />
            <Stat label="Highest" value={`${r1(st.max)}%`} />
            <Stat label="Lowest" value={`${r1(st.min)}%`} />
            <Stat label={`Pass (≥${PASS}%)`} value={`${passRate}%`} />
          </div>

          <div className="grid md:grid-cols-2 gap-x-5">
            <Section title="Grade distribution">
              <Card className="p-4 space-y-1.5">
                {dist.map((d) => (
                  <div key={d.g} className="flex items-center gap-2 text-[12px]">
                    <span className="w-7 font-semibold text-slate-600">{d.g}</span>
                    <div className="flex-1 h-4 bg-slate-100 rounded">
                      <div className={`h-full rounded ${d.min >= 65 ? "bg-brand-500" : d.min >= PASS ? "bg-brand-300" : d.min >= 40 ? "bg-amber-400" : "bg-rose-400"}`}
                        style={{ width: `${(d.n / maxBin) * 100}%` }} />
                    </div>
                    <span className="w-14 text-right tabular-nums text-slate-500">{d.n} <span className="text-slate-300">· {Math.round((d.n / st.n) * 100)}%</span></span>
                  </div>
                ))}
                <p className="text-[10.5px] text-slate-400 pt-1">Bands: A ≥80 · A- 75 · B+ 70 · B 65 · B- 60 · C+ 55 · C 50 · C- 45 · D+ 40 · D 35 · F &lt;35</p>
              </Card>
            </Section>

            {!cls ? (
              <Section title="Class comparison">
                <Card className="overflow-hidden">
                  <table className="w-full text-[12.5px]">
                    <thead className="bg-slate-50"><tr><th className="th">Class</th><th className="th text-right">n</th><th className="th text-right">Mean</th><th className="th text-right">Median</th><th className="th text-right">Pass</th><th className="th">Top</th></tr></thead>
                    <tbody>
                      {classCmp.map(({ c, d, top, pass }) => (
                        <tr key={c}>
                          <td className="td font-semibold text-brand-700"><Link href={qs({ class: c })}>{c}</Link></td>
                          <td className="td text-right tabular-nums">{d?.n ?? 0}</td>
                          <td className="td text-right tabular-nums font-medium">{d ? r1(d.mean) : "—"}</td>
                          <td className="td text-right tabular-nums">{d ? r1(d.median) : "—"}</td>
                          <td className="td text-right tabular-nums">{pass ?? "—"}{pass != null && "%"}</td>
                          <td className="td truncate max-w-24">{top ? titleCase(top.nickname) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </Section>
            ) : (
              <Section title="Top 3">
                <div className="grid grid-cols-3 gap-2.5">
                  {board.slice(0, 3).map((b, i) => (
                    <Link key={b.student_id} href={`/admin/students/${b.student_id}`} className="card p-3 text-center hover:border-brand-300">
                      <div className="text-[22px]">{medal[b.rank - 1] || "🏅"}</div>
                      <div className="text-[13px] font-semibold truncate mt-1">{titleCase(b.nickname)}</div>
                      <div className="text-[15px] font-semibold text-brand-700 tabular-nums">{r1(b.score)}%</div>
                    </Link>
                  ))}
                </div>
              </Section>
            )}
          </div>

          {taskCmp.length > 0 && (
            <Section title={`${cat === "assessment" ? "Assessment" : "Task"} performance · hardest first`}>
              <Card className="overflow-x-auto">
                <table className="w-full text-[12.5px]">
                  <thead className="bg-slate-50"><tr><th className="th">{cat === "assessment" ? "Assessment" : "Task"}</th><th className="th text-right">n</th><th className="th text-right">Mean %</th><th className="th text-right">High</th><th className="th text-right">Low</th><th className="th text-right">Pass</th></tr></thead>
                  <tbody>
                    {[...taskCmp].sort((a, b) => a.d!.mean - b.d!.mean).map(({ t, d, pass }) => (
                      <tr key={t.item} className="hover:bg-slate-50/60">
                        <td className="td"><Link href={qs({ item: t.item })} className="font-medium hover:text-brand-700">{t.title}</Link><div className="text-[11px] text-slate-400">{cat === "assessment" && (t.mode === "app" ? "In app · " : "Marks only · ")}{t.kind} · {t.class_code || "All classes"} · <Link href={itemHref(t.item)} className="hover:text-brand-700">open</Link></div></td>
                        <td className="td text-right tabular-nums">{d!.n}</td>
                        <td className={`td text-right tabular-nums font-semibold ${d!.mean < PASS ? "text-rose-600" : "text-brand-700"}`}>{r1(d!.mean)}</td>
                        <td className="td text-right tabular-nums">{r1(d!.max)}</td>
                        <td className="td text-right tabular-nums">{r1(d!.min)}</td>
                        <td className="td text-right tabular-nums">{pass}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </Section>
          )}

          <Section title={`Leaderboard · ${board.length}`} action={<span className="text-[11px] text-slate-400 flex items-center gap-1"><Trophy size={12} /> ties share a rank</span>}>
            <Card className="overflow-hidden">
              <table className="w-full text-[13px]">
                <thead className="bg-slate-50"><tr>
                  <th className="th w-12">Rank</th><th className="th">Student</th>
                  {task ? <th className="th text-right">Mark</th> : <th className="th text-right">{cat === "assessment" ? "Counted" : "Tasks"}</th>}
                  <th className="th text-right">%</th><th className="th text-center">Grade</th>
                </tr></thead>
                <tbody>
                  {board.map((b) => (
                    <tr key={b.student_id} className={b.rank <= 3 ? "bg-brand-50/50" : "hover:bg-slate-50/60"}>
                      <td className="td font-semibold tabular-nums">{b.rank <= 3 ? <span className="text-[16px]">{medal[b.rank - 1]}</span> : b.rank}</td>
                      <td className="td">
                        <Link href={`/admin/students/${b.student_id}`} className="font-medium hover:text-brand-700">{titleCase(b.nickname)}</Link>
                        <div className="text-[11px] text-slate-400">{b.class_code} · {b.matric}</div>
                      </td>
                      <td className="td text-right tabular-nums text-slate-500">{task ? `${b.mark}/${b.max}` : b.n}</td>
                      <td className="td text-right tabular-nums font-semibold text-brand-700">{r1(b.score)}</td>
                      <td className="td text-center"><Badge tone={gradeTone(gradeOf(b.score))}>{gradeOf(b.score)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </Section>

          {board.some((b) => b.score < PASS) && (
            <Section title="Needs attention">
              <Card className="p-3.5">
                <div className="flex items-center gap-1.5 text-[12px] text-amber-700 mb-2"><TriangleAlert size={14} /> Below {PASS}% in this selection</div>
                <div className="flex flex-wrap gap-1.5">
                  {board.filter((b) => b.score < PASS).sort((a, b) => a.score - b.score).map((b) => (
                    <Link key={b.student_id} href={`/admin/students/${b.student_id}`} className="chip bg-rose-50 text-rose-700 hover:bg-rose-100">
                      {titleCase(b.nickname)} · {b.class_code} · {r1(b.score)}%
                    </Link>
                  ))}
                </div>
              </Card>
            </Section>
          )}
        </>
      )}
    </>
  );
}

/** One points item (e.g. PSPM SM015: grade point 0-4 with its grade): ranked by the value, no % or pass rate. */
function PointsAnalysis({ task, board, cls, classes, qs, cat, header }: { task: any; board: any[]; cls: string; classes: string[]; qs: (o: Record<string, string>) => string; cat: string; header: React.ReactNode }) {
  const val = (b: any) => Number(b.mark);
  const st = describe(board.map(val));
  const labels = [...new Set(board.map((b) => b.label || "—"))].sort((a, b) => {
    const ia = BANDS.findIndex((x) => x.g === a), ib = BANDS.findIndex((x) => x.g === b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || String(a).localeCompare(String(b));
  });
  const dist = labels.map((g) => ({ g, n: board.filter((b) => (b.label || "—") === g).length }));
  const maxBin = Math.max(1, ...dist.map((d) => d.n));
  const classCmp = !cls ? classes.map((c) => {
    const lb = board.filter((b) => b.class_code === c);
    return { c, d: describe(lb.map(val)), top: lb[0] };
  }) : [];
  const medal = ["🥇", "🥈", "🥉"];
  const f2 = (x: number | null | undefined) => (x == null ? "—" : Number(x).toFixed(2));
  return (
    <>
      <PageHeader title="Analysis" sub={`${task.title} · points out of ${Number(task.max_mark)} · ${cls || "All classes"}`}
        action={<a href={`/api/export?type=leaderboard&cat=${cat}&class=${cls}&item=${task.item}`} className="btn-outline px-2.5" title="Export leaderboard CSV"><Download size={15} /></a>} />
      {header}
      {!st ? <Empty text="No results yet for this selection." /> : (
        <>
          <div className="grid grid-cols-3 md:grid-cols-5 gap-2.5 mb-6">
            <Stat label="Students" value={st.n} />
            <Stat label="Mean" value={f2(st.mean)} hint={`SD ${f2(st.sd)}`} />
            <Stat label="Median" value={f2(st.median)} />
            <Stat label="Highest" value={f2(st.max)} />
            <Stat label="Lowest" value={f2(st.min)} />
          </div>
          <div className="grid md:grid-cols-2 gap-x-5">
            <Section title="Grades">
              <Card className="p-4 space-y-1.5">
                {dist.map((d) => (
                  <div key={d.g} className="flex items-center gap-2 text-[12px]">
                    <span className="w-14 font-semibold text-slate-600 truncate">{d.g}</span>
                    <div className="flex-1 h-4 bg-slate-100 rounded"><div className="h-full rounded bg-brand-400" style={{ width: `${(d.n / maxBin) * 100}%` }} /></div>
                    <span className="w-14 text-right tabular-nums text-slate-500">{d.n} <span className="text-slate-300">· {Math.round((d.n / st.n) * 100)}%</span></span>
                  </div>
                ))}
                <p className="text-[10.5px] text-slate-400 pt-1">Points items stay out of the overall average %.</p>
              </Card>
            </Section>
            {!cls && (
              <Section title="Class comparison">
                <Card className="overflow-hidden">
                  <table className="w-full text-[12.5px]">
                    <thead className="bg-slate-50"><tr><th className="th">Class</th><th className="th text-right">n</th><th className="th text-right">Mean</th><th className="th text-right">Median</th><th className="th">Top</th></tr></thead>
                    <tbody>
                      {classCmp.map(({ c, d, top }) => (
                        <tr key={c}>
                          <td className="td font-semibold text-brand-700"><Link href={qs({ class: c })}>{c}</Link></td>
                          <td className="td text-right tabular-nums">{d?.n ?? 0}</td>
                          <td className="td text-right tabular-nums font-medium">{f2(d?.mean)}</td>
                          <td className="td text-right tabular-nums">{f2(d?.median)}</td>
                          <td className="td truncate max-w-24">{top ? titleCase(top.nickname) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </Section>
            )}
          </div>
          <Section title={`Leaderboard · ${board.length}`} action={<span className="text-[11px] text-slate-400 flex items-center gap-1"><Trophy size={12} /> ties share a rank</span>}>
            <Card className="overflow-hidden">
              <table className="w-full text-[13px]">
                <thead className="bg-slate-50"><tr><th className="th w-12">Rank</th><th className="th">Student</th><th className="th text-center">Grade</th><th className="th text-right">Points</th></tr></thead>
                <tbody>
                  {board.map((b) => (
                    <tr key={b.student_id} className={b.rank <= 3 ? "bg-brand-50/50" : "hover:bg-slate-50/60"}>
                      <td className="td font-semibold tabular-nums">{b.rank <= 3 ? <span className="text-[16px]">{medal[b.rank - 1]}</span> : b.rank}</td>
                      <td className="td"><Link href={`/admin/students/${b.student_id}`} className="font-medium hover:text-brand-700">{titleCase(b.nickname)}</Link><div className="text-[11px] text-slate-400">{b.class_code} · {b.matric}</div></td>
                      <td className="td text-center">{b.label ? <Badge tone={gradeTone(b.label)}>{b.label}</Badge> : "—"}</td>
                      <td className="td text-right tabular-nums font-semibold text-brand-700">{f2(b.mark)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </Section>
        </>
      )}
    </>
  );
}

/** Class points leaderboard (same totals as Class points → Leaderboard), split by where the points came from. */
async function CpAnalysis({ cls, catTabs, classChips }: { cls: string; catTabs: React.ReactNode; classChips: React.ReactNode }) {
  const rows = await cpBoard(cls) as any[];
  const medal = ["🥇", "🥈", "🥉"];
  const pts = (n: number) => <span className={`num ${n > 0 ? "text-emerald-700" : n < 0 ? "text-rose-600" : "text-slate-400"}`}>{sign(n)}</span>;
  return (
    <>
      <PageHeader title="Analysis" sub={`Class points · ${cls || "All classes"}`}
        action={<a href={`/api/export?type=leaderboard&cat=cp&class=${cls}`} className="btn-outline px-2.5" title="Export leaderboard CSV"><Download size={15} /></a>} />
      {catTabs}
      {classChips}
      {!rows.length ? <Empty text="No students yet." /> : (
        <Section title={`Leaderboard · ${rows.length}`} action={<Link href="/admin/cp" className="text-[12px] text-brand-700 font-medium">Manage class points</Link>}>
          <Card className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="bg-slate-50"><tr>
                <th className="th w-12">Rank</th><th className="th">Student</th>
                <th className="th text-right">Tasks</th><th className="th text-right">Assess.</th><th className="th text-right">Class</th><th className="th text-right">Added</th><th className="th text-right">Total</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={Number(r.rank) <= 3 && r.total > 0 ? "bg-brand-50/50" : "hover:bg-slate-50/60"}>
                    <td className="td font-semibold tabular-nums">{Number(r.rank) <= 3 && r.total > 0 ? <span className="text-[16px]">{medal[Number(r.rank) - 1]}</span> : r.rank}</td>
                    <td className="td"><Link href={`/admin/students/${r.id}`} className="font-medium hover:text-brand-700">{titleCase(r.nickname)}</Link><div className="text-[11px] text-slate-400">{r.class_code} · {r.matric}</div></td>
                    <td className="td text-right">{pts(r.auto_task)}</td><td className="td text-right">{pts(r.auto_assess)}</td><td className="td text-right">{pts(r.involve)}</td><td className="td text-right">{pts(r.manual)}</td>
                    <td className="td text-right tabular-nums font-semibold text-brand-700">{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="text-[11.5px] text-slate-500 mt-2">Ranks are within each class. Tasks and Assess. = automatic points (first 5, late, not submitted). Class = approved involvement requests. Added = your key-ins.</p>
        </Section>
      )}
    </>
  );
}
