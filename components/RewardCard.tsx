import Link from "next/link";
import { Gift } from "lucide-react";
import type { RewardDay } from "@/lib/cp";

/** Student Home: this round's standing (no dates shown) and the last round's winner. */
export function RewardCard({ cls, round, sid, last }: { cls: string; round: any[] | null; sid: number; last: RewardDay | null }) {
  if (!round && !last) return null;
  const me = round?.find((b) => b.id === sid);
  const top = round?.[0]?.total ?? 0;
  const leaders = (round ?? []).filter((b) => b.total === top && top > 0);
  const gap = me ? top - me.total : 0;
  const line = !round ? null
    : top <= 0 ? "Nobody has scored yet this round. Be the first!"
    : me && leaders.some((l) => l.id === sid) && leaders.length === 1 ? `You're #1 this round with ${me.total} CP. Keep going!`
    : me && leaders.some((l) => l.id === sid) ? `You're tied for #1 this round (${me.total} CP). One more answer could win it!`
    : gap <= 20 ? `You have ${me?.total ?? 0} CP this round, only ${gap} behind #1. One good answer could do it!`
    : `You have ${me?.total ?? 0} CP this round, ${gap} behind #1. Claim points every time you take part.`;
  const won = last?.winners?.[cls];
  return (
    <Link href="/cp" className="row card flex items-center gap-3 px-3.5 py-3 mb-3 border-amber-200 bg-gradient-to-r from-amber-50 to-white">
      <span className="size-10 rounded-xl bg-amber-400 text-white grid place-items-center shrink-0"><Gift size={19} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-[13.5px] font-semibold text-ink">{round ? `Top CP this round in ${cls} wins a reward` : "Reward rounds"}</span>
        {line && <span className="block text-[12px] text-slate-600">{line}</span>}
        {won && (won.names.length > 1 && !won.settled
          ? <span className="block text-[11.5px] text-amber-800 mt-0.5">Round {last!.no}: tie between <b>{won.names.join(", ")}</b>. A Showdown in class decides the winner ⚔️</span>
          : <span className="block text-[11.5px] text-amber-800 mt-0.5">Round {last!.no} winner: <b>{won.names[0]}</b> 🎉{won.settled ? " (won the Showdown)" : ""}</span>)}
      </span>
    </Link>
  );
}
