"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, RotateCcw, Trash2, Upload, X } from "lucide-react";
const SUBMIT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";

/** Tomorrow 11:59 PM in Malaysia, as a datetime-local value. */
export function defaultDue() {
  const t = new Date(Date.now() + 8 * 3600000 + 86400000);
  return t.toISOString().slice(0, 10) + "T23:59";
}

export async function postStudentTask(aid: number, fields: Record<string, string | Blob>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  const r = await fetch(`/api/student-task/${aid}`, { method: "POST", body: fd }).catch(() => null);
  if (!r) return "Network error.";
  const j = await r.json().catch(() => ({}));
  return r.ok ? null : j.error || "Couldn't save.";
}

type Mode = "reopen" | "delete" | "submit";
const CP_CHOICES = [["0", "0 (no CP)"], ["-20", "−20 (late)"], ["-50", "−50 (not submitted)"], ["custom", "Other…"]];

/**
 * Special-case tools under one student row: Reopen with a new deadline, Delete & reopen, Submit for the student.
 * Late and not-submitted CP follow the personal deadline; a lecturer submission takes the CP picked here.
 */
export function StudentTaskTools({ aid, st, onClose }: { aid: number; st: any; onClose: () => void }) {
  const router = useRouter();
  const hasFile = !!st.file_url;
  const [mode, setMode] = useState<Mode>(hasFile ? "delete" : "reopen");
  const [due, setDue] = useState(defaultDue());
  const [note, setNote] = useState("");
  const [cp, setCp] = useState("0");
  const [custom, setCustom] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function go() {
    setErr(null);
    let fields: Record<string, string | Blob>;
    if (mode === "submit") {
      if (!file) return setErr("Attach the PDF or image.");
      const pts = cp === "custom" ? custom.trim() : cp;
      if (!/^-?\d+$/.test(pts)) return setErr("Type the CP as a whole number, e.g. -10.");
      fields = { action: "submit", studentId: String(st.id), file, cp: pts };
    } else {
      if (mode === "delete" && !confirm(`Delete ${st.nickname}'s submission and reopen it?\n\nTheir mark, feedback, annotations and Claude draft for this task are removed and can't be brought back (the uploaded file stays in Drive). They can submit again until the new deadline.`)) return;
      fields = { action: mode, studentId: String(st.id), studentIds: String(st.id), due, note };
    }
    setBusy(true);
    const e = await postStudentTask(aid, fields);
    setBusy(false);
    if (e) return setErr(e);
    onClose();
    router.refresh();
  }

  const tab = (m: Mode, icon: React.ReactNode, label: string, show = true) => show && (
    <button type="button" onClick={() => { setMode(m); setErr(null); }}
      className={`h-7 px-2.5 inline-flex items-center gap-1 rounded-md text-[12px] ${mode === m ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{icon}{label}</button>
  );
  return (
    <div className="mt-2 rounded-lg border border-slate-300 bg-slate-50 p-2.5">
      <div className="flex flex-wrap items-center gap-1 mb-2">
        {tab("reopen", <CalendarClock size={13} />, st.own_due ? "Change deadline" : "Reopen")}
        {tab("delete", <Trash2 size={13} />, "Delete & reopen", hasFile || !!st.sub_pk)}
        {tab("submit", <Upload size={13} />, "Submit for student", !hasFile)}
        <span className="flex-1" />
        <button type="button" onClick={onClose} className="size-7 grid place-items-center rounded-md text-slate-400 hover:bg-slate-200" aria-label="Close"><X size={14} /></button>
      </div>
      {mode === "submit" ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-[11.5px] text-slate-600">PDF or image<input type="file" accept={SUBMIT_ACCEPT} onChange={(e) => setFile(e.target.files?.[0] || null)} className="block text-[12px] mt-0.5" /></label>
          <label className="text-[11.5px] text-slate-600">CP for this submission
            <select value={cp} onChange={(e) => setCp(e.target.value)} className="input h-8 mt-0.5 w-48">{CP_CHOICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          {cp === "custom" && <label className="text-[11.5px] text-slate-600">CP<input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. -10" inputMode="numeric" className="input h-8 mt-0.5 w-20" /></label>}
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-[11.5px] text-slate-600">New deadline (MYT)<input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="input h-8 mt-0.5" /></label>
          <label className="text-[11.5px] text-slate-600 flex-1 min-w-40">Reason (only you see it)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. internet problem" className="input h-8 mt-0.5" /></label>
        </div>
      )}
      <p className="text-[11px] text-slate-500 mt-1.5">
        {mode === "submit" ? "The file goes in as their submission now. The CP you pick replaces the usual first-5 / late / not-submitted CP for this task."
          : mode === "delete" ? "Removes their submission, mark, feedback, annotations and scheme access for this task, then gives them this deadline. Late and not-submitted CP follow it."
          : "Only this student gets this deadline. Submission closes 30 minutes after it; late and not-submitted CP follow it. If their work was already returned, use Delete & reopen instead."}
      </p>
      <div className="flex items-center gap-2 mt-2">
        <button type="button" disabled={busy} onClick={go} className={mode === "delete" ? "h-8 px-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 text-white text-[12px] font-medium disabled:opacity-50" : "btn-primary h-8 px-3"}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : mode === "submit" ? <Upload size={14} /> : mode === "delete" ? <Trash2 size={14} /> : <RotateCcw size={14} />}
          {mode === "submit" ? "Submit for " + st.nickname : mode === "delete" ? "Delete & reopen" : "Reopen for " + st.nickname}
        </button>
        {mode === "reopen" && st.own_due && (
          <button type="button" disabled={busy} onClick={async () => {
            if (!confirm(`Remove ${st.nickname}'s own deadline? The task's deadline applies to them again.`)) return;
            setBusy(true); const e = await postStudentTask(aid, { action: "clear", studentId: String(st.id) }); setBusy(false);
            if (e) setErr(e); else { onClose(); router.refresh(); }
          }} className="btn-ghost h-8 px-2 text-[12px]">Remove own deadline</button>
        )}
        {err && <span className="text-[11.5px] text-rose-600">{err}</span>}
      </div>
    </div>
  );
}
