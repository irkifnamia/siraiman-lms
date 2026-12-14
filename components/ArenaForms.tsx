"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Loader2, Play, Plus, Save, X } from "lucide-react";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { createRoom, saveQuestion } from "@/app/actions/arena";
import { MathText } from "@/components/MathText";

const L = ["A", "B", "C", "D"];

/** Lecturer: pick a class and chapter, then open the projector screen. */
export function ArenaStart({ classes, chapters, counts }: { classes: string[]; chapters: string[]; counts: Record<string, number> }) {
  const [state, action, pending] = useActionState(safe(createRoom), null as any);
  const [chapter, setChapter] = useState("");
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const avail = chapter ? counts[chapter] || 0 : total;
  return (
    <form onSubmit={keep(action)} className="card p-4 space-y-3">
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="block"><span className="label">Class</span>
          <select name="class_code" className="input" defaultValue={classes[0]}>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="block"><span className="label">Chapter</span>
          <select name="chapter" className="input" value={chapter} onChange={(e) => setChapter(e.target.value)}>
            <option value="">All chapters ({total})</option>
            {chapters.map((c) => <option key={c} value={c}>{c} ({counts[c] || 0})</option>)}
          </select></label>
        <label className="block"><span className="label">Questions</span>
          <input name="count" type="number" min={1} max={50} defaultValue={Math.min(10, Math.max(1, avail))} key={avail} className="input num" /></label>
      </div>
      <label className="flex items-center gap-2 text-[13px] text-slate-600"><input type="checkbox" name="shuffle" defaultChecked className="accent-brand-600" /> Random order</label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending || !avail} className="btn-primary h-10 px-4">{pending ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Open projector screen</button>
        {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
      </div>
    </form>
  );
}

type Q = { id: number; chapter: string; question: string; options: string[]; answer: number; time_limit: number };

/** Lecturer: add or edit one multiple-choice question, with a live preview of the math. */
export function QuestionForm({ q, chapters }: { q?: Q; chapters: string[] }) {
  const [state, action, pending] = useActionState(safe(saveQuestion), null as any);
  const [text, setText] = useState(q?.question ?? "");
  const [opts, setOpts] = useState<string[]>(L.map((_, i) => q?.options[i] ?? ""));
  const [ans, setAns] = useState(q?.answer ?? 0);
  // After adding a new question, clear the form for the next one (keep the chapter).
  useEffect(() => { if (state?.saved) { setText(""); setOpts(["", "", "", ""]); setAns(0); } }, [state?.at, state?.saved]);
  return (
    <form onSubmit={keep(action)} className="card p-4 space-y-3">
      {q && <input type="hidden" name="id" value={q.id} />}
      <div className="grid sm:grid-cols-[1fr_8rem] gap-3">
        <label className="block"><span className="label">Chapter</span>
          <input name="chapter" list="arena-chapters" defaultValue={q?.chapter ?? ""} required placeholder="e.g. 2. Integration" className="input" />
          <datalist id="arena-chapters">{chapters.map((c) => <option key={c} value={c} />)}</datalist></label>
        <label className="block"><span className="label">Time (seconds)</span>
          <select name="time_limit" defaultValue={q?.time_limit ?? 20} className="input">{[10, 15, 20, 30, 45, 60, 90].map((t) => <option key={t}>{t}</option>)}</select></label>
      </div>
      <label className="block"><span className="label">Question · use $...$ for math, e.g. {"$\\int x^2\\,dx$"}</span>
        <textarea name="question" rows={3} required value={text} onChange={(e) => setText(e.target.value)} className="input h-auto py-2" placeholder="Find $\int_0^1 2x\,dx$." /></label>
      <div className="grid sm:grid-cols-2 gap-2">
        {L.map((l, i) => (
          <label key={l} className={`flex items-center gap-2 rounded-lg border px-2 ${ans === i ? "border-emerald-400 bg-emerald-50/60" : "border-slate-200"}`}>
            <input type="radio" name="answer" value={i} checked={ans === i} onChange={() => setAns(i)} className="accent-emerald-600" title="Correct answer" />
            <b className="text-[12px] text-slate-500 w-3">{l}</b>
            <input name={`opt${l}`} value={opts[i]} onChange={(e) => setOpts((o) => o.map((x, k) => (k === i ? e.target.value : x)))}
              placeholder={i < 2 ? `Option ${l}` : `Option ${l} (optional)`} className="flex-1 min-w-0 h-9 bg-transparent text-[13px] outline-none" />
          </label>
        ))}
      </div>
      <p className="text-[11.5px] text-slate-400">Tick the circle beside the correct answer.</p>
      {(text || opts.some(Boolean)) && (
        <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-[13.5px]">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">Preview</div>
          <MathText text={text} />
          <ul className="mt-2 grid sm:grid-cols-2 gap-1">
            {opts.map((o, i) => o && <li key={i} className={ans === i ? "text-emerald-700 font-semibold" : ""}>{L[i]}. <MathText text={o} /></li>)}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="btn-primary h-10">{pending ? <Loader2 size={15} className="animate-spin" /> : q ? <Save size={15} /> : <Plus size={15} />} {q ? "Save changes" : "Add question"}</button>
        {q && <Link href="/admin/arena?tab=bank" className="btn-ghost h-10"><X size={15} /> Cancel</Link>}
        {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
        {state?.ok && !pending && <span className="text-[12px] text-emerald-700">{state.ok} ✓</span>}
      </div>
    </form>
  );
}
