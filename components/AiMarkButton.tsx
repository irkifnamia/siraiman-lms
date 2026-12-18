"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, X } from "lucide-react";

/**
 * "Mark with Claude": fetches the unmarked submissions, then marks them one per request
 * (3 at a time) and shows progress. Results are drafts: nothing reaches students until Return.
 */
export function AiMarkButton({ aid, state, pending }: {
  aid: number;
  state: "ready" | "no-key" | "no-scheme" | "before-due";
  pending: number; // unmarked submissions with a file
}) {
  const router = useRouter();
  const [run, setRun] = useState<{ total: number; done: number; ok: number; errors: string[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stop = useRef(false);

  const reason = {
    "no-key": "Mark with Claude is off until ANTHROPIC_API_KEY is added in Vercel (see Guide → Tasks, marking and grades).",
    "no-scheme": "Attach a marking scheme to this task (Edit → Marking scheme) to use Mark with Claude.",
    "before-due": "Mark with Claude opens after the deadline.",
    ready: "",
  }[state];

  async function start() {
    setMsg(null);
    if (!confirm(`Claude will draft a mark and feedback for ${pending} unmarked submission${pending === 1 ? "" : "s"}, using your marking scheme. Students see nothing until you press Return. Each submission uses a small amount of your Anthropic credit.\n\nStart now?`)) return;
    setBusy(true); stop.current = false;
    const r = await fetch(`/api/ai-mark/${aid}`).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : { error: "Network error. Check your connection." };
    if (!r || !r.ok) { setMsg(j.error || "Couldn't start."); setBusy(false); return; }
    const ids: number[] = j.ids || [];
    if (!ids.length) { setMsg("Nothing to mark: every submission already has a mark."); setBusy(false); return; }
    const st = { total: ids.length, done: 0, ok: 0, errors: [] as string[] };
    setRun({ ...st });
    let next = 0;
    const worker = async () => {
      while (!stop.current && next < ids.length) {
        const id = ids[next++];
        const res = await fetch(`/api/ai-mark/${aid}`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subId: id }),
        }).catch(() => null);
        const out = res ? await res.json().catch(() => ({ ok: false, error: "Server error" })) : { ok: false, error: "Network error" };
        st.done++;
        if (out.ok) st.ok++; else st.errors.push(out.error || "Couldn't mark");
        setRun({ ...st, errors: [...st.errors] });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    await fetch(`/api/ai-mark/${aid}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ last: true }) }).catch(() => null);
    setBusy(false);
    router.refresh();
  }

  if (state !== "ready") return <p className="text-[11.5px] text-slate-400 mb-3 flex items-start gap-1.5"><Sparkles size={13} className="mt-0.5 shrink-0" />{reason}</p>;

  const failed = run ? run.errors.length : 0;
  return (
    <div className="card p-3 mb-3 border-violet-200 bg-violet-50/50">
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={start} disabled={busy || pending === 0} className="btn-primary h-8 px-3 text-[12.5px] bg-violet-600 hover:bg-violet-700 border-violet-600 disabled:opacity-50">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Mark with Claude
        </button>
        <span className="text-[12px] text-slate-600 flex-1 min-w-0">
          {busy && run ? `Marking ${run.done} of ${run.total}… keep this page open.`
            : run ? `Done: ${run.ok} drafted${failed ? `, ${failed} couldn't be marked` : ""}. Check each Claude draft, then Return.`
            : pending ? `${pending} unmarked submission${pending === 1 ? "" : "s"}. Claude drafts the marks; you check them before Return.`
            : "Every submission has a mark."}
        </span>
        {busy && <button onClick={() => { stop.current = true; }} className="btn-ghost h-7 px-2 text-[12px]"><X size={13} /> Stop</button>}
      </div>
      {run && busy && <div className="h-1.5 rounded-full bg-violet-100 mt-2 overflow-hidden"><div className="h-full bg-violet-500 transition-all" style={{ width: `${(run.done / run.total) * 100}%` }} /></div>}
      {!busy && failed > 0 && (
        <ul className="mt-2 text-[11.5px] text-rose-600 list-disc pl-4">
          {[...new Set(run!.errors)].slice(0, 4).map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      {msg && <p className="mt-2 text-[12px] text-rose-600">{msg}</p>}
    </div>
  );
}
