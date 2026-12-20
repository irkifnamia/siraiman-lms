import { revalidatePath } from "next/cache";
import { db } from "./db";
import { driveConnected, uploadSubmission } from "./drive";
import { CP2, DUE_SQL } from "./cp";
import { fmtDate } from "./format";
import { REACH_SQL } from "./target";

export const SUBMIT_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const SUBMIT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";
function isAllowedFile(f: File) {
  const ext = f.name.toLowerCase().split(".").pop() || "";
  return SUBMIT_TYPES.includes(f.type) || ["pdf", "jpg", "jpeg", "png", "webp"].includes(ext);
}

/** When this task stops taking this student's work (rules 2: 30 min after their own deadline), in SQL with aliases a (assignments) and st (students). */
const CLOSE_OWN = `CASE WHEN a.cp_rules = 2 THEN ${DUE_SQL("a", "st.id")} + interval '${CP2.closeMin} minutes' END`;

/** Core of a student submission, shared by the server action and /api/submit. */
export async function submitWork(s: { sid: number; cls?: string }, fd: FormData): Promise<{ ok?: string; error?: string }> {
  const aid = Number(fd.get("assignment_id"));
  const note = String(fd.get("note") || "").trim() || null;
  const file = fd.get("file") as File | null;

  // Only a task that reaches this student (class + zone/PKA targeting) takes their submission.
  // The student's own deadline counts: a personal one from a reopen (task_extensions), else the task's.
  const a = (await db().query(`SELECT a.*, ${CLOSE_OWN} AS closes_at, (${CLOSE_OWN} <= now()) AS closed
    FROM assignments a JOIN students st ON st.id = $2 WHERE a.id = $1 AND a.published AND ${REACH_SQL("a", "st")}`, [aid, s.sid]))[0];
  if (!a) return { error: "Task not found." };
  // Tasks on rules 2 stop taking submissions (and resubmissions) 30 minutes after the deadline.
  if (a.closed) return { error: `Submission closed at ${fmtDate(a.closes_at, true)} (${CP2.closeMin} minutes after the deadline).` };
  const prev = (await db()`SELECT status, annotated_returned_at FROM submissions WHERE assignment_id = ${aid} AND student_id = ${s.sid}`)[0];
  if (prev?.status === "returned" || prev?.annotated_returned_at) return { error: "This task has already been marked and returned." };
  if ((await db()`SELECT 1 FROM scheme_access WHERE assignment_id = ${aid} AND student_id = ${s.sid}`).length)
    return { error: "The marking scheme has been shared with you, so this task can't be submitted again." };

  let fileUrl: string | null = null;
  let fileName: string | null = null;
  try {
    // Files only (PDF or a photo), no links, so every submission can be opened, annotated and marked.
    if (file && file.size > 0) {
      if (!isAllowedFile(file)) return { error: "Only a PDF or an image (JPG, PNG or WEBP) can be submitted." };
      if (!(await driveConnected())) return { error: "File upload isn't turned on yet. Tell your lecturer." };
      const st = (await db()`SELECT matric, nickname FROM students WHERE id = ${s.sid}`)[0];
      const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
      fileName = `${st.matric}_${st.nickname}${ext}`;
      const id = await uploadSubmission(file, fileName, s.cls || "", `${a.title} (#${a.id})`);
      fileUrl = `drive:${id}`;
      fileName = file.name;
    } else return { error: "Attach your work as a PDF or an image." };
  } catch (e: any) {
    return { error: e.message || "Upload failed." };
  }

  // Checked again on the insert, so an upload that finishes after closing time is refused too.
  const saved = await db().query(`
    INSERT INTO submissions (assignment_id, student_id, file_url, file_name, note, submitted_at, status)
    SELECT $1::int, $2::int, $3::text, $4::text, $5::text, now(), 'submitted'
    WHERE NOT EXISTS (SELECT 1 FROM assignments a JOIN students st ON st.id = $2::int WHERE a.id = $1::int AND ${CLOSE_OWN} <= now())
    ON CONFLICT (assignment_id, student_id) DO UPDATE
      SET file_url = EXCLUDED.file_url, file_name = EXCLUDED.file_name, note = EXCLUDED.note, submitted_at = now(), submitted_by = NULL, cp_points = NULL
    RETURNING id`, [aid, s.sid, fileUrl, fileName, note]);
  if (!saved.length) return { error: `Submission closed at ${fmtDate(a.closes_at, true)} (${CP2.closeMin} minutes after the deadline).` };
  revalidatePath(`/tasks/${aid}`);
  revalidatePath("/tasks");
  return { ok: a.closes_at ? `Submitted. You can resubmit until it's marked or until ${fmtDate(a.closes_at, true)}, when submission closes.` : "Submitted. You can resubmit until it's marked." };
}

