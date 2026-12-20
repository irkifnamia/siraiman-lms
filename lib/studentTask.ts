import { db } from "./db";
import { driveConnected, uploadSubmission } from "./drive";
import { SUBMIT_TYPES } from "./submit";

/**
 * Special cases on one task, set by the lecturer for chosen students (20 Dec 2026):
 *   reopen          → a personal deadline (task_extensions). Their closing time, late and not-submitted CP follow it.
 *   delete + reopen → removes the student's submission (marks, feedback, annotations; the Drive file is kept) and
 *                     their scheme access, then sets a personal deadline so they can submit again.
 *   submit for them → the lecturer uploads the file; the CP he picks (0 = none) replaces the automatic line (lib/cp.ts).
 */
export async function reopenFor(aid: number, ids: number[], due: string, note: string | null) {
  await db()`
    INSERT INTO task_extensions (assignment_id, student_id, due_at, note)
    SELECT ${aid}, unnest(${ids}::int[]), ${due}, ${note}
    ON CONFLICT (assignment_id, student_id) DO UPDATE SET due_at = EXCLUDED.due_at, note = EXCLUDED.note, created_at = now()`;
  return ids.length;
}

export async function clearOwnDue(aid: number, sid: number) {
  await db()`DELETE FROM task_extensions WHERE assignment_id = ${aid} AND student_id = ${sid}`;
}

export async function deleteAndReopen(aid: number, sid: number, due: string, note: string | null) {
  await db()`DELETE FROM submissions WHERE assignment_id = ${aid} AND student_id = ${sid}`;
  await db()`DELETE FROM scheme_access WHERE assignment_id = ${aid} AND student_id = ${sid}`;
  await reopenFor(aid, [sid], due, note);
}

export async function submitForStudent(aid: number, sid: number, file: File, cp: number): Promise<string | null> {
  const ext = file.name.toLowerCase().split(".").pop() || "";
  if (!SUBMIT_TYPES.includes(file.type) && !["pdf", "jpg", "jpeg", "png", "webp"].includes(ext)) return "Only a PDF or an image (JPG, PNG or WEBP).";
  if (!(await driveConnected())) return "File upload isn't turned on (connect Google Drive in Settings).";
  const [a, st, prev] = await Promise.all([
    db()`SELECT id, title FROM assignments WHERE id = ${aid}`,
    db()`SELECT matric, nickname, class_code FROM students WHERE id = ${sid}`,
    db()`SELECT file_url FROM submissions WHERE assignment_id = ${aid} AND student_id = ${sid}`,
  ]);
  if (!a[0] || !st[0]) return "Task or student not found.";
  if (prev[0]?.file_url) return "This student already has a submission. Use Delete & reopen first if it should be replaced.";
  const dot = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
  const id = await uploadSubmission(file, `${st[0].matric}_${st[0].nickname}${dot}`, st[0].class_code || "", `${a[0].title} (#${aid})`);
  await db()`
    INSERT INTO submissions (assignment_id, student_id, file_url, file_name, submitted_at, status, submitted_by, cp_points)
    VALUES (${aid}, ${sid}, ${`drive:${id}`}, ${file.name}, now(), 'submitted', 'admin', ${cp})
    ON CONFLICT (assignment_id, student_id) DO UPDATE SET file_url = EXCLUDED.file_url, file_name = EXCLUDED.file_name,
      submitted_at = now(), submitted_by = 'admin', cp_points = EXCLUDED.cp_points`;
  return null;
}
