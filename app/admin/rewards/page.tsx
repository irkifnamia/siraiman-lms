import Link from "next/link";
import { Gift, Swords, Trophy } from "lucide-react";
import { db, getClasses } from "@/lib/db";
import { ensureArena } from "@/lib/arena";
import type { Winners } from "@/lib/showdown";
import { leaders, rewardDays, roundWindow, type RewardDay } from "@/lib/cp";
import { Badge, PageHeader, Section } from "@/components/ui";
import { ConfirmButton } from "@/components/Confirm";
import { RewardDayForm } from "@/components/RewardDayForm";
import { deleteRewardDay, recordWinners, startShowdown } from "@/app/actions/admin";

const when = (n: number) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : n > 0 ? `In ${n} days` : `${-n} day${n === -1 ? "" : "s"} ago`);
const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { timeZone: "UTC", day: "numeric", month: "short" });
const name = (d: RewardDay) => (d.kind === "final" ? "End of semester" : `Round ${d.no}`);
const span = (d: RewardDay) => (d.kind === "final" ? "Total CP for the semester" : d.from ? `CP earned ${fmt(new Date(Date.parse(d.from) + 86400000).toISOString().slice(0, 10))} – ${fmt(d.date)}` : `CP earned up to ${fmt(d.date)}`);

function Leaders({ classes, lead }: { classes: string[]; lead: Record<string, { names: string[]; total: number }> }) {
  return (
    <div className="grid grid-cols-3 gap-2 mt-3">
      {classes.map((c) => (
        <div key={c} className="rounded-lg bg-white/10 px-2.5 py-2 min-w-0">
          <div className="text-[11px] text-brand-100">{c}</div>
          <div className="text-[13px] font-semibold truncate">{lead[c]?.names.join(", ") || "–"}</div>
          <div className="text-[11px] text-brand-100 num">{lead[c] ? `${lead[c].total} CP${lead[c].names.length > 1 ? " · tied" : ""}` : "no CP yet"}</div>
        </div>
      ))}
    </div>
  );
}

/** A recorded class result: one winner, a settled tie, or an open tie with a Settle tie button. */
function WinnerChip({ d, cls, w, chapters }: { d: RewardDay; cls: string; w: Winners[string]; chapters: string[] }) {
  if (w.settled) return <span className="chip bg-emerald-50 text-emerald-800">{cls}: {w.names[0]} ({w.total}) · ⚔️ won the Showdown{w.tied ? ` vs ${w.tied.filter((n) => n !== w.names[0]).join(", ")}` : ""}</span>;
  if (w.names.length < 2) return <span className="chip bg-slate-50 text-slate-700">{cls}: {w.names[0]} ({w.total})</span>;
  return (
    <form action={startShowdown} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2 py-1.5">
      <input type="hidden" name="id" value={d.id} /><input type="hidden" name="cls" value={cls} />
      <span className="text-[12px] text-amber-900"><b>{cls}</b>: tie between {w.names.join(", ")} ({w.total} CP)</span>
      <select name="chapter" className="h-7 rounded-md border border-amber-200 bg-white px-1.5 text-[12px]" defaultValue="" title="Questions from">
        <option value="">Mixed chapters</option>
        {chapters.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <button className="h-7 px-2.5 rounded-md bg-amber-500 text-white text-[12px] font-semibold inline-flex items-center gap-1"><Swords size={13} /> Settle tie</button>
    </form>
  );
}

export default async function Rewards({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const { err } = await searchParams;
  await ensureArena();
  const [days, classes, chapterRows] = await Promise.all([rewardDays(), getClasses(),
    db()`SELECT chapter FROM arena_questions WHERE status = 'approved' GROUP BY chapter ORDER BY chapter`]);
  const chapters = (chapterRows as { chapter: string }[]).map((r) => r.chapter);
  const next = days.find((d) => d.kind === "round" && d.daysLeft >= 0);
  const final = days.find((d) => d.kind === "final");
  const [roundLead, totalLead] = await Promise.all([next ? leaders(roundWindow(next)) : {}, leaders()]);
  const owed = days.filter((d) => d.daysLeft < 0 && !d.given);
  return (
    <>
      <PageHeader title="Rewards" sub="Each round, the student with the most CP earned in that round wins (per class). A tie is settled with a Reward Showdown. Students don't see the dates." />
      {err && <p className="text-[12.5px] rounded-lg bg-rose-50 text-rose-800 px-3 py-2 mb-4">{err}</p>}

      {next && (
        <section className="graph-teal rounded-2xl text-white p-5 mb-3">
          <div className="flex items-center gap-2 text-[12px] text-brand-100"><Gift size={14} className="text-marigold" /> {name(next)} reward</div>
          <div className="flex items-end justify-between gap-3 mt-1">
            <div className="text-[24px] font-bold">{next.label}</div>
            <div className="text-[13px] font-semibold text-marigold">{when(next.daysLeft)}</div>
          </div>
          <p className="text-[12px] text-brand-100">{span(next)}{next.note && ` · ${next.note}`}</p>
          <Leaders classes={classes} lead={roundLead} />
          {next.daysLeft === 0 && (
            <form action={recordWinners} className="mt-4"><input type="hidden" name="id" value={next.id} />
              <button className="h-9 px-4 rounded-lg bg-white text-brand-800 text-[13px] font-semibold">Record these winners</button></form>
          )}
        </section>
      )}

      <section className="rounded-2xl bg-ink text-white p-5 mb-5">
        <div className="flex items-center gap-2 text-[12px] text-slate-300"><Trophy size={14} className="text-marigold" /> End-of-semester reward · total CP</div>
        {final && <div className="flex items-end justify-between gap-3 mt-1"><div className="text-[18px] font-bold">{final.label}</div><div className="text-[12.5px] text-marigold">{when(final.daysLeft)}</div></div>}
        <Leaders classes={classes} lead={totalLead} />
      </section>

      {owed.length > 0 && (
        <p className="text-[12.5px] rounded-lg bg-amber-50 text-amber-900 px-3 py-2 mb-4">
          {owed.map((d) => `${name(d)} (${d.label})`).join(", ")}: winners not recorded yet. Tap <b>Record winners</b> below.
        </p>
      )}

      <Section title="Reward days">
        <div className="card divide-y divide-slate-100">
          {days.map((d) => (
            <div key={d.id} className="px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-ink">{name(d)} · {d.label}</div>
                  <div className="text-[11.5px] text-slate-500">{when(d.daysLeft)} · {span(d)}{d.note && d.kind === "round" && ` · ${d.note}`}</div>
                </div>
                {d.given ? <Badge tone="green">Given</Badge> : d.daysLeft < 0 ? <Badge tone="amber">Not recorded</Badge> : d === next ? <Badge tone="teal">Next</Badge> : null}
              </div>
              {d.given && d.winners && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {Object.entries(d.winners as Winners).map(([c, w]) => <WinnerChip key={c} d={d} cls={c} w={w} chapters={chapters} />)}
                </div>
              )}
              <div className="flex gap-4 mt-1.5 text-[12px]">
                {d.daysLeft <= 0 && (
                  <form action={recordWinners}><input type="hidden" name="id" value={d.id} />
                    {d.given ? <button name="undo" value="1" className="text-slate-400">Clear winners</button> : <button className="font-semibold text-brand-700">Record winners</button>}
                  </form>
                )}
                {!d.given && <form action={deleteRewardDay}><input type="hidden" name="id" value={d.id} /><ConfirmButton message={`Remove ${d.label} from reward days?`} className="text-slate-400 hover:text-rose-600">Remove</ConfirmButton></form>}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Add a round"><div className="card p-3.5"><RewardDayForm /></div></Section>
      <p className="text-[11.5px] text-slate-500">A round covers CP earned after the previous reward day up to the end of its own day. If two or more students share #1 in a class, tap <b>Settle tie</b> to run a Reward Showdown on the projector: only they answer, and the last one standing becomes the only winner. <Link href="/admin/cp" className="text-brand-700">Total CP leaderboard</Link></p>
    </>
  );
}
