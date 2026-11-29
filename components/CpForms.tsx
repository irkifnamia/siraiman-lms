"use client";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { useActionState, useState } from "react";
import { Check, Hand, Loader2, Plus, X } from "lucide-react";
import { requestCp } from "@/app/actions/student";
import { keyInCp, reviewCp } from "@/app/actions/admin";

const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const Msg = ({ s, p }: { s: any; p: boolean }) => (<>
  {s?.error && <span className="text-[12px] text-rose-600">{s.error}</span>}
  {s?.ok && !p && <span className="text-[12px] text-emerald-700">{s.ok} ✓</span>}
</>);

/** Student: ask for CP after taking part in class. */
export function CpRequestForm() {
  const [state, action, pending] = useActionState(safe(requestCp), null as any);
  return (
    <form key={state?.ok ? state.at : "f"} onSubmit={keep(action)} className="space-y-3">
      <label className="block"><span className="label">Class date</span><input name="class_date" type="date" defaultValue={today()} max={today()} required className="input" /></label>
      <label className="block"><span className="label">What did you do?</span>
        <textarea name="reason" rows={2} required placeholder="e.g. Answered Q3 on the board in the Chapter 4 tutorial" className="input" /></label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="btn-primary h-10">{pending ? <Loader2 size={15} className="animate-spin" /> : <Hand size={15} />} Request CP</button>
        <Msg s={state} p={pending} />
      </div>
    </form>
  );
}

const PRESETS = [5, 10, 20];

/** Lecturer: approve (with points) or reject one request. */
export function CpReview({ id }: { id: number }) {
  const [state, action, pending] = useActionState(safe(reviewCp), null as any);
  const [pts, setPts] = useState(10);
  return (
    <form onSubmit={keep(action)} className="space-y-2 pt-1">
      <input type="hidden" name="id" value={id} />
      <div className="flex items-center gap-1.5">
        {PRESETS.map((p) => <button key={p} type="button" onClick={() => setPts(p)} className={`h-8 px-2.5 rounded-lg text-[12.5px] font-semibold border ${pts === p ? "bg-brand-600 border-brand-600 text-white" : "border-slate-200 text-slate-600"}`}>+{p}</button>)}
        <input name="points" type="number" min={1} max={100} value={pts} onChange={(e) => setPts(Number(e.target.value))} className="input h-8 w-16 text-center num" aria-label="Points" />
      </div>
      <input name="remark" placeholder="Note to student (optional)" className="input h-9 text-[12.5px]" />
      <div className="flex flex-wrap items-center gap-2">
        <button name="status" value="approved" disabled={pending} className="h-8 px-3 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-1 bg-emerald-600 text-white"><Check size={14} /> Approve +{pts || 0}</button>
        <button name="status" value="rejected" disabled={pending} className="h-8 px-3 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-1 border border-rose-200 text-rose-600"><X size={14} /> Reject</button>
        {pending && <Loader2 size={14} className="animate-spin text-slate-400" />}
        <Msg s={state} p={pending} />
      </div>
    </form>
  );
}

type Stu = { id: number; nickname: string; matric: string; class_code: string };

/** Lecturer: add or deduct CP for one or many students. */
export function CpKeyIn({ students, classes }: { students: Stu[]; classes: string[] }) {
  const [state, action, pending] = useActionState(safe(keyInCp), null as any);
  const [cls, setCls] = useState(classes[0] ?? "");
  const [on, setOn] = useState<Set<number>>(new Set());
  const [pts, setPts] = useState(10);
  const [q, setQ] = useState("");
  const list = students.filter((s) => (q ? `${s.nickname} ${s.matric}`.toLowerCase().includes(q.toLowerCase()) : s.class_code === cls));
  const flip = (id: number) => setOn((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const chip = (a: boolean) => `px-3 h-7 rounded-full text-[12px] border ${a ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;
  return (
    <form onSubmit={keep(action)} className="space-y-3">
      {[...on].map((id) => <input key={id} type="hidden" name="sid" value={id} />)}
      <div>
        <span className="label">Points</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {[5, 10, 20, -10, -20].map((p) => <button key={p} type="button" onClick={() => setPts(p)} className={`h-8 px-2.5 rounded-lg text-[12.5px] font-semibold border ${pts === p ? (p > 0 ? "bg-brand-600 border-brand-600 text-white" : "bg-rose-600 border-rose-600 text-white") : "border-slate-200 text-slate-600"}`}>{p > 0 ? `+${p}` : `−${-p}`}</button>)}
          <input name="points" type="number" min={-100} max={100} value={pts} onChange={(e) => setPts(Number(e.target.value))} className="input h-8 w-20 text-center num" aria-label="Points" />
        </div>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label><span className="label">Reason</span><input name="reason" required placeholder="e.g. Best group presentation" className="input" /></label>
        <label><span className="label">Date</span><input name="class_date" type="date" defaultValue={today()} className="input w-36" /></label>
      </div>
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="label mb-0">Students · {on.size} ticked</span>
          <span className="flex gap-3 text-[12px] font-medium text-brand-700">
            <button type="button" onClick={() => setOn(new Set([...on, ...list.map((s) => s.id)]))}>Tick all shown</button>
            <button type="button" onClick={() => setOn(new Set())}>Clear</button>
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {classes.map((c) => <button key={c} type="button" onClick={() => { setCls(c); setQ(""); }} className={chip(!q && c === cls)}>{c}</button>)}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="input h-7 w-28 text-[12px]" />
        </div>
        <ul className="card divide-y divide-slate-100 max-h-80 overflow-y-auto">
          {list.map((s) => (
            <li key={s.id}><label className="flex items-center gap-2.5 px-3 py-2 text-[13px]">
              <input type="checkbox" checked={on.has(s.id)} onChange={() => flip(s.id)} className="accent-brand-600 size-4" />
              <span className="flex-1 truncate">{s.nickname}</span><span className="text-[11px] text-slate-400">{q ? s.class_code : s.matric}</span>
            </label></li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending || !on.size || !pts} className="btn-primary h-10">{pending ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} {pts > 0 ? `Add +${pts}` : `Deduct ${pts}`} to {on.size}</button>
        <Msg s={state} p={pending} />
      </div>
    </form>
  );
}
