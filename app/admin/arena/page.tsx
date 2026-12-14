import Link from "next/link";
import { Pencil, Projector, Trash2 } from "lucide-react";
import { db, getClasses } from "@/lib/db";
import { ensureArena, LETTERS } from "@/lib/arena";
import { CHAPTERS } from "@/lib/course";
import { BRAND } from "@/lib/brand";
import { Empty, PageHeader } from "@/components/ui";
import { ArenaStart, QuestionForm } from "@/components/ArenaForms";
import { MathText } from "@/components/MathText";
import { ConfirmButton } from "@/components/Confirm";
import { deleteQuestion } from "@/app/actions/arena";

export default async function ArenaAdmin({ searchParams }: { searchParams: Promise<{ tab?: string; edit?: string; ch?: string }> }) {
  const sp = await searchParams;
  await ensureArena();
  const tab = sp.tab === "bank" ? "bank" : "play";
  const [classes, questions, rooms] = await Promise.all([
    getClasses(),
    db()`SELECT id, chapter, question, options, answer, time_limit FROM arena_questions ORDER BY chapter, id`,
    db()`SELECT r.id, r.class_code, r.title, r.status, r.cp_given, r.created_at, cardinality(r.q_ids) AS n,
      (SELECT count(*) FROM arena_players p WHERE p.room_id = r.id)::int AS players
      FROM arena_rooms r ORDER BY r.id DESC LIMIT 8`,
  ]);
  const counts: Record<string, number> = {};
  for (const q of questions as any[]) counts[q.chapter] = (counts[q.chapter] || 0) + 1;
  const used = Object.keys(counts);
  // Suggest this course's chapters (Sir Aiman's DM025 list) plus any chapter names already used.
  const suggest = [...new Set([...(BRAND.course === "DM025" ? CHAPTERS.map((c) => `${c.chap}. ${c.name}`) : []), ...used])];
  const editing = sp.edit ? (questions as any[]).find((q) => q.id === Number(sp.edit)) : undefined;
  const ch = sp.ch ?? "";
  const shown = (questions as any[]).filter((q) => !ch || q.chapter === ch);
  const chip = (on: boolean) => `px-3 h-8 rounded-full text-[12.5px] border inline-flex items-center ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;
  const statusLabel: Record<string, string> = { lobby: "Waiting to start", question: "Live", reveal: "Live", ended: "Finished", closed: "Closed" };

  return (
    <>
      <PageHeader title="In-Class Arena" sub="A live quiz: questions on the projector, students answer on their phones, top players earn class points." />
      <div className="flex gap-1.5 mb-4">
        <Link href="?tab=play" className={chip(tab === "play")}>Play</Link>
        <Link href="?tab=bank" className={chip(tab === "bank")}>Question bank · {questions.length}</Link>
      </div>

      {tab === "play" && (
        <div className="space-y-5">
          {questions.length ? <ArenaStart classes={classes} chapters={used} counts={counts} /> : (
            <Empty text="Add a few questions to the question bank first.">
              <Link href="?tab=bank" className="btn-primary mt-3">Open question bank</Link>
            </Empty>
          )}
          <div className="text-[12.5px] text-slate-500 leading-relaxed">
            <b className="text-ink">How it works:</b> open the projector screen on the classroom PC or your tablet. Students open <b>Arena</b> in {BRAND.short} on
            their phones and tap <b>Join</b> (only students of the chosen class see the game). Start when everyone has joined. A correct answer earns
            500 points plus up to 500 for speed. At the end, give class points to the top 3 in one tap.
          </div>
          {rooms.length > 0 && (
            <section>
              <h2 className="text-[13px] font-semibold text-ink mb-2">Recent games</h2>
              <div className="card divide-y divide-slate-100">
                {(rooms as any[]).map((r) => (
                  <Link key={r.id} href={`/admin/arena/${r.id}`} className="row flex items-center gap-3 px-3.5 py-3">
                    <Projector size={17} className="text-brand-600 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-medium truncate">{r.class_code} · {r.title}</div>
                      <div className="text-[11.5px] text-slate-500">{r.n} questions · {r.players} players · {new Date(r.created_at).toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur", day: "numeric", month: "short" })}{r.cp_given ? " · CP given" : ""}</div>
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
        <div className="space-y-5">
          <QuestionForm key={editing?.id ?? "new"} q={editing} chapters={suggest} />
          {used.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <Link href="?tab=bank" className={chip(!ch)}>All</Link>
              {used.map((c) => <Link key={c} href={`?tab=bank&ch=${encodeURIComponent(c)}`} className={chip(ch === c)}>{c} · {counts[c]}</Link>)}
            </div>
          )}
          {shown.length ? (
            <div className="card divide-y divide-slate-100">
              {shown.map((q: any, k: number) => (
                <div key={q.id} className="px-3.5 py-3">
                  <div className="flex items-start gap-2">
                    <span className="text-[11.5px] text-slate-400 num pt-0.5 w-5 shrink-0">{k + 1}.</span>
                    <div className="min-w-0 flex-1 text-[13.5px]">
                      <div className="text-[11px] text-slate-400 mb-0.5">{q.chapter} · {q.time_limit}s</div>
                      <MathText text={q.question} />
                      <ul className="mt-1.5 grid sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[12.5px] text-slate-600">
                        {(q.options as string[]).map((o, i) => <li key={i} className={i === q.answer ? "text-emerald-700 font-semibold" : ""}>{LETTERS[i]}. <MathText text={o} />{i === q.answer ? " ✓" : ""}</li>)}
                      </ul>
                    </div>
                    <div className="flex shrink-0">
                      <Link href={`?tab=bank&edit=${q.id}${ch ? `&ch=${encodeURIComponent(ch)}` : ""}`} className="btn-ghost px-2" title="Edit"><Pencil size={15} /></Link>
                      <form action={deleteQuestion}><input type="hidden" name="id" value={q.id} />
                        <ConfirmButton message="Delete this question?" className="btn-danger px-2"><Trash2 size={15} /></ConfirmButton></form>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty text="No questions yet. Add your first one above." />}
        </div>
      )}
    </>
  );
}
