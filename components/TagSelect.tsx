"use client";
import { useState, useTransition } from "react";
import { saveStudentTag } from "@/app/actions/admin";
import { TAGS, tagTone, type TagField } from "@/lib/tags";

/** Dropdown that saves one intervention tag (PKA or a zone) for one student as soon as it changes. */
export function TagSelect({ sid, field, value, compact = false }: { sid: number; field: TagField; value: string | null; compact?: boolean }) {
  const [v, setV] = useState(value ?? "");
  const [err, setErr] = useState(false);
  const [pending, start] = useTransition();
  const opts = TAGS[field].options;
  const change = (nv: string) => {
    const old = v;
    setV(nv); setErr(false);
    start(async () => {
      try {
        const r = await saveStudentTag(sid, field, nv);
        if (r?.error) { setV(old); setErr(true); }
      } catch { setV(old); setErr(true); }
    });
  };
  return (
    <select value={v} onChange={(e) => change(e.target.value)} disabled={pending} aria-label={TAGS[field].label}
      title={err ? "Couldn't save. Check your connection and try again." : TAGS[field].label}
      className={`rounded-md border text-[12px] font-medium cursor-pointer disabled:opacity-60 ${compact ? "h-7 px-1.5" : "h-9 px-2 w-full"} ${err ? "border-rose-400 ring-1 ring-rose-300" : ""} ${tagTone(v)}`}>
      <option value="">—</option>
      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
      {v && !opts.includes(v) && <option value={v}>{v}</option>}
    </select>
  );
}
