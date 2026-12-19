"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { asLevel, ensureArena, levelPick, STATUSES } from "@/lib/arena";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Add or edit a question. Options C and D are optional; the correct answer must be one that's filled in. */
export async function saveQuestion(_: any, fd: FormData) {
  await requireAdmin();
  await ensureArena();
  const id = Number(str(fd, "id")) || null;
  const chapter = str(fd, "chapter"), question = str(fd, "question");
  const raw = ["A", "B", "C", "D"].map((l) => str(fd, `opt${l}`));
  const answerRaw = Number(str(fd, "answer"));
  const limit = Math.max(5, Math.min(120, Number(str(fd, "time_limit")) || 20));
  if (!chapter) return { error: "Choose or type a chapter." };
  if (!question) return { error: "Type the question." };
  // Drop empty options, keeping track of where the correct one moves to.
  const kept = raw.map((t, i) => ({ t, i })).filter((o) => o.t);
  if (kept.length < 2) return { error: "Give at least two options." };
  const answer = kept.findIndex((o) => o.i === answerRaw);
  if (answer < 0) return { error: "The correct answer must be one of the options you filled in." };
  const options = JSON.stringify(kept.map((o) => o.t));
  const st = str(fd, "status") === "draft" ? "draft" : "approved";
  const level = asLevel(str(fd, "level"));
  if (id) await db()`UPDATE arena_questions SET chapter = ${chapter}, question = ${question}, options = ${options}::jsonb, answer = ${answer}, time_limit = ${limit}, status = ${st}, level = ${level} WHERE id = ${id}`;
  else await db()`INSERT INTO arena_questions(chapter, question, options, answer, time_limit, status, level) VALUES (${chapter}, ${question}, ${options}::jsonb, ${answer}, ${limit}, ${st}, ${level})`;
  revalidatePath("/admin/arena");
  return { ok: id ? "Question updated." : "Question added.", at: Date.now(), saved: !id };
}

export async function deleteQuestion(fd: FormData) {
  await requireAdmin();
  await ensureArena();
  await db()`DELETE FROM arena_questions WHERE id = ${Number(fd.get("id"))}`;
  revalidatePath("/admin/arena");
}

/** Start a new game for one class and open the projector screen. Any older open game for that class is closed. */
export async function createRoom(_: any, fd: FormData) {
  await requireAdmin();
  await ensureArena();
  const cls = str(fd, "class_code"), chapter = str(fd, "chapter");
  const count = Math.max(1, Math.min(50, Number(str(fd, "count")) || 10));
  const shuffle = fd.get("shuffle") === "on";
  const m = str(fd, "mode");
  const mode = m === "bridge" || m === "tug" ? m : "quiz";
  // Level pick: only items at these levels ("mix" = all).
  const pick = levelPick(str(fd, "level"));
  const lv = [...pick.levels] as string[];
  const lvText = pick.key === "mix" ? "" : ` at ${pick.label.toLowerCase()} level`;
  if (!cls) return { error: "Choose a class." };
  if (mode === "bridge") {
    const target = Math.max(1, Math.min(10, Number(str(fd, "target")) || 3));
    const teams = Math.max(2, Math.min(4, Number(str(fd, "teams")) || 4));
    const ps = (await db()`SELECT id FROM arena_puzzles WHERE status = 'approved' AND (${chapter} = '' OR chapter = ${chapter})
      AND level = ANY(${lv}::text[])
      ORDER BY CASE WHEN ${shuffle}::boolean THEN random() ELSE 0 END, id`) as { id: number }[];
    if (!ps.length) return { error: chapter ? `No approved bridges in "${chapter}"${lvText} yet. Review them in the Bridge bank.` : `No approved bridges${lvText} yet. Review them in the Bridge bank.` };
    await db()`UPDATE arena_rooms SET status = 'closed' WHERE class_code = ${cls} AND status <> 'closed'`;
    const r = await db()`INSERT INTO arena_rooms(class_code, title, q_ids, mode, target, teams, level)
      VALUES (${cls}, ${chapter || "Mixed chapters"}, ${ps.map((q) => q.id)}::int[], 'bridge', ${target}, ${teams}, ${pick.key}) RETURNING id`;
    redirect(`/admin/arena/${r[0].id}`);
  }
  const qs = (await db()`SELECT id FROM arena_questions WHERE status = 'approved' AND (${chapter} = '' OR chapter = ${chapter})
      AND level = ANY(${lv}::text[])
    ORDER BY CASE WHEN ${shuffle}::boolean THEN random() ELSE 0 END, id LIMIT ${count}`) as { id: number }[];
  if (!qs.length) return { error: chapter ? `No approved questions in "${chapter}"${lvText} yet. Review them in the Quiz bank.` : `No approved questions${lvText} yet. Review them in the Quiz bank.` };
  await db()`UPDATE arena_rooms SET status = 'closed' WHERE class_code = ${cls} AND status <> 'closed'`;
  const r = await db()`INSERT INTO arena_rooms(class_code, title, q_ids, mode, teams, level) VALUES (${cls}, ${chapter || "Mixed chapters"}, ${qs.map((q) => q.id)}::int[], ${mode}, 2, ${pick.key}) RETURNING id`;
  redirect(`/admin/arena/${r[0].id}`);
}

const TABLE = { quiz: "arena_questions", bridge: "arena_puzzles" } as const;
const kindOf = (fd: FormData) => (str(fd, "kind") === "bridge" ? "bridge" : "quiz");

/** Change the level of one question or bridge (quick buttons in the banks). */
export async function setLevel(fd: FormData) {
  await requireAdmin();
  await ensureArena();
  await db().query(`UPDATE ${TABLE[kindOf(fd)]} SET level = $1 WHERE id = $2`, [asLevel(str(fd, "level")), Number(fd.get("id"))]);
  revalidatePath("/admin/arena");
}

/** Review: approve / send back to draft / reject one question or bridge. */
export async function setStatus(fd: FormData) {
  await requireAdmin();
  await ensureArena();
  const status = str(fd, "status") as (typeof STATUSES)[number];
  if (!STATUSES.includes(status)) return;
  await db().query(`UPDATE ${TABLE[kindOf(fd)]} SET status = $1 WHERE id = $2`, [status, Number(fd.get("id"))]);
  revalidatePath("/admin/arena");
}

/** Approve every item waiting for review (optionally one chapter). */
export async function approveAll(fd: FormData) {
  await requireAdmin();
  await ensureArena();
  await db().query(`UPDATE ${TABLE[kindOf(fd)]} SET status = 'approved' WHERE status = 'pending' AND ($1 = '' OR chapter = $1)`, [str(fd, "chapter")]);
  revalidatePath("/admin/arena");
}

/** Add or edit a bridge: the working steps in order (one per line) and wrong steps (one per line). */
export async function savePuzzle(_: any, fd: FormData) {
  await requireAdmin();
  await ensureArena();
  const id = Number(str(fd, "id")) || null;
  const chapter = str(fd, "chapter"), problem = str(fd, "problem");
  const lines = (k: string) => str(fd, k).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const steps = lines("steps"), wrongs = lines("wrongs");
  if (!chapter) return { error: "Choose or type a chapter." };
  if (!problem) return { error: "Type the problem." };
  if (steps.length < 2 || steps.length > 10) return { error: "Give 2 to 10 working steps, one per line." };
  if (wrongs.length > 10) return { error: "Give at most 10 wrong steps." };
  if (new Set([...steps, ...wrongs]).size !== steps.length + wrongs.length) return { error: "Every step must be different, or players can't tell them apart." };
  const st = str(fd, "status") === "draft" ? "draft" : "approved";
  const level = asLevel(str(fd, "level"));
  if (id) await db()`UPDATE arena_puzzles SET chapter = ${chapter}, problem = ${problem}, steps = ${JSON.stringify(steps)}::jsonb, wrongs = ${JSON.stringify(wrongs)}::jsonb, status = ${st}, level = ${level} WHERE id = ${id}`;
  else await db()`INSERT INTO arena_puzzles(chapter, problem, steps, wrongs, status, level) VALUES (${chapter}, ${problem}, ${JSON.stringify(steps)}::jsonb, ${JSON.stringify(wrongs)}::jsonb, ${st}, ${level})`;
  revalidatePath("/admin/arena");
  return { ok: id ? "Bridge updated." : "Bridge added.", at: Date.now(), saved: !id };
}

export async function deletePuzzle(fd: FormData) {
  await requireAdmin();
  await ensureArena();
  await db()`DELETE FROM arena_puzzles WHERE id = ${Number(fd.get("id"))}`;
  revalidatePath("/admin/arena");
}
