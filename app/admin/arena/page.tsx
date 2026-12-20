import Link from "next/link";
import type { ReactNode } from "react";
import { Check, FileText, Pencil, Projector, Trash2, X } from "lucide-react";
import { db, getClasses } from "@/lib/db";
import { ensureArena, LETTERS, LEVEL_LABEL, LEVEL_TONE, LEVELS, asLevel, levelPick } from "@/lib/arena";
import { CHAPTERS } from "@/lib/course";
import { BRAND } from "@/lib/brand";
import { Empty, PageHeader } from "@/components/ui";
import { ArenaStart, Collapsible, PuzzleForm, QuestionForm } from "@/components/ArenaForms";
import { MathText } from "@/components/MathText";
import { ConfirmButton } from "@/components/Confirm";
import { approveAll, deletePuzzle, deleteQuestion, setLevel, setStatus } from "@/app/actions/arena";

const ST: Record<string, { label: string; tone: string }> = {
  pending: { label: "Waiting review", tone: "bg-amber-100 text-amber-800" },
  approved: { label: "Approved", tone: "bg-emerald-100 text-emerald-700" },
  draft: { label: "Draft", tone: "bg-slate-100 text-slate-600" },
  rejected: { label: "Rejected", tone: "bg-rose-100 text-rose-700" },
};

type SP = { tab?: string; edit?: string; ch?: string; st?: string; lv?: string };

export default async function ArenaAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  await ensureArena();
  const tab = sp.tab === "bank" || sp.tab === "bridges" ? sp.tab : "play";
  const [classes, questions, puzzles, rooms] = await Promise.all([
    getClasses(),
    db()`SELECT id, chapter, question, options, answer, time_limit, status, source, level FROM arena_questions ORDER BY chapter, id`,
    db()`SELECT id, chapter, problem, steps, wrongs, status, source, level FROM arena_puzzles ORDER BY chapter, id`,
    db()`SELECT r.id, r.class_code, r.title, r.status, r.cp_given, r.created_at, r.mode, r.target, r.level, cardinality(r.q_ids) AS n,
      (SELECT count(*) FROM arena_players p WHERE p.room_id = r.id)::int AS players
      FROM arena_rooms r ORDER BY r.id DESC LIMIT 8`,
  ]);
  /** Approved items per chapter and level, for the game setup's counts. */
  const approvedCounts = (rows: any[]) => {
    const c = new Map<string, { chapter: string; level: string; n: number }>();
    for (const r of rows) if (r.status === "approved") {
      const k = `${r.chapter}|${r.level}`;
      const x = c.get(k) ?? { chapter: r.chapter, level: asLevel(r.level), n: 0 };
      x.n++; c.set(k, x);
    }
    return [...c.values()];
  };
  const pendingQ = (questions as any[]).filter((q) => q.status === "pending").length;
  const pendingB = (puzzles as any[]).filter((q) => q.status === "pending").length;
  const chip = (on: boolean) => `px-3 h-8 rounded-full text-[12.5px] border inline-flex items-center ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;
  const statusLabel: Record<string, string> = { lobby: "Waiting to start", question: "Live", reveal: "Live", ended: "Finished", closed: "Closed" };

  return (
    <>
      <PageHeader title="Class Clash" sub="Live class games on the projector. Students play on their phones; winners earn class points." />
      <div className="flex flex-wrap gap-1.5 mb-4">
        <Link href="?tab=play" className={chip(tab === "play")}>Play</Link>
        <Link href="?tab=bank" className={chip(tab === "bank")}>Quiz bank{pendingQ ? ` · ${pendingQ} to review` : ""}</Link>
        <Link href="?tab=bridges" className={chip(tab === "bridges")}>Bridge bank{pendingB ? ` · ${pendingB} to review` : ""}</Link>
      </div>

      {tab === "play" && (
        <div className="space-y-5">
          <ArenaStart classes={classes} quiz={approvedCounts(questions as any[])} bridge={approvedCounts(puzzles as any[])} />
          {(pendingQ > 0 || pendingB > 0) && (
            <p className="text-[12.5px] text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
              Only approved items are used in games. Waiting for your review: {pendingQ > 0 && <Link href="?tab=bank&st=pending" className="underline font-semibold">{pendingQ} quiz questions</Link>}
              {pendingQ > 0 && pendingB > 0 && " and "}{pendingB > 0 && <Link href="?tab=bridges&st=pending" className="underline font-semibold">{pendingB} bridges</Link>}.
            </p>
          )}
          <p className="text-[12.5px] text-slate-500">Full instructions are in the <Link href="/admin/guide#arena" className="underline">Guide</Link>.</p>
          {rooms.length > 0 && (
            <section>
              <h2 className="text-[13px] font-semibold text-ink mb-2">Recent games</h2>
              <div className="card divide-y divide-slate-200">
                {(rooms as any[]).map((r) => (
                  <Link key={r.id} href={`/admin/arena/${r.id}`} className="row flex items-center gap-3 px-3.5 py-3">
                    <Projector size={17} className="text-brand-600 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-medium truncate">{r.mode === "bridge" ? "🌉 Bridge Builder" : r.mode === "tug" ? "🪢 Tarik Tali" : r.mode === "showdown" ? "⚔️ Reward Showdown" : "⚡ Quiz"} · {r.class_code} · {r.title}</div>
                      <div className="text-[11.5px] text-slate-500">{r.mode === "bridge" ? `First to ${r.target} bridges` : r.mode === "showdown" ? `Tie-break · ${r.n} question${r.n === 1 ? "" : "s"}` : `${r.n} questions`} · {r.level && r.level !== "mix" ? `${levelPick(r.level).label} · ` : ""}{r.players} players · {new Date(r.created_at).toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur", day: "numeric", month: "short" })}{r.cp_given ? " · CP given" : ""}</div>
                    </div>
                    <span className={`chip ${r.status === "closed" || r.status === "ended" ? "bg-slate-100 text-slate-500" : "bg-emerald-100 text-emerald-700"}`}>{statusLabel[r.status] ?? r.status}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "bank" && (
        <Bank kind="quiz" rows={questions as any[]} sp={sp} chip={chip}
          form={(editing, suggest) => <Collapsible key={editing?.id ?? "new"} title={editing ? "Edit question" : "Add / draft question"} open={!!editing}><QuestionForm q={editing} chapters={suggest} /></Collapsible>}
          render={(q) => (<>
            <MathText text={q.question} />
            <ul className="mt-1.5 grid sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[12.5px] text-slate-600">
              {(q.options as string[]).map((o, i) => <li key={i} className={i === q.answer ? "text-emerald-700 font-semibold" : ""}>{LETTERS[i]}. <MathText text={o} />{i === q.answer ? " ✓" : ""}</li>)}
            </ul>
          </>)}
          meta={(q) => `${q.time_limit}s`} onDelete={deleteQuestion} />
      )}

      {tab === "bridges" && (
        <Bank kind="bridge" rows={puzzles as any[]} sp={sp} chip={chip}
          form={(editing, suggest) => <Collapsible key={editing?.id ?? "new"} title={editing ? "Edit bridge" : "Add / draft bridge"} open={!!editing}><PuzzleForm p={editing} chapters={suggest} /></Collapsible>}
          render={(p) => (<>
            <MathText text={p.problem} />
            <ol className="mt-1.5 space-y-0.5 text-[12.5px] text-emerald-800">
              {(p.steps as string[]).map((x, i) => <li key={i}><b className="num">{i + 1}.</b> <MathText text={x} /></li>)}
            </ol>
            {(p.wrongs as string[]).length > 0 && (
              <ul className="mt-1 space-y-0.5 text-[12.5px] text-rose-700">{(p.wrongs as string[]).map((x, i) => <li key={i}>✗ <MathText text={x} /></li>)}</ul>
            )}
          </>)}
          meta={(p) => `${p.steps.length} steps · ${p.wrongs.length} wrong`} onDelete={deletePuzzle} />
      )}
    </>
  );
}

/** A question bank (quiz or bridge) with status filter, review buttons and the add/edit form. */
function Bank({ kind, rows, sp, chip, form, render, meta, onDelete }: {
  kind: "quiz" | "bridge"; rows: any[]; sp: SP; chip: (on: boolean) => string;
  form: (editing: any, suggest: string[]) => ReactNode; render: (r: any) => ReactNode; meta: (r: any) => string;
  onDelete: (fd: FormData) => Promise<void>;
}) {
  const tab = kind === "quiz" ? "bank" : "bridges";
  const used = [...new Set(rows.map((r) => r.chapter as string))];
  const suggest = [...new Set([...(BRAND.course === "DM025" ? CHAPTERS.map((c) => `${c.chap}. ${c.name}`) : []), ...used])];
  const editing = sp.edit ? rows.find((r) => r.id === Number(sp.edit)) : undefined;
  const ch = sp.ch ?? "";
  const lv = LEVELS.includes(sp.lv as any) ? sp.lv! : "";
  const pending = rows.filter((r) => r.status === "pending").length;
  const st = sp.st ?? (pending ? "pending" : "all");
  const shown = rows.filter((r) => (!ch || r.chapter === ch) && (!lv || r.level === lv) && (st === "all" || r.status === st));
  const q = (o: Record<string, string>) => {
    const p = new URLSearchParams({ tab, ...(ch ? { ch } : {}), ...(lv ? { lv } : {}), ...(st ? { st } : {}), ...o });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `?${p}`;
  };
  const count = (s: string) => rows.filter((r) => (!ch || r.chapter === ch) && (!lv || r.level === lv) && (s === "all" || r.status === s)).length;
  const lvCount = (l: string) => rows.filter((r) => (!ch || r.chapter === ch) && (st === "all" || r.status === st) && (!l || r.level === l)).length;
  const LvBtn = ({ id, to, on }: { id: number; to: string; on: boolean }) => (
    <form action={setLevel}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} /><input type="hidden" name="level" value={to} />
      <button disabled={on} title={on ? "Current level" : `Set level to ${LEVEL_LABEL[to as keyof typeof LEVEL_LABEL]}`}
        className={`h-7 px-2 text-[11.5px] font-semibold ${on ? LEVEL_TONE[to as keyof typeof LEVEL_TONE] : "text-slate-400 hover:text-slate-600"}`}>{LEVEL_LABEL[to as keyof typeof LEVEL_LABEL]}</button></form>
  );
  const Btn = ({ id, to, children, cls }: { id: number; to: string; children: ReactNode; cls: string }) => (
    <form action={setStatus}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={to} />
      <button className={`h-7 px-2.5 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1 ${cls}`}>{children}</button></form>
  );
  return (
    <div className="space-y-4">
      {form(editing, suggest)}
      {used.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <Link href={q({ ch: "" })} className={chip(!ch)}>All chapters</Link>
          {used.map((c) => <Link key={c} href={q({ ch: c })} className={chip(ch === c)}>{c}</Link>)}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Link href={q({ lv: "" })} className={chip(!lv)}>All levels · {lvCount("")}</Link>
        {LEVELS.map((l) => <Link key={l} href={q({ lv: l })} className={chip(lv === l)}>{LEVEL_LABEL[l]} · {lvCount(l)}</Link>)}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {["pending", "approved", "draft", "rejected", "all"].map((s) => (
          <Link key={s} href={q({ st: s })} className={chip(st === s)}>{s === "all" ? "All" : ST[s].label} · {count(s)}</Link>
        ))}
        {count("pending") > 0 && st === "pending" && (
          <form action={approveAll} className="ml-auto"><input type="hidden" name="kind" value={kind} /><input type="hidden" name="chapter" value={ch} />
            <ConfirmButton message={`Approve all ${count("pending")} waiting for review? They will be used in games.`} className="btn-outline h-8 text-emerald-700"><Check size={14} /> Approve all {count("pending")}</ConfirmButton></form>
        )}
      </div>
      {shown.length ? (
        <div className="card divide-y divide-slate-200">
          {shown.map((r: any, k: number) => (
            <div key={r.id} className="px-3.5 py-3">
              <div className="flex items-start gap-2">
                <span className="text-[11.5px] text-slate-400 num pt-0.5 w-5 shrink-0">{k + 1}.</span>
                <div className="min-w-0 flex-1 text-[13.5px]">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 mb-1">
                    <span className={`chip ${ST[r.status]?.tone}`}>{ST[r.status]?.label ?? r.status}</span>
                    <span className={`chip ${LEVEL_TONE[asLevel(r.level)]}`}>{LEVEL_LABEL[asLevel(r.level)]}</span>
                    {r.chapter} · {meta(r)}{r.source === "claude" ? " · drafted by Claude" : ""}
                  </div>
                  {render(r)}
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {r.status !== "approved" && <Btn id={r.id} to="approved" cls="bg-emerald-600 text-white"><Check size={13} /> Approve</Btn>}
                    {r.status !== "draft" && <Btn id={r.id} to="draft" cls="border border-slate-200 text-slate-600"><FileText size={13} /> Draft</Btn>}
                    {r.status !== "rejected" && <Btn id={r.id} to="rejected" cls="border border-rose-200 text-rose-600"><X size={13} /> Reject</Btn>}
                    <div className="inline-flex items-center rounded-lg border border-slate-200 overflow-hidden" aria-label="Level">
                      {LEVELS.map((l) => <LvBtn key={l} id={r.id} to={l} on={asLevel(r.level) === l} />)}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0">
                  <Link href={q({ edit: String(r.id) })} className="btn-ghost px-2" title="Edit"><Pencil size={15} /></Link>
                  <form action={onDelete}><input type="hidden" name="id" value={r.id} />
                    <ConfirmButton message="Delete this permanently?" className="btn-danger px-2"><Trash2 size={15} /></ConfirmButton></form>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : <Empty text={st === "pending" ? "Nothing waiting for review." : "Nothing here yet."} />}
    </div>
  );
}
