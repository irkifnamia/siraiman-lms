"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, FileCheck2, Loader2, Send } from "lucide-react";

type Kind = "mark" | "annotated" | "scheme";
const LABEL: Record<Kind, string> = { mark: "Return mark", annotated: "Return annotated", scheme: "Return scheme" };
const WHAT: Record<Kind, string> = {
  mark: "see their mark and feedback",
  annotated: "see your annotated copy beside their own file",
  scheme: "open the marking scheme",
};

/**
 * Selection bar on the task page: tick students in the list (checkboxes with class "ret-sel"),
 * then apply one of the three returns. Annotated copies are built one student at a time.
 */
export function ReturnBar({ aid, hasScheme }: { aid: number; hasScheme: boolean }) {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>("input.ret-sel"));
  const picked = () => boxes().filter((b) => b.checked);

  useEffect(() => {
    const on = (e: Event) => { if ((e.target as HTMLElement)?.classList?.contains("ret-sel")) setCount(picked().length); };
    document.addEventListener("change", on);
    return () => document.removeEventListener("change", on);
  }, []);

  const toggleAll = () => {
    const all = boxes(), on = !all.every((b) => b.checked);
    all.forEach((b) => (b.checked = on));
    setCount(on ? all.length : 0);
  };

  async function run(kind: Kind) {
    const sel = picked().map((b) => ({ id: Number(b.value), name: b.dataset.name || "" }));
    if (!sel.length) return;
    const drafts = kind === "mark" ? picked().filter((b) => b.dataset.draft).length : 0;
    if (!confirm(`${LABEL[kind]} for ${sel.length} student${sel.length === 1 ? "" : "s"}? They will ${WHAT[kind]}.${drafts ? `\n\n${drafts} of them are Claude drafts you haven't checked yet.` : ""}`)) return;
    setMsg(null);
    const skipped: string[] = [];
    let done = 0;
    const post = (body: object) => fetch(`/api/return/${aid}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ...body }) })
      .then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, j: { error: "Network error" } }));
    const take = (r: { ok: boolean; j: any }, who?: string) => {
      if (!r.ok) { skipped.push(`${who || "Some"}: ${r.j.error || "failed"}`); return; }
      done += r.j.done || 0;
      for (const s of r.j.skipped || []) skipped.push(`${s.name}: ${s.why}`);
    };
    if (kind === "annotated") {
      let i = 0;
      const worker = async () => {
        while (i < sel.length) {
          const s = sel[i++];
          setBusy(`Building annotated copies… ${Math.min(i, sel.length)}/${sel.length}`);
          take(await post({ studentId: s.id }), s.name);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    } else {
      setBusy(`${LABEL[kind]}…`);
      take(await post({ studentIds: sel.map((s) => s.id) }));
    }
    setBusy(null);
    setMsg(`${LABEL[kind]}: done for ${done}.${skipped.length ? ` Skipped ${skipped.length}: ${skipped.slice(0, 8).join("; ")}${skipped.length > 8 ? "; …" : ""}` : ""}`);
    boxes().forEach((b) => (b.checked = false));
    setCount(0);
    router.refresh();
  }

  const btn = "h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg text-[12px] font-medium border disabled:opacity-40";
  return (
    <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={toggleAll} className="btn-ghost h-8 px-2 text-[12px]">Select all shown</button>
        <span className="text-[12px] text-slate-500">{count} selected</span>
        <span className="flex-1" />
        <button type="button" disabled={!count || !!busy} onClick={() => run("mark")} className={`${btn} bg-brand-600 border-brand-600 text-white`}><Send size={13} />{LABEL.mark}</button>
        <button type="button" disabled={!count || !!busy} onClick={() => run("annotated")} className={`${btn} border-brand-200 text-brand-700 bg-brand-50`}><FileCheck2 size={13} />{LABEL.annotated}</button>
        <button type="button" disabled={!count || !!busy || !hasScheme} title={hasScheme ? "" : "Attach a marking scheme first (Edit → Marking scheme)"} onClick={() => run("scheme")} className={`${btn} border-slate-300 bg-white text-slate-700`}><ClipboardCheck size={13} />{LABEL.scheme}</button>
      </div>
      {busy && <p className="mt-1.5 text-[11.5px] text-slate-500 inline-flex items-center gap-1"><Loader2 size={12} className="animate-spin" />{busy}</p>}
      {msg && <p className="mt-1.5 text-[11.5px] text-slate-600">{msg}</p>}
    </div>
  );
}
