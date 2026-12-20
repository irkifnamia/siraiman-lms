import Link from "next/link";
import { ChevronRight, ClipboardCheck, Pin } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { announcementsFor, myStatus, tasksForStudent } from "@/lib/queries";
import { MyStatus } from "@/components/MyStatus";
import { requestsForStudent } from "@/lib/info";
import { currentSemester, db } from "@/lib/db";
import { QuickLinks } from "@/components/QuickLinks";
import { noticesForClass } from "@/lib/absence";
import { ClassNotices } from "@/components/ClassNotices";
import { ClaimCp } from "@/components/ClaimCp";
import { RewardCard } from "@/components/RewardCard";
import { fmtDate, pct, titleCase } from "@/lib/format";
import { closesAt, cpBoard, isClosed, lastRecordedRound, nextReward, roundWindow } from "@/lib/cp";
import { DueChip, Empty, KindIcon, Ring, Section, greeting } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { openRoomFor } from "@/lib/arena";
import { Swords } from "lucide-react";

export default async function StudentHome() {
  const s = await requireStudent();
  const [tasks, news, sem, infos, links] = await Promise.all([tasksForStudent(s.sid, s.cls!), announcementsFor(s.cls!, 3), currentSemester(), requestsForStudent(s.sid, s.cls!),
    db()`SELECT id, title, url FROM resources WHERE category = 'Websites' AND (class_code IS NULL OR class_code = ${s.cls}) ORDER BY id`]);
  const [notices, board, reward, lastRound, status] = await Promise.all([noticesForClass(s.cls!), cpBoard(s.cls!), nextReward(), lastRecordedRound(), myStatus(s.sid)]);
  const round = reward ? await cpBoard(s.cls!, roundWindow(reward)) : null;
  const arena = await openRoomFor(s.cls!).catch(() => null);
  const arenaLive = arena && arena.status !== "ended" && arena.status !== "closed";
  const cp = board.find((r: any) => r.id === s.sid);
  const waiting = ((await db()`SELECT count(*)::int AS n FROM cp_entries WHERE student_id = ${s.sid} AND status = 'pending'`)[0]?.n as number) || 0;
  const infoTodo = infos.filter((r) => r.open && !r.answered_at);
  const pending = tasks.filter((t) => !t.sub_id);
  const returned = tasks.filter((t) => t.sub_status === "returned");
  const done = tasks.length - pending.length;
  const progress = tasks.length ? Math.round((done / tasks.length) * 100) : null;
  const avg = returned.length ? Math.round(returned.reduce((a, t) => a + (pct(t.mark, t.max_mark) || 0), 0) / returned.length) : null;
  const upcoming = pending.filter((t) => !t.due_at || new Date(t.due_at).getTime() > Date.now());
  // Overdue = past the deadline but still taking submissions (tasks that have closed drop out).
  const overdue = pending.filter((t) => t.due_at && new Date(t.due_at).getTime() <= Date.now() && !isClosed(t));
  const next = overdue[0] || upcoming[0];
  const today = new Date().toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      {/* Hero: the one bold element — graph paper, progress, what's next */}
      <section className="graph-teal rounded-2xl text-white p-5 mb-5 shadow-[0_8px_24px_-12px_rgba(15,61,58,.6)]">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-brand-100">{today}</p>
            <h1 className="!text-white text-[22px] font-bold leading-tight mt-0.5">{greeting()}, {titleCase(s.name)}</h1>
            <p className="text-[12.5px] text-brand-100 mt-1">{s.cls} · {sem}</p>
          </div>
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <Ring value={progress} size={68} label={<span className="text-[15px] font-bold num">{progress ?? 0}<span className="text-[10px]">%</span></span>} />
            <Link href="/cp" className="whitespace-nowrap text-[11.5px] text-brand-100">
              <b className={`text-[15px] num font-extrabold ${(cp?.total ?? 0) < 0 ? "text-[#ff4d4d]" : "text-emerald-300"}`}>{(cp?.total ?? 0) > 0 ? "+" : ""}{cp?.total ?? 0}</b> CP · #{cp?.rank ?? "–"}
            </Link>
          </div>
        </div>
        <div className="flex gap-5 mt-4 text-[12px] text-brand-100">
          <span><b className="text-white text-[15px] num">{done}</b>/{tasks.length} submitted</span>
          <span><b className="text-white text-[15px] num">{pending.filter((t) => !isClosed(t)).length}</b> to do</span>
          {avg !== null && <span><b className="text-white text-[15px] num">{avg}%</b> average</span>}
        </div>
        {next ? (
          <Link href={`/tasks/${next.id}`} className="mt-4 flex items-center gap-3 rounded-xl bg-white text-slate-800 p-3 active:scale-[.99] transition-transform">
            <KindIcon kind={next.kind} />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-slate-500">{overdue.length ? (closesAt(next) ? `Late, submission closes ${fmtDate(closesAt(next), true)}` : "Overdue — submit now") : "Next up"}</div>
              <div className="text-[14px] font-semibold truncate text-ink">{next.title}</div>
            </div>
            <DueChip due={next.due_at} closes={closesAt(next)} />
          </Link>
        ) : (
          <div className="mt-4 rounded-xl bg-white/10 px-3 py-2.5 text-[12.5px]">Nothing due. Check the lesson plan for what's coming next.</div>
        )}
      </section>
      {(status.last || status.pka || status.zone1 || status.zone2 || status.zone3) && (
        <Link href="/info" className="card block px-3.5 py-3 mb-5 hover:bg-slate-50"><MyStatus st={status} title="My status" /></Link>
      )}
      {arenaLive && (
        <Link href="/arena" className="mb-5 flex items-center gap-3 rounded-2xl bg-marigold text-ink p-3.5 active:scale-[.99] transition-transform shadow-sm">
          <span className="grid place-items-center size-10 rounded-xl bg-white/50"><Swords size={20} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-bold">{arena!.mode === "showdown" ? "Reward Showdown in class!" : "Live game in class!"}</div>
            <div className="text-[12px] truncate">Class Clash · {arena!.mode === "showdown" ? "the tie for the reward is settled live" : arena!.title}</div>
          </div>
          <span className="rounded-lg bg-ink text-white px-3 h-8 grid place-items-center text-[13px] font-semibold">{arena!.mode === "showdown" ? "Watch" : "Join"}</span>
        </Link>
      )}

      <RewardCard cls={s.cls!} round={round as any[] | null} sid={s.sid} last={lastRound} />
      <ClaimCp waiting={waiting} />
      <ClassNotices items={notices} />

      <QuickLinks links={links as any} />

      {infoTodo.length > 0 && (
        <Link href={infoTodo.length === 1 ? `/info/${infoTodo[0].id}` : "/info"} className="row card flex items-center gap-3 px-3.5 py-3 mb-5 border-marigold/60 bg-marigold/10">
          <div className="size-9 rounded-lg bg-marigold/30 text-amber-800 grid place-items-center shrink-0"><ClipboardCheck size={18} /></div>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold text-ink truncate">{infoTodo.length === 1 ? infoTodo[0].title : `${infoTodo.length} info requests`}</div>
            <div className="text-[11.5px] text-amber-800">{BRAND.teacher} needs some information from you</div>
          </div>
          <ChevronRight size={16} className="text-amber-700" />
        </Link>
      )}

      {upcoming.length > 1 && (
        <Section title="Coming up" action={<Link href="/tasks" className="text-[12px] text-brand-700 font-medium">All tasks</Link>}>
          <div className="card divide-y divide-slate-100">
            {upcoming.filter((t) => t !== next).slice(0, 3).map((t) => (
              <Link key={t.id} href={`/tasks/${t.id}`} className="row flex items-center gap-3 px-3.5 py-3">
                <KindIcon kind={t.kind} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-medium truncate">{t.title}</div>
                  <div className="text-[11.5px] text-slate-500">{t.kind}</div>
                </div>
                <DueChip due={t.due_at} />
              </Link>
            ))}
          </div>
        </Section>
      )}

      {returned.length > 0 && (
        <Section title="Recently marked" action={<Link href="/marks" className="text-[12px] text-brand-700 font-medium">Performance</Link>}>
          <div className="card divide-y divide-slate-100">
            {[...returned].sort((a, b) => +new Date(b.returned_at) - +new Date(a.returned_at)).slice(0, 3).map((t) => {
              const p = pct(t.mark, t.max_mark) ?? 0;
              return (
                <Link key={t.id} href={`/tasks/${t.id}`} className="row flex items-center gap-3 px-3.5 py-3">
                  <Ring value={p} size={34} stroke={4} track={BRAND.colors.track} color={p >= 50 ? BRAND.colors.accent : "#e11d48"} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-medium truncate">{t.title}</div>
                    <div className="text-[11.5px] text-slate-500">Returned {fmtDate(t.returned_at)}</div>
                  </div>
                  <div className="text-[15px] font-bold text-ink num">{Number(t.mark)}<span className="text-slate-400 font-normal text-[12px]">/{Number(t.max_mark)}</span></div>
                </Link>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Announcements" action={<Link href="/announcements" className="text-[12px] text-brand-700 font-medium">View all</Link>}>
        {news.length ? (
          <div className="space-y-2">
            {news.map((n) => (
              <article key={n.id} className={`card px-4 py-3 ${n.pinned ? "border-l-4 border-l-marigold" : ""}`}>
                <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                  {n.pinned && <Pin size={13} className="text-amber-600" />}{n.title}
                </div>
                <p className="text-[12.5px] text-slate-600 mt-1 line-clamp-3 whitespace-pre-line">{n.body}</p>
                <div className="text-[11px] text-slate-400 mt-1.5">{fmtDate(n.created_at)}</div>
              </article>
            ))}
          </div>
        ) : <Empty text="No announcements yet." />}
      </Section>
    </>
  );
}
