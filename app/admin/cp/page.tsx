import Link from "next/link";
import { db, getClasses } from "@/lib/db";
import { CP, CP2, nextReward, roundWindow, cpBoard, cpRequests, recentManual, sign } from "@/lib/cp";
import { fmtDate } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";
import { CpKeyIn, CpReview } from "@/components/CpForms";
import { CpLineEdit } from "@/components/CpLineEdit";
import { ConfirmButton } from "@/components/Confirm";
import { deleteCp } from "@/app/actions/admin";

export default async function ClassPointsAdmin({ searchParams }: { searchParams: Promise<{ tab?: string; class?: string }> }) {
  const sp = await searchParams;
  const classes = await getClasses();
  const tab = sp.tab || "board", cls = sp.class ?? classes[0] ?? "";
  const pending = await cpRequests("pending");
  const chip = (on: boolean) => `px-3 h-8 rounded-full text-[12.5px] border inline-flex items-center ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;
  const pts = (n: number) => <span className={`num ${n > 0 ? "text-emerald-700" : n < 0 ? "text-rose-600" : "text-slate-400"}`}>{sign(n)}</span>;
  return (
    <>
      <PageHeader title="Class points" sub={`Auto: first ${CP.earlyN} to submit +${CP.early} · late (closes ${CP2.closeMin} min after deadline) ${CP.late} · no submission ${CP2.none} · tasks before Mini Task 2: late ≤1 day ${CP.late}, none ${CP.none}`} />
      <div className="flex gap-1.5 mb-4">
        <Link href="?tab=board" className={chip(tab === "board")}>Leaderboard</Link>
        <Link href="?tab=requests" className={chip(tab === "requests")}>Requests{pending.length ? ` · ${pending.length}` : ""}</Link>
        <Link href="?tab=keyin" className={chip(tab === "keyin")}>Key in</Link>
        <Link href="?tab=records" className={chip(tab === "records")}>Records</Link>
      </div>

      {tab === "board" && <Board cls={cls} classes={classes} chip={chip} pts={pts} />}

      {tab === "requests" && (pending.length ? (
        <div className="card divide-y divide-slate-100">
          {pending.map((r: any) => (
            <div key={r.id} className="px-3.5 py-3 space-y-1">
              <Link href={`/admin/students/${r.student_id}`} className="text-[13.5px] font-semibold text-ink">{r.nickname}</Link>
              <div className="text-[12px] text-slate-500">{r.class_code} · class on {fmtDate(r.class_date)}</div>
              <p className="text-[13px]">{r.reason}</p>
              <CpReview id={r.id} />
            </div>
          ))}
        </div>
      ) : <Empty text="No requests waiting." />)}

      {tab === "keyin" && <KeyIn classes={classes} pts={pts} />}
      {tab === "records" && <Records cls={sp.class ?? ""} classes={classes} chip={chip} />}
    </>
  );
}

async function Board({ cls, classes, chip, pts }: any) {
  const [rows, r] = await Promise.all([cpBoard(cls), nextReward()]);
  const round = r ? await cpBoard(cls, roundWindow(r)) : [];
  return (
    <>
      <div className="flex gap-1.5 mb-3">{classes.map((c: string) => <Link key={c} href={`?tab=board&class=${c}`} className={chip(c === cls)}>{c}</Link>)}</div>
      {r && <Link href="/admin/rewards" className="block text-[12.5px] mb-3 rounded-lg bg-amber-50 px-3 py-2">Round {r.no} reward: <b>{r.label}</b> ({r.daysLeft === 0 ? "today" : `${r.daysLeft} days`}) · leading this round in {cls}: <b>{round.filter((x: any) => Number(x.rank) === 1 && x.total > 0).map((x: any) => `${x.nickname} (${x.total})`).join(", ") || "–"}</b></Link>}
      <div className="card overflow-hidden">
        <table className="w-full text-[12.5px]">
          <thead className="bg-slate-50 text-[11px] text-slate-500"><tr>
            <th className="py-2 pl-3 text-left font-medium w-8">#</th><th className="text-left font-medium">Student</th>
            <th className="font-medium text-right">Tasks</th><th className="font-medium text-right">Assess.</th><th className="font-medium text-right">Class</th><th className="font-medium text-right">Added</th><th className="pr-3 font-medium text-right">Total</th>
          </tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r: any) => (
              <tr key={r.id}>
                <td className="py-2 pl-3 num font-bold text-slate-400">{r.rank}</td>
                <td className="max-w-32"><Link href={`/admin/students/${r.id}`} className="font-medium truncate block">{r.nickname}</Link></td>
                <td className="text-right">{pts(r.auto_task)}</td><td className="text-right">{pts(r.auto_assess)}</td><td className="text-right">{pts(r.involve)}</td><td className="text-right">{pts(r.manual)}</td>
                <td className="pr-3 text-right num font-bold text-ink">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11.5px] text-slate-500 mt-2">This table is total CP for the semester (used for the end-of-semester reward). Tasks and Assess. = automatic points (first 5, late, not submitted) from tasks and from assessments. Class = approved involvement requests. Added = your key-ins.</p>
    </>
  );
}

async function KeyIn({ classes, pts }: any) {
  const [students, recent] = await Promise.all([db()`SELECT id, nickname, matric, class_code FROM students WHERE active ORDER BY class_code, nickname`, recentManual()]);
  return (
    <>
      <div className="card p-4 mb-5"><CpKeyIn students={students as any} classes={classes} /></div>
      {recent.length > 0 && (
        <section>
          <h2 className="text-[14px] font-semibold mb-2">Recent key-ins</h2>
          <div className="card divide-y divide-slate-100">
            {recent.map((r: any) => (
              <div key={r.id} className="flex items-center gap-3 px-3.5 py-2">
                <div className="min-w-0 flex-1"><div className="text-[13px] truncate">{r.nickname} <span className="text-slate-400 text-[11px]">{r.class_code}</span></div><div className="text-[11px] text-slate-400 truncate">{r.reason}</div></div>
                <b>{pts(r.points)}</b>
                <form action={deleteCp}><input type="hidden" name="id" value={r.id} /><ConfirmButton message="Remove these points?" className="text-[12px] text-slate-400 hover:text-rose-600">Undo</ConfirmButton></form>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

async function Records({ cls, classes, chip }: any) {
  const rows = await db().query(`SELECT e.id, e.points, e.reason, e.kind, e.status, to_char(e.class_date,'YYYY-MM-DD') AS class_date, e.created_at,
      s.id AS student_id, s.nickname, s.class_code
    FROM cp_entries e JOIN students s ON s.id = e.student_id
    WHERE e.status <> 'pending' AND ($1 = '' OR s.class_code = $1) ORDER BY e.created_at DESC LIMIT 200`, [cls]);
  return (
    <>
      <div className="flex flex-wrap gap-1.5 mb-3">{["", ...classes].map((c: string) => <Link key={c || "all"} href={`?tab=records&class=${c}`} className={chip(c === cls)}>{c || "All"}</Link>)}</div>
      <p className="text-[11.5px] text-slate-500 mb-2">Approved requests and key-ins, newest first. Tap the pencil to edit or delete. To change automatic task points, open the student&apos;s page.</p>
      {rows.length ? (
        <div className="card divide-y divide-slate-100">
          {rows.map((r: any) => (
            <CpLineEdit key={`${r.id}-${r.points}-${r.status}`} sid={r.student_id}
              h={{ src: r.kind, id: r.id, title: r.reason, points: r.points, status: r.status, class_date: r.class_date,
                   why: `${r.nickname} · ${r.class_code} · ${r.kind === "request" ? "involvement" : "key-in"}${r.class_date ? ` · ${r.class_date}` : ""}` }} />
          ))}
        </div>
      ) : <Empty text="No records yet." />}
    </>
  );
}
