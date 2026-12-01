import Link from "next/link";
import { Gift } from "lucide-react";
import type { RewardDay } from "@/lib/cp";

/** Student Home: the next reward and how close the student is to it. */
export function RewardCard({ cls, board, sid, r }: { cls: string; board: any[]; sid: number; r: RewardDay | null }) {
  if (!r) return null;
  const me = board.find((b) => b.id === sid);
  const top = board[0]?.total ?? 0;
  const leaders = board.filter((b) => b.total === top);
  const gap = me ? top - me.total : 0;
  const when = r.daysLeft === 0 ? "today" : r.daysLeft === 1 ? "tomorrow" : `in ${r.daysLeft} days`;
  const line = !me ? "Earn class points to get on the board."
    : Number(me.rank) === 1 && leaders.length === 1 ? `You're #1 in ${cls}. Keep it up to win!`
    : Number(me.rank) === 1 ? `You're tied for #1 in ${cls}. One more answer could win it!`
    : gap <= 20 ? `Only ${gap} CP behind #1. One good answer in class could do it!`
    : `You're ${gap} CP behind #1. Claim points every time you take part.`;
  return (
    <Link href="/cp" className="row card flex items-center gap-3 px-3.5 py-3 mb-3 border-amber-200 bg-gradient-to-r from-amber-50 to-white">
      <span className="size-10 rounded-xl bg-amber-400 text-white grid place-items-center shrink-0"><Gift size={19} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-[13.5px] font-semibold text-ink">Top CP in {cls} wins a reward</span>
        <span className="block text-[12px] text-slate-600">{r.label}, {when} · {line}</span>
      </span>
    </Link>
  );
}
