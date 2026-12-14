"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ensureArena } from "@/lib/arena";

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
  if (id) await db()`UPDATE arena_questions SET chapter = ${chapter}, question = ${question}, options = ${options}::jsonb, answer = ${answer}, time_limit = ${limit} WHERE id = ${id}`;
  else await db()`INSERT INTO arena_questions(chapter, question, options, answer, time_limit) VALUES (${chapter}, ${question}, ${options}::jsonb, ${answer}, ${limit})`;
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
  if (!cls) return { error: "Choose a class." };
  const qs = (await db()`SELECT id FROM arena_questions WHERE (${chapter} = '' OR chapter = ${chapter})
    ORDER BY CASE WHEN ${shuffle}::boolean THEN random() ELSE 0 END, id LIMIT ${count}`) as { id: number }[];
  if (!qs.length) return { error: chapter ? `No questions in "${chapter}" yet. Add some in the question bank below.` : "The question bank is empty. Add questions below first." };
  await db()`UPDATE arena_rooms SET status = 'closed' WHERE class_code = ${cls} AND status <> 'closed'`;
  const r = await db()`INSERT INTO arena_rooms(class_code, title, q_ids) VALUES (${cls}, ${chapter || "Mixed chapters"}, ${qs.map((q) => q.id)}::int[]) RETURNING id`;
  redirect(`/admin/arena/${r[0].id}`);
}
