import Link from "next/link";
import { DAY_SHORT, allSlots, colorOf, hm, nowMYT } from "@/lib/timetable";

/** Dashboard: the whole teaching week as a compact table (rows = times, columns = days). */
export async function WeekTable() {
  const slots = await allSlots();
  const { day: today } = nowMYT();
  const days = [0, 1, 2, 3, 4].concat([5, 6].filter((d) => slots.some((s) => s.day === d)));
  const times = [...new Set(slots.map((s) => s.start_min))].sort((a, b) => a - b);
  const hours = slots.reduce((a, s) => a + (s.end_min - s.start_min), 0) / 60;
  return (
    <section className="mb-5">
      <div className="flex items-baseline justify-between mb-2">
        <h2 className="text-[14px] font-semibold text-ink">This week&apos;s timetable</h2>
        <Link href="/admin/timetable" className="text-[12px] font-medium text-brand-700">Edit</Link>
      </div>
      {slots.length ? (
        <div className="card overflow-hidden">
          <table className="w-full table-fixed text-center border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] text-slate-500">
                <th className="w-[54px] py-2 font-medium" />
                {days.map((d) => (
                  <th key={d} className={`py-2 font-semibold ${d === today ? "text-brand-700 bg-brand-50" : ""}`}>{DAY_SHORT[d]}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {times.map((t) => (
                <tr key={t}>
                  <td className="py-1.5 pl-1.5 text-left align-top text-[10.5px] leading-tight text-slate-500 num whitespace-nowrap">{hm(t).replace(":00", "")}</td>
                  {days.map((d) => {
                    const here = slots.filter((s) => s.day === d && s.start_min === t);
                    return (
                      <td key={d} className={`p-0.5 align-top ${d === today ? "bg-brand-50/50" : ""}`}>
                        {here.map((s) => {
                          const c = colorOf(s);
                          return (
                            <div key={s.id} className={`rounded-md px-1 py-1 ${c.bg} border-l-2 ${c.bar.replace("bg-", "border-")}`}>
                              <div className={`text-[11px] font-bold leading-tight ${c.text}`}>{s.label}</div>
                              <div className={`text-[9.5px] leading-tight truncate ${s.kind === "Other" ? "font-semibold text-red-600" : "text-slate-500"}`}>
                                {s.kind === "Other" ? "Other" : s.venue || s.kind}
                              </div>
                            </div>
                          );
                        })}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-3 py-1.5 border-t border-slate-200 text-[11px] text-slate-500">{slots.length} sessions · {hours % 1 ? hours.toFixed(1) : hours} h a week</div>
        </div>
      ) : (
        <div className="card px-3.5 py-3 text-[13px] text-slate-500">No timetable yet. <Link href="/admin/timetable" className="text-brand-700 font-medium">Add sessions</Link></div>
      )}
    </section>
  );
}
