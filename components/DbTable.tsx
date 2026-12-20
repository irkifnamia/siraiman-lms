"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3 } from "lucide-react";
import { Badge, gradeTone } from "@/components/ui";
import { titleCase } from "@/lib/format";
import { TagSelect } from "@/components/TagSelect";

/** One student row for the Student database table (plain data from lib/studentDb.ts). */
export type DbRow = {
  id: number; full_name: string; nickname: string | null; matric: string; class_code: string | null; system: string | null; active: boolean;
  spm_addmath: string | null; pka: string | null; zone1: string | null; zone2: string | null; zone3: string | null;
  last: { trial_mark?: number | null; trial_grade?: string | null; pspm_grade?: string | null; pspm_ng?: number | null; gabungan?: string | null; pngs?: number | null } | null;
  asmAvg: number | null; taskAvg: number | null; due: number; done: number; missing: number; cp: number; flags: string[];
  /** Per task / assessment column (key "t12" / "a3"), see Cell in lib/studentDb.ts. */
  cells: Record<string, any>;
};
/** A sortable column header: href sorts by it (server-side), on/down show the current order. */
export type DbHead = { id: string; label: string; href: string; on: boolean; down: boolean; group?: "info" | "assessment" | "task"; sub?: string; full?: string };

export const COLS = ["pka", "zone1", "zone2", "zone3", "spm", "trial", "pspm", "gred", "pngs", "asm", "task", "submitted", "cp", "flags"] as const;
export type ColId = (typeof COLS)[number] | "student";
const KEY = "lms-db-hidden-cols";

const pctTone = (p: number | null) => (p === null ? "slate" : p >= 65 ? "green" : p >= 50 ? "amber" : "rose");
const f2 = (v: number | null | undefined) => (v === null || v === undefined ? null : Number(v).toFixed(2));
const dash = <span className="text-slate-300">—</span>;

/**
 * Student database table: scrolls left and right inside its own box (scrollbar always in view, plus arrow buttons),
 * keeps the header row and the Student column frozen, and lets the lecturer hide columns (remembered on this device).
 */
export function DbTable({ rows, heads, flagShort }: { rows: DbRow[]; heads: DbHead[]; flagShort: Record<string, string> }) {
  const box = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { setHidden(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { /* ignore */ }
  }, []);
  const save = (h: string[]) => { setHidden(h); try { localStorage.setItem(KEY, JSON.stringify(h)); } catch { /* ignore */ } };
  const toggle = (id: string) => save(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id]);
  const setGroup = (g: string, hide: boolean) => {
    const ids = heads.filter((h) => (h.group ?? "info") === g).map((h) => h.id);
    save(hide ? [...new Set([...hidden, ...ids])] : hidden.filter((x) => !ids.includes(x)));
  };
  const GROUPS: [string, string][] = [["info", "Record"], ["assessment", "Assessments"], ["task", "Tasks"]];
  const shown = heads.filter((h) => h.id === "student" || !hidden.includes(h.id));
  const scroll = (dx: number) => box.current?.scrollBy({ left: dx, behavior: "smooth" });

  const item = (c: any) => {
    if (!c) return dash;
    switch (c.k) {
      case "mark": return <span className="inline-flex items-center gap-1"><Badge tone={pctTone(c.pct)}>{Math.round(c.pct)}%</Badge>{c.max !== 100 && <span className="text-[11px] text-slate-400 num">{c.mark}/{c.max}</span>}</span>;
      case "points": return <span className="num">{c.label} <span className="text-slate-400">{f2(c.value)}</span></span>;
      case "sent": return <Badge tone="blue">Sent</Badge>;
      case "missing": return <Badge tone="rose">Missing</Badge>;
      case "open": return <span className="text-[11.5px] text-slate-400">Open</span>;
      case "pending": return <span className="text-[11.5px] text-amber-700">– Pending</span>;
      case "na": return <span className="text-[11px] text-slate-300" title="Not for this student (other class, or zone/PKA filter)">N/A</span>;
      default: return dash;
    }
  };

  const cell = (id: string, r: DbRow) => {
    const L = r.last;
    if (/^[ta]\d+$/.test(id)) return item(r.cells?.[id]);
    switch (id) {
      case "pka": case "zone1": case "zone2": case "zone3": return <TagSelect sid={r.id} field={id} value={r[id as "pka"]} compact />;
      case "spm": return <Badge tone={gradeTone(r.spm_addmath)}>{r.spm_addmath || "—"}</Badge>;
      case "trial": return L?.trial_mark != null ? <span className="num">{Number(L.trial_mark)} <span className="text-slate-400">{L.trial_grade}</span></span> : dash;
      case "pspm": return L?.pspm_grade || L?.pspm_ng != null ? <span className="num">{L?.pspm_grade} <span className="text-slate-400">{f2(L?.pspm_ng)}</span></span> : dash;
      case "gred": return L?.gabungan || dash;
      case "pngs": return f2(L?.pngs) ? <span className="num font-semibold">{f2(L?.pngs)}</span> : dash;
      case "asm": return r.asmAvg !== null ? <Badge tone={pctTone(r.asmAvg)}>{Math.round(r.asmAvg)}%</Badge> : dash;
      case "task": return r.taskAvg !== null ? <Badge tone={pctTone(r.taskAvg)}>{Math.round(r.taskAvg)}%</Badge> : dash;
      case "submitted": return r.due ? <span className="num">{r.done}/{r.due}{r.missing > 0 && <span className="text-rose-600"> · {r.missing} missing</span>}</span> : dash;
      case "cp": return <span className={`num ${r.cp < 0 ? "text-rose-600" : ""}`}>{r.cp}</span>;
      case "flags": return r.flags.length
        ? <div className="flex flex-wrap gap-1 min-w-24 max-w-56">{r.flags.map((f) => <Badge key={f} tone="rose">{flagShort[f] ?? f}</Badge>)}</div> : dash;
      default: return null;
    }
  };

  return (
    <div className="card">
      <div className="flex items-center gap-1.5 px-2.5 py-2 border-b border-slate-100">
        <div className="relative">
          <button type="button" onClick={() => setOpen((o) => !o)} className="btn-outline h-8 text-[12px] px-2.5">
            <Columns3 size={14} /> Columns{hidden.length ? ` · ${hidden.length} hidden` : ""}
          </button>
          {open && (
            <div className="absolute left-0 top-9 z-40 w-64 card shadow-lg p-2 max-h-[70vh] overflow-y-auto">
              {GROUPS.map(([g, gl]) => {
                const hs = heads.filter((h) => h.id !== "student" && (h.group ?? "info") === g);
                if (!hs.length) return null;
                return (
                  <div key={g} className="mb-1.5">
                    <div className="flex items-center gap-1 px-1.5 pt-1 pb-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                      <span className="flex-1">{gl}</span>
                      <button type="button" onClick={() => setGroup(g, false)} className="normal-case font-medium text-brand-700 hover:underline">All</button>
                      <span>·</span>
                      <button type="button" onClick={() => setGroup(g, true)} className="normal-case font-medium text-brand-700 hover:underline">None</button>
                    </div>
                    {hs.map((h) => (
                      <label key={h.id} className="flex items-center gap-2 px-1.5 py-1 text-[12.5px] rounded hover:bg-slate-50 cursor-pointer" title={h.full ?? h.label}>
                        <input type="checkbox" checked={!hidden.includes(h.id)} onChange={() => toggle(h.id)} /> <span className="truncate">{h.label}</span>
                      </label>
                    ))}
                  </div>
                );
              })}
              <div className="flex gap-1.5 mt-1.5 pt-1.5 border-t border-slate-100">
                <button type="button" onClick={() => save([])} className="btn-outline h-7 text-[11.5px] px-2 flex-1">Show all</button>
                <button type="button" onClick={() => setOpen(false)} className="btn-primary h-7 text-[11.5px] px-2 flex-1">Done</button>
              </div>
            </div>
          )}
        </div>
        <span className="text-[11px] text-slate-400 ml-1 hidden sm:inline">Student stays in view while you scroll</span>
        <div className="ml-auto flex gap-1">
          <button type="button" onClick={() => scroll(-320)} className="btn-outline h-8 w-8 px-0" title="Scroll left" aria-label="Scroll left"><ChevronLeft size={15} /></button>
          <button type="button" onClick={() => scroll(320)} className="btn-outline h-8 w-8 px-0" title="Scroll right" aria-label="Scroll right"><ChevronRight size={15} /></button>
        </div>
      </div>

      <div ref={box} className="overflow-auto max-h-[calc(100vh-11rem)] rounded-b-xl">
        <table className="w-full text-[12.5px] border-separate border-spacing-0">
          <thead className="text-[11px] text-slate-500 text-left">
            <tr>
              {shown.map((h) => {
                const first = h.id === "student";
                return (
                  <th key={h.id} className={`sticky top-0 bg-white border-b border-slate-100 py-2 font-medium whitespace-nowrap ${first ? "left-0 z-30 pl-3.5 pr-2 border-r" : "z-20 px-2"} ${h.id === "flags" ? "pr-3.5" : ""}`}>
                    <Link href={h.href} title={`${h.full ?? h.label} · sort (tap again to flip)`} className={`inline-flex items-center gap-0.5 cursor-pointer ${h.on ? "text-brand-700" : "hover:text-ink"}`}>
                      <span className={h.sub ? "flex flex-col leading-tight" : ""}>
                        <span className={h.sub ? "max-w-32 truncate" : ""}>{h.label}</span>
                        {h.sub && <span className="text-[10px] font-normal text-slate-400">{h.sub}</span>}
                      </span>
                      {h.on ? (h.down ? <ArrowDown size={11} /> : <ArrowUp size={11} />) : <ArrowUpDown size={10} className="text-slate-300" />}
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={`group ${r.active ? "" : "opacity-50"}`}>
                {shown.map((h) => h.id === "student" ? (
                  <td key="student" className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 border-b border-r border-slate-100 pl-3.5 pr-2 py-2 min-w-44 max-w-64">
                    <Link href={`/admin/database/${r.id}`} className="block">
                      <div className="text-[13px] font-medium text-ink truncate">{titleCase(r.full_name)}</div>
                      <div className="text-[11px] text-slate-500 truncate">{r.nickname} · {r.matric} · {r.class_code} · {r.system}</div>
                    </Link>
                  </td>
                ) : (
                  <td key={h.id} className={`border-b border-slate-100 group-hover:bg-slate-50 px-2 py-2 whitespace-nowrap ${h.id === "flags" ? "pr-3.5" : ""}`}>{cell(h.id, r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
