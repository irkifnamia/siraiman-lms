import { Trophy } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { CP, CP2, cpBoard, cpHistory, sign } from "@/lib/cp";
import { fmtDate } from "@/lib/format";
import { Badge, PageHeader, Section } from "@/components/ui";
import { CpRequestForm } from "@/components/CpForms";
import { ConfirmButton } from "@/components/Confirm";
import { withdrawCp } from "@/app/actions/student";
import { BRAND } from "@/lib/brand";

const SRC: Record<string, string> = { task: "Task", assessment: "Assessment", request: "Class involvement", manual: BRAND.teacher };

export default async function ClassPoints() {
  const s = await requireStudent();
  const [board, hist] = await Promise.all([cpBoard(s.cls!), cpHistory(s.sid)]);
  const me = board.find((r: any) => r.id === s.sid);
  const top = board.slice(0, 5);
  const pending = hist.filter((h: any) => h.status === "pending");
  const lines = hist.filter((h: any) => h.status !== "pending" && h.status !== "rejected");
  const rejected = hist.filter((h: any) => h.status === "rejected");
  const pts = (n: number) => <span className={`num font-bold ${n > 0 ? "text-emerald-700" : n < 0 ? "text-rose-600" : "text-slate-400"}`}>{sign(n)}</span>;
  return (
    <>
      <PageHeader title="Class points" />
      <section className="graph-teal rounded-2xl text-white p-5 mb-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[12px] text-brand-100">Your class points</p>
            <div className="text-[40px] font-bold leading-none num mt-1">{me?.total ?? 0}</div>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1.5 justify-end text-[22px] font-bold num"><Trophy size={18} className="text-marigold" /> #{me?.rank ?? "–"}</div>
            <p className="text-[12px] text-brand-100">of {me?.of ?? board.length} in {s.cls}</p>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-1.5 mt-4 text-[11px] text-brand-100">
          <div className="rounded-lg bg-white/10 px-2 py-2"><b className="block text-white text-[15px] num">{sign(me?.auto_assess ?? 0)}</b>Assessments</div>
          <div className="rounded-lg bg-white/10 px-2 py-2"><b className="block text-white text-[15px] num">{sign(me?.auto_task ?? 0)}</b>Tasks</div>
          <div className="rounded-lg bg-white/10 px-2 py-2"><b className="block text-white text-[15px] num">{sign(me?.involve ?? 0)}</b>Class</div>
          <div className="rounded-lg bg-white/10 px-2 py-2"><b className="block text-white text-[15px] num">{sign(me?.manual ?? 0)}</b>From {BRAND.teacher}</div>
        </div>
      </section>

      <Section title="How to earn points">
        <ul className="card divide-y divide-slate-100 text-[12.5px]">
          <li className="flex justify-between px-3.5 py-2"><span>Among the first {CP.earlyN} in your class to submit a task or assessment</span>{pts(CP.early)}</li>
          <li className="flex justify-between px-3.5 py-2"><span>Late, up to {CP2.closeMin} minutes after the deadline (then submission closes)</span>{pts(CP.late)}</li>
          <li className="flex justify-between px-3.5 py-2"><span>No submission</span>{pts(CP2.none)}</li>
          <li className="flex justify-between px-3.5 py-2"><span>Taking part in class (request below)</span><span className="text-slate-500">{BRAND.teacher} decides</span></li>
        </ul>
        <p className="text-[11.5px] text-slate-500 mt-1.5">Resubmitting a task moves you to the back of the queue. Tasks before Mini Task 2 kept the old rules (late up to 1 day {CP.late}, no submission {CP.none}).</p>
      </Section>

      <Section title="Request points for class involvement">
        <div className="card p-4"><CpRequestForm /></div>
        {pending.length > 0 && (
          <div className="card divide-y divide-slate-100 mt-2">
            {pending.map((h: any) => (
              <div key={h.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <div className="min-w-0 flex-1"><div className="text-[13px] truncate">{h.title}</div><div className="text-[11px] text-slate-400">{fmtDate(h.at)}</div></div>
                <Badge tone="amber">Waiting</Badge>
                <form action={withdrawCp}><input type="hidden" name="id" value={h.id} /><ConfirmButton message="Withdraw this request?" className="text-[12px] text-slate-400">Withdraw</ConfirmButton></form>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title={`Top 5 · ${s.cls}`}>
        <ol className="card divide-y divide-slate-100">
          {top.map((r: any) => (
            <li key={r.id} className={`flex items-center gap-3 px-3.5 py-2 text-[13px] ${r.id === s.sid ? "bg-brand-50" : ""}`}>
              <span className="w-6 num font-bold text-slate-400">{r.rank}</span><span className="flex-1 truncate">{r.nickname}{r.id === s.sid && " (you)"}</span><b className="num">{r.total}</b>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="History">
        {lines.length ? (
          <div className="card divide-y divide-slate-100">
            {lines.map((h: any, i: number) => (
              <div key={i} className="flex items-center gap-3 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] truncate">{h.title}</div>
                  <div className="text-[11px] text-slate-400">{h.src === "task" || h.src === "assessment" ? `${SRC[h.cat === "assessment" ? "assessment" : h.src]} · ${h.why}` : h.why}{h.at && ` · ${fmtDate(h.at)}`}</div>
                  {h.remark && <div className="text-[11.5px] text-slate-500 mt-0.5">{BRAND.teacher}: {h.remark}</div>}
                </div>
                {pts(h.points)}
              </div>
            ))}
          </div>
        ) : <p className="text-[12.5px] text-slate-500">No points yet.</p>}
        {rejected.length > 0 && <p className="text-[11.5px] text-slate-400 mt-2">{rejected.length} request{rejected.length > 1 ? "s" : ""} not approved{rejected[0].remark ? ` — “${rejected[0].remark}”` : ""}.</p>}
      </Section>
    </>
  );
}
