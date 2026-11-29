import { db } from "./db";

export const NOTE_REASONS = ["Sick (with MC)", "Sick (no MC)", "Family emergency", "Death in family", "Official college activity", "Appointment", "Other"];
export const NOTE_STATUS: Record<string, [string, string]> = {
  pending: ["Waiting for review", "amber"],
  accepted: ["Accepted", "green"],
  rejected: ["Not accepted", "rose"],
};

const COLS = `n.id, n.student_id, to_char(n.start_date,'YYYY-MM-DD') AS start_date, to_char(n.end_date,'YYYY-MM-DD') AS end_date,
  n.reason, n.detail, n.file_url, n.file_name, n.status, n.remark, n.created_at, n.reviewed_at, n.by_lecturer`;

export async function notesForStudent(sid: number) {
  return db().query(`SELECT ${COLS} FROM absence_notes n WHERE n.student_id = $1 ORDER BY n.start_date DESC, n.id DESC`, [sid]);
}

export async function notesList(status: string, cls: string) {
  return db().query(`SELECT ${COLS}, s.full_name, s.nickname, s.matric, s.class_code
    FROM absence_notes n JOIN students s ON s.id = n.student_id
    WHERE ($1 = '' OR n.status = $1) AND ($2 = '' OR s.class_code = $2)
    ORDER BY (n.status = 'pending') DESC, n.start_date DESC, n.id DESC LIMIT 200`, [status, cls]);
}

export async function pendingNotes() {
  return ((await db()`SELECT count(*)::int AS n FROM absence_notes WHERE status = 'pending'`)[0]?.n as number) || 0;
}

export const dayRange = (a: string, b: string) => {
  const f = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
  return a === b ? f(a) : `${f(a)} – ${f(b)}`;
};
