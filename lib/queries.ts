import { db } from "./db";
import { REACH_SQL } from "./target";

export async function studentById(id: number) {
  const r = await db()`SELECT * FROM students WHERE id = ${id}`;
  return r[0];
}

/** Tasks and assessments that reach this student (class + zone/PKA targeting), with the student's submission joined. */
export async function tasksForStudent(sid: number, cls: string) {
  const rows = await db()`
    SELECT a.*, s.id AS sub_id, s.status AS sub_status, s.submitted_at, s.mark, s.feedback, s.returned_at, ex.due_at AS own_due
    FROM assignments a
    JOIN students st ON st.id = ${sid}
    LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ${sid}
      AND (s.file_url IS NOT NULL OR s.status = 'returned')
    LEFT JOIN task_extensions ex ON ex.assignment_id = a.id AND ex.student_id = ${sid}
    WHERE a.published AND ${db().unsafe(REACH_SQL("a", "st"))}
    ORDER BY COALESCE(ex.due_at, a.due_at) NULLS LAST, a.id DESC`;
  return withOwnDue(rows as any[]);
}

/** A personal deadline (from a reopen) replaces the task's deadline everywhere the student sees it; own_due says it is theirs. */
export function withOwnDue<T extends { due_at?: any; own_due?: any }>(rows: T[]): T[] {
  return rows.map((r) => (r.own_due ? { ...r, due_at: r.own_due } : r));
}

export async function announcementsFor(cls: string | null, limit = 50) {
  if (cls === null) return db()`SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT ${limit}`;
  return db()`SELECT * FROM announcements WHERE class_code IS NULL OR class_code = ${cls}
              ORDER BY pinned DESC, created_at DESC LIMIT ${limit}`;
}

export async function planAll() {
  return db()`SELECT * FROM learning_plan ORDER BY week, id`;
}

export async function resourcesFor(cls: string | null) {
  if (cls === null) return db()`SELECT * FROM resources ORDER BY category, created_at DESC`;
  return db()`SELECT * FROM resources WHERE class_code IS NULL OR class_code = ${cls} ORDER BY category, created_at DESC`;
}

/** What a student sees about themselves on Home and My info: last semester's course grade (e.g. SM015) and the lecturer's PKA and zone tags. */
export async function myStatus(sid: number) {
  const [s, r] = await Promise.all([
    db()`SELECT pka, zone1, zone2, zone3 FROM students WHERE id = ${sid}`,
    db()`SELECT sem, course, pspm_grade, pspm_ng::float AS pspm_ng FROM student_results
         WHERE student_id = ${sid} AND (pspm_grade IS NOT NULL OR pspm_ng IS NOT NULL) ORDER BY sem DESC LIMIT 1`,
  ]);
  const t = (s[0] ?? {}) as { pka?: string | null; zone1?: string | null; zone2?: string | null; zone3?: string | null };
  const last = (r[0] ?? null) as { sem: string; course: string | null; pspm_grade: string | null; pspm_ng: number | null } | null;
  return { pka: t.pka ?? null, zone1: t.zone1 ?? null, zone2: t.zone2 ?? null, zone3: t.zone3 ?? null, last };
}
export type MyStatus = Awaited<ReturnType<typeof myStatus>>;
