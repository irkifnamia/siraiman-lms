import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { colorOf, hm, todaySchedule } from "@/lib/timetable";

/** Dashboard card: today's teaching at a glance. */
export async function TodayClasses() {
  const { items, min } = await todaySchedule();
  const live = items.filter((i) => i.type !== "missed");
  const nextIdx = live.findIndex((i) => i.start > min);
  const nextItem = nextIdx >= 0 ? live[nextIdx] : null;
  const total = live.reduce((a, i) => a + (i.end - i.start), 0);
  return (
    <section className="mb-5">
      <div className="flex items-baseline justify-between mb-2">
        <h2 className="text-[14px] font-semibold text-ink">Today&apos;s classes</h2>
        <Link href="/admin/timetable" className="text-[12px] font-medium text-brand-700">Timetable</Link>
      </div>
      {items.length ? (
        <div className="card overflow-hidden">
          <div className="px-3.5 py-2 bg-slate-50 text-[11.5px] text-slate-500 flex items-center gap-1.5">
            <CalendarDays size={13} />
            {live.length} class{live.length === 1 ? "" : "es"} · {total % 60 ? `${(total / 60).toFixed(1)}` : total / 60} h
            {items.some((i) => i.type === "missed") && ` · ${items.filter((i) => i.type === "missed").length} off (absence)`}
          </div>
          <ul className="divide-y divide-slate-100">
            {items.map((i, k) => {
              const c = colorOf(i);
              const now = i.type !== "missed" && i.start <= min && min < i.end;
              const done = i.type !== "missed" && i.end <= min;
              const isNext = i === nextItem && !items.some((x) => x.type !== "missed" && x.start <= min && min < x.end);
              return (
                <li key={k} className={`flex items-center gap-3 px-3.5 py-2.5 ${now ? "bg-brand-50/70" : ""} ${done ? "opacity-55" : ""}`}>
                  <div className="w-[62px] shrink-0 text-[12px] num leading-tight">
                    <div className={`font-semibold ${i.type === "missed" ? "text-slate-400 line-through" : "text-ink"}`}>{hm(i.start)}</div>
                    <div className="text-slate-400">{hm(i.end)}</div>
                  </div>
                  <span className={`w-1 self-stretch rounded-full ${i.type === "missed" ? "bg-slate-200" : c.bar}`} />
                  <div className="min-w-0 flex-1">
                    <div className={`text-[13.5px] font-semibold truncate ${i.type === "missed" ? "text-slate-400 line-through" : "text-ink"}`}>
                      {i.label}{i.kind !== "Lecture" && !/lecture/i.test(i.label) && <span className={i.kind === "Other" ? "font-semibold text-red-600" : "font-normal text-slate-500"}> · {i.kind}</span>}
                    </div>
                    <div className="text-[11.5px] text-slate-500 truncate">{i.type === "missed" ? i.note : i.venue || "No venue"}</div>
                  </div>
                  {now && <span className="chip bg-brand-600 text-white">Now</span>}
                  {isNext && <span className="chip bg-brand-50 text-brand-700">Next</span>}
                  {done && <span className="chip bg-slate-100 text-slate-500">Done</span>}
                  {i.type === "replacement" && !now && !done && <span className="chip bg-amber-50 text-amber-800">Replacement</span>}
                  {i.type === "missed" && <span className="chip bg-rose-50 text-rose-600">Absent</span>}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="card px-3.5 py-3 text-[13px] text-slate-500 flex items-center gap-2"><CalendarDays size={15} /> No classes today.</div>
      )}
    </section>
  );
}
