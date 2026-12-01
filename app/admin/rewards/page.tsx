import Link from "next/link";
import { Gift, Trophy } from "lucide-react";
import { getClasses } from "@/lib/db";
import { leaders, rewardDays, roundWindow, type RewardDay } from "@/lib/cp";
import { Badge, PageHeader, Section } from "@/components/ui";
import { ConfirmButton } from "@/components/Confirm";
import { RewardDayForm } from "@/components/RewardDayForm";
import { deleteRewardDay, recordWinners } from "@/app/actions/admin";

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

export default async function Rewards() {
  const [days, classes] = await Promise.all([rewardDays(), getClasses()]);
  const next = days.find((d) => d.kind === "round" && d.daysLeft >= 0);
  const final = days.find((d) => d.kind === "final");
  const [roundLead, totalLead] = await Promise.all([next ? leaders(roundWindow(next)) : {}, leaders()]);
  const owed = days.filter((d) => d.daysLeft < 0 && !d.given);
  return (
    <>
      <PageHeader title="Rewards" sub="Each round, the student with the most CP earned in that round wins (per class). Students don't see the dates." />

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
                  {Object.entries(d.winners as Record<string, any>).map(([c, w]) => <span key={c} className="chip bg-slate-50 text-slate-700">{c}: {w.names.join(", ")} ({w.total})</span>)}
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
      <p className="text-[11.5px] text-slate-500">A round covers CP earned after the previous reward day up to the end of its own day. <Link href="/admin/cp" className="text-brand-700">Total CP leaderboard</Link></p>
    </>
  );
}
