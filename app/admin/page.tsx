import Link from "next/link";
import { ChevronRight, AlertCircle, CalendarX2, Gift, Trophy, UserX } from "lucide-react";
import { db, currentSemester } from "@/lib/db";
import { driveConnected } from "@/lib/drive";
import { fmtDate, relDue, titleCase } from "@/lib/format";
import { Badge, DueChip, Empty, KindIcon, Ring, Section, greeting } from "@/components/ui";
import { adminProfile } from "@/lib/auth";
import { owedCount } from "@/lib/absence";
import { pendingNotes } from "@/lib/absenceNotes";
import { leaders, pendingCp, rewardDays, roundWindow } from "@/lib/cp";
import { TodayClasses } from "@/components/TodayClasses";

export default async function AdminHome() {
  const sql = db();
  const [counts, classes, toMark, recent, upcoming, sem, drive] = await Promise.all([
    sql`SELECT
      (SELECT count(*) FROM students WHERE active)::int AS students,
      (SELECT count(*) FROM assignments WHERE published)::int AS tasks,
      (SELECT count(*) FROM submissions WHERE status='submitted')::int AS to_mark,
      (SELECT count(*) FROM submissions WHERE status='returned')::int AS returned,
      (SELECT round(avg(100.0*s.mark/a.max_mark)) FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.mark IS NOT NULL)::int AS avg`,
    sql`SELECT s.class_code, count(*)::int n,
          count(*) FILTER (WHERE system='SDS')::int sds, count(*) FILTER (WHERE system='SES')::int ses
        FROM students s WHERE active GROUP BY 1 ORDER BY 1`,
    sql`SELECT a.id, a.title, a.class_code, count(s.*)::int n FROM submissions s JOIN assignments a ON a.id=s.assignment_id
        WHERE s.status='submitted' GROUP BY a.id ORDER BY min(s.submitted_at) LIMIT 5`,
    sql`SELECT s.submitted_at, st.nickname, st.class_code, a.title, a.id FROM submissions s
        JOIN students st ON st.id=s.student_id JOIN assignments a ON a.id=s.assignment_id
        WHERE s.file_url IS NOT NULL ORDER BY s.submitted_at DESC LIMIT 6`,
    sql`SELECT a.*, (SELECT count(*) FROM submissions WHERE assignment_id=a.id AND file_url IS NOT NULL)::int subs,
          (SELECT count(*) FROM students WHERE active AND (a.class_code IS NULL OR class_code=a.class_code))::int total
        FROM assignments a WHERE published AND due_at > now() ORDER BY due_at LIMIT 4`,
    currentSemester(),
    driveConnected(),
  ]);
  const [prof, owed, notes, cpReq, rdays] = await Promise.all([adminProfile(), owedCount(), pendingNotes(), pendingCp(), rewardDays()]);
  const rNext = rdays.find((d) => d.daysLeft >= 0);
  const rDue = rNext && rNext.daysLeft <= 3 ? rNext : null;
  const rMissed = rdays.filter((d) => d.daysLeft < 0 && !d.given);
  const rLead = rNext ? await leaders(rNext.kind === "round" ? roundWindow(rNext) : undefined) : {};
  const c = counts[0];

  return (
    <>
      {/* Hero: the one bold element */}
      <section className="graph-teal rounded-2xl text-white p-5 md:p-6 mb-5 shadow-[0_8px_24px_-12px_rgba(15,61,58,.6)]">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-brand-100">{new Date().toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="!text-white text-[22px] md:text-[26px] font-bold leading-tight mt-0.5">{greeting()}, {prof.name}</h1>
          </div>
          <Ring value={c.returned + c.to_mark ? Math.round((c.returned / (c.returned + c.to_mark)) * 100) : null} size={68}
            label={<span className="text-[10px] leading-tight text-brand-100"><b className="block text-white text-[15px] num">{c.to_mark}</b>to mark</span>} />
        </div>
        <div className="grid grid-cols-4 gap-2 mt-4">
          {[[c.students, "students", "/admin/students"], [c.tasks, "tasks", "/admin/assignments"], [c.returned, "returned", "/admin/assignments"], [c.avg === null ? "—" : `${c.avg}%`, "average", "/admin/analysis"]].map(([v, l, h]) => (
            <Link key={l as string} href={h as string} className="rounded-xl bg-white/10 hover:bg-white/15 px-2.5 py-2 transition-colors">
              <div className="text-[17px] font-bold num">{v}</div>
              <div className="text-[11px] text-brand-100">{l}</div>
            </Link>
          ))}
        </div>
      </section>
      <TodayClasses />

      {rMissed.length > 0 && (
        <Link href="/admin/rewards" className="row card flex items-center gap-3 px-3.5 py-3 mb-3 border-amber-300 bg-amber-50">
          <div className="size-9 rounded-lg bg-amber-400 text-white grid place-items-center shrink-0"><Gift size={18} /></div>
          <div className="flex-1 min-w-0 text-[13.5px]"><b className="text-ink">Record reward winners</b>
            <div className="text-[11.5px] text-slate-600">{rMissed.map((d) => (d.kind === "final" ? `End of semester (${d.label})` : `Round ${d.no} (${d.label})`)).join(", ")}</div></div>
          <ChevronRight size={16} className="text-slate-400" />
        </Link>
      )}
      {rNext && (
        <Link href="/admin/rewards" className={`row card flex items-center gap-3 px-3.5 py-3 mb-5 ${rDue ? "border-amber-300 bg-amber-50" : ""}`}>
          <div className={`size-9 rounded-lg grid place-items-center shrink-0 ${rDue ? "bg-amber-400 text-white" : "bg-amber-50 text-amber-600"}`}><Gift size={18} /></div>
          <div className="flex-1 min-w-0">
            <div className="text-[11.5px] text-slate-500">Upcoming reward</div>
            <b className="block text-[13.5px] text-ink">{rNext.kind === "final" ? "End-of-semester reward" : `Round ${rNext.no}`} · {rNext.label}</b>
            <div className="text-[11.5px] text-slate-600">{rNext.kind === "final" ? "Top total CP" : "Top this round"}: {Object.entries(rLead).map(([c, w]: any) => `${c} ${w.names.join("/")} (${w.total})`).join(" · ") || "no CP yet"}</div>
          </div>
          <div className="text-right shrink-0">
            <div className={`text-[20px] font-bold num leading-none ${rDue ? "text-amber-600" : "text-ink"}`}>{rNext.daysLeft === 0 ? "Today" : rNext.daysLeft}</div>
            {rNext.daysLeft > 0 && <div className="text-[10.5px] text-slate-500">day{rNext.daysLeft > 1 ? "s" : ""} left</div>}
          </div>
        </Link>
      )}
      {cpReq > 0 && (
        <Link href="/admin/cp?tab=requests" className="row card flex items-center gap-3 px-3.5 py-3 mb-3 border-brand-200 bg-brand-50/60">
          <div className="size-9 rounded-lg bg-brand-100 text-brand-700 grid place-items-center shrink-0"><Trophy size={18} /></div>
          <div className="flex-1 text-[13.5px]"><b className="text-ink">{cpReq} class point request{cpReq > 1 ? "s" : ""}</b><div className="text-[11.5px] text-slate-500">Students asking for class involvement points</div></div>
          <ChevronRight size={16} className="text-slate-400" />
        </Link>
      )}
      {notes > 0 && (
        <Link href="/admin/student-absences" className="row card flex items-center gap-3 px-3.5 py-3 mb-3 border-amber-200 bg-amber-50/60">
          <div className="size-9 rounded-lg bg-amber-100 text-amber-700 grid place-items-center shrink-0"><UserX size={18} /></div>
          <div className="flex-1 text-[13.5px]"><b className="text-ink">{notes} student absence report{notes > 1 ? "s" : ""} to review</b><div className="text-[11.5px] text-slate-500">Reasons and documents from students</div></div>
          <ChevronRight size={16} className="text-slate-400" />
        </Link>
      )}
      {owed > 0 && (
        <Link href="/admin/absences" className="row card flex items-center gap-3 px-3.5 py-3 mb-5 border-rose-200 bg-rose-50/60">
          <div className="size-9 rounded-lg bg-rose-100 text-rose-600 grid place-items-center shrink-0"><CalendarX2 size={18} /></div>
          <div className="flex-1 text-[13.5px]"><b className="text-ink">{owed} replacement class{owed > 1 ? "es" : ""} owed</b><div className="text-[11.5px] text-slate-500">Schedule or mark them done</div></div>
          <ChevronRight size={16} className="text-slate-400" />
        </Link>
      )}


      {!drive && (
        <Link href="/admin/settings" className="flex items-center gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 mb-4 text-[12.5px] text-amber-800">
          <AlertCircle size={16} className="shrink-0" /> Connect Google Drive so students can upload files directly. <ChevronRight size={14} className="ml-auto" />
        </Link>
      )}

      <div className="grid md:grid-cols-2 gap-x-5">
        <Section title="Waiting to be marked">
          {toMark.length ? (
            <div className="card divide-y divide-slate-100">
              {toMark.map((t) => (
                <Link key={t.id} href={`/admin/assignments/${t.id}`} className="row flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
                  <div className="min-w-0 flex-1"><div className="text-[13.5px] font-medium truncate">{t.title}</div><div className="text-[11.5px] text-slate-500">{t.class_code || "All classes"}</div></div>
                  <Badge tone="amber">{t.n} new</Badge>
                </Link>
              ))}
            </div>
          ) : <Empty text="Nothing waiting. 🎉" />}
        </Section>

        <Section title="Upcoming deadlines">
          {upcoming.length ? (
            <div className="card divide-y divide-slate-100">
              {upcoming.map((t) => (
                <Link key={t.id} href={`/admin/assignments/${t.id}`} className="row flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
                  <KindIcon kind={t.kind} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[13.5px] font-medium truncate">{t.title}</div>
                      <DueChip due={t.due_at} />
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-brand-500 rounded-full" style={{ width: `${t.total ? (t.subs / t.total) * 100 : 0}%` }} />
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 num">{t.subs} of {t.total} submitted{t.class_code ? ` in ${t.class_code}` : ""}</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : <Empty text="No upcoming deadlines." />}
        </Section>

        <Section title="Recent submissions">
          {recent.length ? (
            <div className="card divide-y divide-slate-100">
              {recent.map((r, i) => (
                <Link key={i} href={`/admin/assignments/${r.id}`} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px]"><b className="font-medium">{titleCase(r.nickname)}</b> <span className="text-slate-400">({r.class_code})</span></div>
                    <div className="text-[11.5px] text-slate-500 truncate">{r.title}</div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{fmtDate(r.submitted_at, true)}</span>
                </Link>
              ))}
            </div>
          ) : <Empty text="No submissions yet." />}
        </Section>
      </div>

    </>
  );
}
