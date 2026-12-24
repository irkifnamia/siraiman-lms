"use client";
import { useState } from "react";
import { Ban, Loader2, Wrench, X } from "lucide-react";
import { MathText } from "@/components/MathText";
import { OPT_COLORS } from "@/lib/arenaUi";

const L = ["A", "B", "C", "D"];

/**
 * "Fix answer" on a Class Clash projector screen: when the answer key turns out to be wrong, the lecturer picks the
 * right option or cancels the question, and the server marks that question again for everyone.
 * `run` sends the fix (answer = option index, null = cancel) and returns the server's reply.
 */
export function FixAnswer({ options, answer, bank, fixed, what = "this question", note, cpGiven, run, busy, compact, scored = true }: {
  options: string[];
  answer: number | null; // the answer that counts now (null = cancelled)
  bank?: number | null; // the Quiz bank's answer, to say when the game differs from it
  fixed?: "answer" | "cancel" | null | boolean;
  what?: string;
  note?: string; // what follows from a fix in this game
  cpGiven?: boolean;
  run: (answer: number | null, bank: boolean) => Promise<any>;
  busy: boolean;
  compact?: boolean;
  scored?: boolean; // false in a Showdown or duel, where answers carry no points
}) {
  const [open, setOpen] = useState(false);
  const [saveBank, setSaveBank] = useState(true);
  const [msg, setMsg] = useState("");

  const go = async (a: number | null) => {
    const line = a === null
      ? `Cancel ${what}? Nobody gets points for it.`
      : `Mark ${what} again with ${L[a]} as the right answer?`;
    if (!confirm(`${line}${cpGiven ? "\n\nClass points were already given for this game, so they won't change. Adjust them by hand on the CP page if needed." : ""}`)) return;
    const d = await run(a, saveBank);
    if (d?.ok) { setMsg(a === null ? "Question cancelled. Points worked out again ✓" : `Marked again with ${L[a]} ✓`); setOpen(false); }
  };

  if (!open)
    return (
      <span className="inline-flex items-center gap-2">
        {fixed && <span className="text-[12px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">{fixed === "cancel" ? "Cancelled" : "Answer fixed"}</span>}
        {msg && <span className="text-[12px] text-emerald-700">{msg}</span>}
        <button onClick={() => { setOpen(true); setMsg(""); }} disabled={busy} className={`btn-outline ${compact ? "h-8 px-2.5 text-[12px]" : "h-11 px-4"}`} title="The answer key is wrong? Pick the right answer or cancel the question.">
          <Wrench size={compact ? 13 : 15} /> Fix answer
        </button>
      </span>
    );

  return (
    <div className="card p-3.5 space-y-2.5 text-left w-full max-w-xl border-amber-300 bg-amber-50/60">
      <div className="flex items-center gap-2">
        <Wrench size={16} className="text-amber-700" />
        <b className="text-ink text-[14px] flex-1">Which answer is right?</b>
        <button onClick={() => setOpen(false)} className="btn-ghost h-8 px-2" title="Close"><X size={15} /></button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o, i) => (
          <button key={i} onClick={() => go(i)} disabled={busy} style={{ background: OPT_COLORS[i] }}
            className={`rounded-lg text-white text-left px-2.5 py-2 text-[13px] font-semibold flex items-center gap-2 disabled:opacity-50 ${answer === i ? "ring-4 ring-emerald-300" : ""}`}>
            <span className="grid place-items-center rounded bg-white/25 size-6 shrink-0">{L[i]}</span>
            <span className="truncate flex-1"><MathText text={o} /></span>
            {answer === i && <span className="text-[10.5px] bg-white/25 rounded px-1">now</span>}
          </button>
        ))}
      </div>
      <button onClick={() => go(null)} disabled={busy || answer === null} className="btn-outline w-full h-9 text-rose-700 border-rose-300">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Ban size={14} />} Cancel this question (no points for anyone)
      </button>
      <label className="flex items-start gap-2 text-[12.5px] text-slate-600">
        <input type="checkbox" checked={saveBank} onChange={(e) => setSaveBank(e.target.checked)} className="mt-0.5" />
        <span>Also fix it in the Quiz bank, so it's right next time (a cancelled question goes back to <b>Waiting review</b>).</span>
      </label>
      <p className="text-[11.5px] text-slate-500">
        {scored ? `Everyone's answer to ${what} is marked again, with the same speed points they earned.` : `The answers to ${what} are marked again.`}{note ? ` ${note}` : ""}
        {bank !== undefined && bank !== null && answer !== bank ? ` The Quiz bank says ${L[bank]}.` : ""}
        {cpGiven ? " Class points were already given, so they won't change." : ""}
      </p>
    </div>
  );
}
