import { db } from "./db";
import { downloadFromDrive, saveMarkedCopy } from "./drive";
import { buildMarkedPdf } from "./merge";

/**
 * The three ways a lecturer returns work, each on its own (task page selection or the Marker):
 *   mark      → status 'returned': the student sees the mark and feedback
 *   annotated → builds <file>_marked.pdf in Drive from the Marker's ink and shows it to the student
 *               (submissions.annotated_returned_at); their original file stays visible beside it
 *   scheme    → the student can open the task's marking scheme (scheme_access row)
 * Each skips students it can't apply to and says why; nothing already returned is taken back.
 */
export type ReturnKind = "mark" | "annotated" | "scheme";
export const RETURN_KINDS: ReturnKind[] = ["mark", "annotated", "scheme"];
type Result = { done: number; skipped: { name: string; why: string }[] };

export async function returnMarks(aid: number, studentIds: number[]): Promise<Result> {
  const rows = await db()`
    SELECT st.id, st.nickname, sb.id AS sub_id, sb.mark, sb.status FROM students st
    LEFT JOIN submissions sb ON sb.student_id = st.id AND sb.assignment_id = ${aid}
    WHERE st.id = ANY(${studentIds}::int[])`;
  const ok = rows.filter((r) => r.sub_id && r.mark !== null).map((r) => r.sub_id as number);
  if (ok.length) await db()`
    UPDATE submissions SET status = 'returned', returned_at = COALESCE(returned_at, now()),
      ai_status = CASE WHEN ai_status IN ('draft', 'error') THEN 'checked' ELSE ai_status END
    WHERE id = ANY(${ok}::int[])`;
  return { done: ok.length, skipped: rows.filter((r) => !(r.sub_id && r.mark !== null)).map((r) => ({ name: r.nickname, why: "no mark yet" })) };
}

/** Build the annotated PDF for one submission and show it to the student. */
export async function returnAnnotatedOne(subId: number): Promise<{ ok: boolean; why?: string }> {
  const sub = (await db()`SELECT id, file_url, annotations, marked_file_url FROM submissions WHERE id = ${subId}`)[0];
  if (!sub) return { ok: false, why: "no submission" };
  if (!sub.file_url?.startsWith("drive:")) return { ok: false, why: "no uploaded file to annotate" };
  if (!Array.isArray(sub.annotations?.items) || !sub.annotations.items.length) return { ok: false, why: "nothing drawn on it yet" };
  const src = await downloadFromDrive(sub.file_url.slice(6));
  const pdf = await buildMarkedPdf(src.bytes, src.mime, sub.annotations);
  const base = src.name.replace(/\.[^.]+$/, "");
  const id = await saveMarkedCopy(pdf, `${base}_marked.pdf`, src.parents[0], sub.marked_file_url?.slice(6));
  await db()`UPDATE submissions SET marked_file_url = ${`drive:${id}`}, annotated_returned_at = now(),
    ai_status = CASE WHEN ai_status IN ('draft', 'error') THEN 'checked' ELSE ai_status END WHERE id = ${subId}`;
  return { ok: true };
}

export async function returnScheme(aid: number, studentIds: number[]): Promise<Result> {
  const a = (await db()`SELECT scheme_url FROM assignments WHERE id = ${aid}`)[0];
  if (!a?.scheme_url) return { done: 0, skipped: [{ name: "All", why: "this task has no marking scheme" }] };
  await db()`
    INSERT INTO scheme_access (assignment_id, student_id) SELECT ${aid}, unnest(${studentIds}::int[])
    ON CONFLICT DO NOTHING`;
  return { done: studentIds.length, skipped: [] };
}
