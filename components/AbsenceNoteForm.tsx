"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Paperclip, Send, X } from "lucide-react";
import { prepareUpload } from "@/lib/prepareUpload";
import { BRAND } from "@/lib/brand";

const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

export function AbsenceNoteForm({ reasons, canUpload, onDone, label }: { reasons: string[]; canUpload: boolean; onDone?: () => void; label?: string }) {
  const router = useRouter();
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(today());
  const [reason, setReason] = useState(reasons[0]);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const cam = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null);
  const add = (l: FileList | null) => l && setFiles((c) => [...c, ...Array.from(l)].slice(0, 10));

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setMsg(null);
    const fd = new FormData(e.currentTarget); fd.delete("file");
    if (files.length) {
      try { setBusy("Preparing document…"); const f = await prepareUpload(files, setBusy); fd.set("file", f, f.name); }
      catch (err: any) { setBusy(null); setMsg({ error: err.message || "Couldn't prepare the document." }); return; }
    }
    setBusy("Sending…");
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 120000);
      const res = await fetch("/api/absence-note", { method: "POST", body: fd, signal: ctl.signal }); clearTimeout(t);
      let j: any = {}; try { j = await res.json(); } catch {}
      if (res.ok && j.ok) { setMsg({ ok: j.ok }); setFiles([]); (e.target as HTMLFormElement).reset(); setStart(today()); setEnd(today()); router.refresh(); onDone?.(); }
      else setMsg({ error: j.error || (res.status === 413 ? "The document is too large (max 4 MB). Try fewer photos." : `Couldn't send (error ${res.status}). Please try again.`) });
    } catch (err: any) {
      setMsg({ error: err?.name === "AbortError" ? "It took too long. Check your connection and try again." : "Couldn't reach the server. Check your internet connection." });
    } finally { setBusy(null); }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label><span className="label">From</span><input name="start_date" type="date" required value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }} className="input" /></label>
        <label><span className="label">To</span><input name="end_date" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className="input" /></label>
      </div>
      <label className="block"><span className="label">Reason</span>
        <select name="reason" value={reason} onChange={(e) => setReason(e.target.value)} className="input">{reasons.map((r) => <option key={r}>{r}</option>)}</select>
      </label>
      <label className="block"><span className="label">Details {reason === "Other" ? "" : "(optional)"}</span>
        <textarea name="detail" rows={3} required={reason === "Other"} placeholder="e.g. Fever since Monday night, went to Klinik Kesihatan Jitra" className="input" />
      </label>
      <div>
        <span className="label">Supporting document {reason === "Sick (with MC)" ? "(attach your MC)" : "(optional)"}</span>
        {canUpload ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => cam.current?.click()} className="card h-16 flex flex-col items-center justify-center gap-1 text-[12.5px] font-medium hover:border-brand-400"><Camera size={18} className="text-brand-600" /> Take photo</button>
              <button type="button" onClick={() => pick.current?.click()} className="card h-16 flex flex-col items-center justify-center gap-1 text-[12.5px] font-medium hover:border-brand-400"><Paperclip size={18} className="text-brand-600" /> Choose PDF / photos</button>
            </div>
            <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
            <input ref={pick} type="file" accept=".pdf,image/*" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
            {files.length > 0 && (
              <div className="card divide-y divide-slate-100 mt-2">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 text-[12.5px]">
                    <span className="truncate flex-1">{f.name}</span>
                    <button type="button" onClick={() => setFiles(files.filter((_, k) => k !== i))} className="text-slate-400 hover:text-rose-600" aria-label="Remove"><X size={15} /></button>
                  </div>
                ))}
              </div>
            )}
            <p className="text-[11px] text-slate-500 mt-1">Photos are compressed and joined into one PDF.</p>
          </>
        ) : <p className="text-[12px] text-slate-500">Document upload isn't available right now. Show your document to {BRAND.teacher} in class.</p>}
      </div>
      {msg?.error && <p className="text-[12.5px] text-rose-600">{msg.error}</p>}
      {msg?.ok && !busy && <p className="text-[12.5px] text-emerald-700">{msg.ok}</p>}
      <button disabled={!!busy} className="btn-primary w-full h-11">{busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}{busy || label || `Send to ${BRAND.teacher}`}</button>
    </form>
  );
}
