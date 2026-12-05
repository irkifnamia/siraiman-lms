"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { PREVIEW_MSG, requireStudent } from "@/lib/auth";
import { submitWork } from "@/lib/submit";
import { BRAND } from "@/lib/brand";

export async function submitTask(prev: any, fd: FormData) {
  try {
    const st = await requireStudent();
    if (st.preview) return { error: PREVIEW_MSG };
    return await submitWork(st, fd);
  } catch (e: any) {
    if (String(e?.digest || "").startsWith("NEXT_")) throw e;
    console.error("submitTask failed", e);
    return { error: "Upload failed on the server. Please try again in a minute." };
  }
}

export async function submitInfo(_: any, fd: FormData) {
  const s = await requireStudent();
  if (s.preview) return { error: PREVIEW_MSG };
  const rid = Number(fd.get("request_id"));
  const { requestsForStudent, validateAnswers } = await import("@/lib/info");
  const r = (await requestsForStudent(s.sid, s.cls!)).find((x: any) => x.id === rid);
  if (!r) return { error: "This request isn't for you." };
  if (!r.open) return { error: "This request is closed." };
  const raw: Record<string, string> = {};
  for (const f of r.fields) raw[f.id] = String(fd.get(`f_${f.id}`) ?? "");
  const v = validateAnswers(r.fields, raw);
  if ("error" in v) return { error: v.error };
  await db()`INSERT INTO info_responses(request_id, student_id, answers, updated_at)
    VALUES (${rid}, ${s.sid}, ${JSON.stringify(v.answers)}::jsonb, now())
    ON CONFLICT (request_id, student_id) DO UPDATE SET answers = EXCLUDED.answers, updated_at = now()`;
  revalidatePath("/info");
  revalidatePath(`/info/${rid}`);
  return { ok: "Saved. You can update your answers until the request closes.", at: Date.now() };
}

export async function withdrawNote(fd: FormData) {
  const s = await requireStudent();
  await db()`DELETE FROM absence_notes WHERE id = ${Number(fd.get("id"))} AND student_id = ${s.sid} AND status = 'pending'`;
  revalidatePath("/absence");
}

/** Student asks for class points for taking part in class. */
export async function requestCp(_: any, fd: FormData) {
  const s = await requireStudent();
  if (s.preview) return { error: "In Student view, add points from Class points → Key in instead." };
  const reason = String(fd.get("reason") || "").trim(), date = String(fd.get("class_date") || "");
  if (reason.length < 3) return { error: "Say what you did in class." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose the class date." };
  const dup = await db()`SELECT 1 FROM cp_entries WHERE student_id = ${s.sid} AND kind = 'request' AND status = 'pending' AND class_date = ${date} AND lower(reason) = lower(${reason})`;
  if (dup.length) return { error: "You've already sent this request." };
  await db()`INSERT INTO cp_entries(student_id, points, reason, kind, status, class_date) VALUES (${s.sid}, 0, ${reason.slice(0, 300)}, 'request', 'pending', ${date})`;
  revalidatePath("/cp");
  return { ok: `Request sent to ${BRAND.teacher}.`, at: Date.now() };
}

export async function withdrawCp(fd: FormData) {
  const s = await requireStudent();
  if (s.preview) return;
  await db()`DELETE FROM cp_entries WHERE id = ${Number(fd.get("id"))} AND student_id = ${s.sid} AND status = 'pending'`;
  revalidatePath("/cp");
}
