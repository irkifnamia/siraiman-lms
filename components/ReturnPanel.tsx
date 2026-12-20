"use client";
import { createContext, useContext, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RefreshCw, Send, X } from "lucide-react";
import { RET_KINDS, RET_LABEL, selectable, type RetItem, type RetKind } from "@/lib/returnState";

type Sel = Record<RetKind, Set<number>>;
type Ctx = {
  items: Map<number, RetItem>;
  sel: Sel;
  update: boolean;
  toggle: (kind: RetKind, id: number) => void;
  setMany: (kind: RetKind, ids: number[], on: boolean) => void;
};
const C = createContext<Ctx | null>(null);
const empty = (): Sel => ({ mark: new Set(), annotated: new Set(), scheme: new Set() });
const fmt = (at: string | null) => (at ? new Date(at).toLocaleString("en-MY", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");

/**
 * Mark & return on the task page: every student row has three tick boxes (Mark, Annotated, Scheme).
 * Tick per student, per class column or for everyone shown, then one Return button applies them all.
 * Boxes already returned show a green tick and are locked; Update mode unlocks Mark and Annotated to send them again.
 */
export function ReturnProvider({ aid, items, children }: { aid: number; items: RetItem[]; children: React.ReactNode }) {
  const router = useRouter();
  const [sel, setSel] = useState<Sel>(empty);
  const [update, setUpdate] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const map = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const edit = (kind: RetKind, fn: (s: Set<number>) => void) =>
    setSel((p) => { const s = new Set(p[kind]); fn(s); return { ...p, [kind]: s }; });
  const ctx: Ctx = {
    items: map, sel, update,
    toggle: (kind, id) => edit(kind, (s) => (s.has(id) ? s.delete(id) : s.add(id))),
    setMany: (kind, ids, on) => edit(kind, (s) => ids.forEach((id) => (on ? s.add(id) : s.delete(id)))),
  };

  // Drop ticks that stop being allowed (Update mode switched off, or the list changed after a return).
  const live = (kind: RetKind) => [...sel[kind]].filter((id) => { const it = map.get(id); return it && selectable(it.cells[kind], kind, update); });
  const counts = Object.fromEntries(RET_KINDS.map((k) => [k, live(k).length])) as Record<RetKind, number>;
  const total = counts.mark + counts.annotated + counts.scheme;
  const students = new Set(RET_KINDS.flatMap(live)).size;
  const shown = (kind: RetKind) => items.filter((i) => selectable(i.cells[kind], kind, update)).map((i) => i.id);
  const allOn = (kind: RetKind) => { const ids = shown(kind); return ids.length > 0 && ids.every((id) => sel[kind].has(id)); };

  async function go() {
    const ids = Object.fromEntries(RET_KINDS.map((k) => [k, live(k)])) as Record<RetKind, number[]>;
    const updates = (k: RetKind) => ids[k].filter((id) => map.get(id)!.cells[k].done).length;
    const drafts = ids.mark.filter((id) => map.get(id)!.draft).length;
    const line = (k: RetKind, word: string) => ids[k].length ? `\n• ${ids[k].length} ${word}${updates(k) ? ` (${updates(k)} sent again as updates)` : ""}` : "";
    if (!confirm(`Return to ${students} student${students === 1 ? "" : "s"}:${line("mark", "marks and feedback")}${line("annotated", "annotated copies")}${line("scheme", "marking schemes")}${drafts ? `\n\n${drafts} of the marks are Claude drafts you haven't checked yet.` : ""}`)) return;
    setMsg(null);
    const skipped: string[] = [];
    const done: Record<RetKind, number> = { mark: 0, annotated: 0, scheme: 0 };
    const post = (kind: RetKind, body: object) => fetch(`/api/return/${aid}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ...body }) })
      .then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, j: { error: "Network error" } }));
    const take = (kind: RetKind, r: { ok: boolean; j: any }, who?: string) => {
      if (!r.ok) { skipped.push(`${who || RET_LABEL[kind]}: ${r.j.error || "failed"}`); return; }
      done[kind] += r.j.done || 0;
      for (const s of r.j.skipped || []) skipped.push(`${s.name} (${RET_LABEL[kind].toLowerCase()}): ${s.why}`);
    };
    for (const kind of ["mark", "scheme"] as RetKind[]) {
      if (!ids[kind].length) continue;
      setBusy(`Returning ${RET_LABEL[kind].toLowerCase()}s…`);
      take(kind, await post(kind, { studentIds: ids[kind] }));
    }
    if (ids.annotated.length) {
      let i = 0;
      const worker = async () => {
        while (i < ids.annotated.length) {
          const id = ids.annotated[i++];
          setBusy(`Building annotated copies… ${Math.min(i, ids.annotated.length)}/${ids.annotated.length}`);
          take("annotated", await post("annotated", { studentId: id }), map.get(id)?.name);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    }
    setBusy(null);
    const got = RET_KINDS.filter((k) => ids[k].length).map((k) => `${done[k]} ${RET_LABEL[k].toLowerCase()}`).join(", ");
    setMsg(`Returned: ${got}.${skipped.length ? ` Skipped ${skipped.length}: ${skipped.slice(0, 8).join("; ")}${skipped.length > 8 ? "; …" : ""}` : ""}`);
    setSel(empty());
    setUpdate(false);
    router.refresh();
  }

  const pill = (on: boolean) => `h-7 px-2.5 inline-flex items-center gap-1 rounded-full text-[12px] border font-medium ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-300 text-slate-700 hover:border-brand-300"}`;
  return (
    <C.Provider value={ctx}>
      {children}
      <div className="sticky bottom-3 z-20 mt-2 rounded-xl border border-brand-200 bg-white/95 backdrop-blur px-3 py-2 shadow-[0_4px_16px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-slate-500 mr-0.5">Tick all shown:</span>
          {RET_KINDS.map((k) => (
            <button key={k} type="button" disabled={!shown(k).length || !!busy} onClick={() => ctx.setMany(k, shown(k), !allOn(k))} className={`${pill(allOn(k))} disabled:opacity-40`}>
              {allOn(k) && <Check size={12} />}{RET_LABEL[k]}
            </button>
          ))}
          {total > 0 && <button type="button" onClick={() => setSel(empty())} className="h-7 px-2 inline-flex items-center gap-1 rounded-full text-[12px] text-slate-500 hover:bg-slate-100"><X size={12} />Clear</button>}
          <label className={`ml-1 h-7 px-2.5 inline-flex items-center gap-1.5 rounded-full text-[12px] border cursor-pointer ${update ? "bg-amber-50 border-amber-300 text-amber-800" : "border-slate-300 text-slate-600"}`}
            title="Unlocks marks and annotated copies already returned, so you can send them again after a change">
            <input type="checkbox" checked={update} onChange={(e) => setUpdate(e.target.checked)} className="size-3.5 accent-amber-500" /><RefreshCw size={12} />Update returned
          </label>
          <span className="flex-1" />
          <span className="text-[11.5px] text-slate-500 tabular-nums">
            {total ? RET_KINDS.filter((k) => counts[k]).map((k) => `${counts[k]} ${RET_LABEL[k].toLowerCase()}`).join(" · ") : "Nothing ticked"}
          </span>
          <button type="button" disabled={!total || !!busy} onClick={go} className="btn-primary h-8 px-3 disabled:opacity-40">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}Return{students ? ` (${students})` : ""}
          </button>
        </div>
        {busy && <p className="mt-1.5 text-[11.5px] text-slate-500 inline-flex items-center gap-1"><Loader2 size={12} className="animate-spin" />{busy}</p>}
        {msg && <p className="mt-1.5 text-[11.5px] text-slate-600">{msg}</p>}
      </div>
    </C.Provider>
  );
}

const W = "w-[64px] shrink-0 grid place-items-center";

/** Column headers for one class card, each with a tick-all for that class. */
export function ReturnHead({ ids }: { ids: number[] }) {
  const c = useContext(C)!;
  return (
    <div className="flex items-center px-3.5 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
      <span className="flex-1">Student</span>
      <span className="hidden sm:block mr-3 normal-case font-medium tracking-normal">Return</span>
      {RET_KINDS.map((k) => {
        const can = ids.filter((id) => { const it = c.items.get(id); return it && selectable(it.cells[k], k, c.update); });
        const on = can.length > 0 && can.every((id) => c.sel[k].has(id));
        return (
          <label key={k} className={`${W} gap-0.5 cursor-pointer ${can.length ? "" : "opacity-40"}`} title={`Tick ${RET_LABEL[k].toLowerCase()} for everyone in this class who can get it`}>
            <span>{RET_LABEL[k]}</span>
            <input type="checkbox" disabled={!can.length} checked={on} onChange={() => c.setMany(k, can, !on)} className="size-4 accent-brand-600" />
          </label>
        );
      })}
    </div>
  );
}

/** The three boxes at the end of a student row. */
export function ReturnTicks({ id }: { id: number }) {
  const c = useContext(C);
  const it = c?.items.get(id);
  if (!c || !it) return null;
  return (
    <div className="ml-auto flex items-center">
      {RET_KINDS.map((k) => {
        const cell = it.cells[k];
        const label = `${RET_LABEL[k]} for ${it.name}`;
        if (!cell.can) return <span key={k} className={`${W} text-slate-300 text-[13px]`} title={cell.why}>–</span>;
        if (cell.done && !selectable(cell, k, c.update))
          return (
            <span key={k} className={W} title={`${RET_LABEL[k]} returned${cell.at ? ` ${fmt(cell.at)}` : ""}${k === "scheme" ? "" : ". Turn on Update returned to send it again."}`}>
              <span className="size-5 rounded-full bg-emerald-500 text-white grid place-items-center"><Check size={12} strokeWidth={3} /></span>
            </span>
          );
        return (
          <label key={k} className={W} title={cell.done ? `Already returned${cell.at ? ` ${fmt(cell.at)}` : ""}. Tick to send the update.` : `Tick to return the ${RET_LABEL[k].toLowerCase()}`}>
            <input type="checkbox" aria-label={label} checked={c.sel[k].has(id)} onChange={() => c.toggle(k, id)}
              className={`size-4 ${cell.done ? "accent-amber-500 outline outline-2 outline-amber-300 rounded-sm" : "accent-brand-600"}`} />
          </label>
        );
      })}
    </div>
  );
}
