"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { FileText, Loader2, Play, Plus, Save, X } from "lucide-react";
import { safe } from "@/lib/safeAction";
import { keep } from "@/lib/keepForm";
import { createRoom, savePuzzle, saveQuestion } from "@/app/actions/arena";
import { MathText } from "@/components/MathText";

const L = ["A", "B", "C", "D"];

/** Lecturer: pick a class and chapter, then open the projector screen. */
type Counts = Record<string, number>;
export function ArenaStart({ classes, quiz, bridge }: { classes: string[]; quiz: Counts; bridge: Counts }) {
  const [state, action, pending] = useActionState(safe(createRoom), null as any);
  const [mode, setMode] = useState<"quiz" | "bridge" | "tug">("quiz");
  const [chapter, setChapter] = useState("");
  const counts = mode === "bridge" ? bridge : quiz;
  const chapters = Object.keys(counts);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const avail = chapter ? counts[chapter] || 0 : total;
  const tile = (on: boolean) => `flex-1 rounded-xl border-2 p-3 text-left transition-colors ${on ? "border-brand-600 bg-brand-50" : "border-slate-200 bg-white"}`;
  return (
    <form onSubmit={keep(action)} className="card p-4 space-y-3">
      <input type="hidden" name="mode" value={mode} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button type="button" onClick={() => { setMode("quiz"); setChapter(""); }} className={tile(mode === "quiz")}>
          <div className="font-semibold text-ink text-[14px]">⚡ Quiz</div>
          <div className="text-[11.5px] text-slate-500">Everyone answers on their own · speed scoring</div>
        </button>
        <button type="button" onClick={() => { setMode("tug"); setChapter(""); }} className={tile(mode === "tug")}>
          <div className="font-semibold text-ink text-[14px]">🪢 Tarik Tali</div>
          <div className="text-[11.5px] text-slate-500">Half class vs half class · every answer pulls</div>
        </button>
        <button type="button" onClick={() => { setMode("bridge"); setChapter(""); }} className={tile(mode === "bridge")}>
          <div className="font-semibold text-ink text-[14px]">🌉 Bridge Builder</div>
          <div className="text-[11.5px] text-slate-500">Teams race · steps split across phones</div>
        </button>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="block"><span className="label">Class</span>
          <select name="class_code" className="input" defaultValue={classes[0]}>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="block"><span className="label">Chapter</span>
          <select name="chapter" className="input" value={chapter} onChange={(e) => setChapter(e.target.value)}>
            <option value="">All chapters ({total}{mode === "bridge" ? " bridges" : ""})</option>
            {chapters.map((c) => <option key={c} value={c}>{c} ({counts[c] || 0})</option>)}
          </select></label>
        {mode !== "bridge" ? (
          <label className="block"><span className="label">Questions</span>
            <input name="count" type="number" min={1} max={50} defaultValue={Math.min(10, Math.max(1, avail))} key={avail} className="input num" /></label>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="label">Bridges to win</span>
              <input name="target" type="number" min={1} max={10} defaultValue={Math.min(3, Math.max(1, avail))} key={avail} className="input num" /></label>
            <label className="block"><span className="label">Teams</span>
              <select name="teams" defaultValue={4} className="input">{[2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
          </div>
        )}
      </div>
      <label className="flex items-center gap-2 text-[13px] text-slate-600"><input type="checkbox" name="shuffle" defaultChecked className="accent-brand-600" /> Random order{mode === "bridge" ? " (every team gets the same bridges in the same order)" : ""}</label>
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
        <button name="status" value="approved" disabled={pending} className="btn-primary h-10">{pending ? <Loader2 size={15} className="animate-spin" /> : q ? <Save size={15} /> : <Plus size={15} />} {q ? "Save & approve" : "Add question"}</button>
        <button name="status" value="draft" disabled={pending} className="btn-outline h-10"><FileText size={15} /> Save as draft</button>
        {q && <Link href="/admin/arena?tab=bank" className="btn-ghost h-10"><X size={15} /> Cancel</Link>}
        {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
        {state?.ok && !pending && <span className="text-[12px] text-emerald-700">{state.ok} ✓</span>}
      </div>
    </form>
  );
}

type P = { id: number; chapter: string; problem: string; steps: string[]; wrongs: string[] };

/** Lecturer: add or edit a Bridge Builder bridge, with a preview of the cards. */
export function PuzzleForm({ p, chapters }: { p?: P; chapters: string[] }) {
  const [state, action, pending] = useActionState(safe(savePuzzle), null as any);
  const [problem, setProblem] = useState(p?.problem ?? "");
  const [steps, setSteps] = useState((p?.steps ?? []).join("\n"));
  const [wrongs, setWrongs] = useState((p?.wrongs ?? []).join("\n"));
  useEffect(() => { if (state?.saved) { setProblem(""); setSteps(""); setWrongs(""); } }, [state?.at, state?.saved]);
  const ls = (x: string) => x.split("\n").map((y) => y.trim()).filter(Boolean);
  return (
    <form onSubmit={keep(action)} className="card p-4 space-y-3">
      {p && <input type="hidden" name="id" value={p.id} />}
      <label className="block"><span className="label">Chapter</span>
        <input name="chapter" list="bridge-chapters" defaultValue={p?.chapter ?? ""} required placeholder="e.g. 2. Integration" className="input" />
        <datalist id="bridge-chapters">{chapters.map((c) => <option key={c} value={c} />)}</datalist></label>
      <label className="block"><span className="label">Problem · use $...$ for math</span>
        <textarea name="problem" rows={2} required value={problem} onChange={(e) => setProblem(e.target.value)} className="input h-auto py-2" placeholder="Find $\int x(x^2+3)^4\,dx$." /></label>
      <div className="grid md:grid-cols-2 gap-3">
        <label className="block"><span className="label">Working steps, in order · one per line · aim for 6–7</span>
          <textarea name="steps" rows={6} value={steps} onChange={(e) => setSteps(e.target.value)} className="input h-auto py-2 font-mono text-[12px]" placeholder={"Let $u = x^2+3$\n..."} /></label>
        <label className="block"><span className="label">Wrong steps (common mistakes) · one per line · aim for 6–7</span>
          <textarea name="wrongs" rows={6} value={wrongs} onChange={(e) => setWrongs(e.target.value)} className="input h-auto py-2 font-mono text-[12px]" placeholder="$= \frac{u^5}{5} + C$" /></label>
      </div>
      {(problem || steps) && (
        <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-[13.5px] space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Preview</div>
          <MathText text={problem} />
          <ol className="space-y-1">{ls(steps).map((x, i) => <li key={i} className="text-emerald-800"><b className="num">{i + 1}.</b> <MathText text={x} /></li>)}</ol>
          {ls(wrongs).length > 0 && <ul className="space-y-1">{ls(wrongs).map((x, i) => <li key={i} className="text-rose-700">✗ <MathText text={x} /></li>)}</ul>}
          <p className={`text-[11.5px] ${ls(steps).length + ls(wrongs).length >= 12 ? "text-emerald-700" : "text-amber-700"}`}>
            {ls(steps).length + ls(wrongs).length} cards, shared across the team&apos;s phones. {ls(steps).length + ls(wrongs).length >= 12 ? "✓ Enough for 2 cards each in a team of 6." : "Aim for 12–14 cards so a team of 6 gets at least 2 each: add steps or wrong steps."}
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button name="status" value="approved" disabled={pending} className="btn-primary h-10">{pending ? <Loader2 size={15} className="animate-spin" /> : p ? <Save size={15} /> : <Plus size={15} />} {p ? "Save & approve" : "Add bridge"}</button>
        <button name="status" value="draft" disabled={pending} className="btn-outline h-10"><FileText size={15} /> Save as draft</button>
        {p && <Link href="/admin/arena?tab=bridges" className="btn-ghost h-10"><X size={15} /> Cancel</Link>}
        {state?.error && <span className="text-[12px] text-rose-600">{state.error}</span>}
        {state?.ok && !pending && <span className="text-[12px] text-emerald-700">{state.ok} ✓</span>}
      </div>
    </form>
  );
}
