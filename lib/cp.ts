import { db } from "./db";

/** Class point rules. */
export const CP = { none: -30, late: -20, early: 20, earlyN: 5, request: 10 };
export const SUB_STATUS: Record<string, { label: string; pts: number }> = {
  top5: { label: "First 5", pts: CP.early },
  late: { label: "Late", pts: CP.late },
  none: { label: "Not submitted", pts: CP.none },
};

/**
 * Automatic CP from tasks and assessments, one row per student per item that earns or loses points.
 * Tasks: late (up to 1 day after the deadline) -20; not submitted, or more than 1 day late, -30;
 * first 5 on-time submissions in each class +20. A resubmission moves the student's time, so turns recalculate.
 * Assessments: the lecturer sets each student's submission (First 5 / Late / Not submitted) on the mark sheet.
 */
const AUTO = `
  WITH t AS (SELECT id, title, due_at, class_code FROM assignments WHERE published),
  x AS (
    SELECT s.id AS student_id, s.class_code, t.id AS item_id, t.title, t.due_at, sb.submitted_at,
      CASE WHEN sb.id IS NOT NULL AND (t.due_at IS NULL OR sb.submitted_at <= t.due_at)
        THEN row_number() OVER (PARTITION BY t.id, s.class_code, (sb.id IS NOT NULL AND (t.due_at IS NULL OR sb.submitted_at <= t.due_at)) ORDER BY sb.submitted_at) END AS turn
    FROM students s JOIN t ON t.class_code IS NULL OR t.class_code = s.class_code
    LEFT JOIN submissions sb ON sb.assignment_id = t.id AND sb.student_id = s.id
    WHERE s.active),
  task AS (
    SELECT student_id, 'task' AS src, item_id, title,
      CASE WHEN submitted_at IS NULL AND due_at + interval '1 day' < now() THEN ${CP.none}
           WHEN submitted_at > due_at + interval '1 day' THEN ${CP.none}
           WHEN submitted_at > due_at THEN ${CP.late}
           WHEN turn <= ${CP.earlyN} THEN ${CP.early} END AS points,
      CASE WHEN submitted_at IS NULL AND due_at + interval '1 day' < now() THEN 'Not submitted'
           WHEN submitted_at > due_at + interval '1 day' THEN 'More than 1 day late (counts as not submitted)'
           WHEN submitted_at > due_at THEN 'Late (within 1 day)'
           WHEN turn <= ${CP.earlyN} THEN 'Submitted ' || CASE turn WHEN 1 THEN '1st' WHEN 2 THEN '2nd' WHEN 3 THEN '3rd' ELSE turn || 'th' END END AS why,
      coalesce(submitted_at, due_at) AS at
    FROM x),
  asm AS (
    SELECT m.student_id, 'assessment' AS src, a.id AS item_id, a.title,
      CASE m.sub_status WHEN 'top5' THEN ${CP.early} WHEN 'late' THEN ${CP.late} WHEN 'none' THEN ${CP.none} END AS points,
      CASE m.sub_status WHEN 'top5' THEN 'First 5 to submit' WHEN 'late' THEN 'Late submission' WHEN 'none' THEN 'Not submitted' END AS why,
      coalesce(a.held_on::timestamptz, m.updated_at) AS at
    FROM assessment_marks m JOIN assessments a ON a.id = m.assessment_id JOIN students s ON s.id = m.student_id
    WHERE s.active AND m.sub_status IS NOT NULL)
  SELECT * FROM task WHERE points IS NOT NULL UNION ALL SELECT * FROM asm`;

/** Every CP line for one student, newest first. */
export async function cpHistory(sid: number) {
  return db().query(`
    SELECT src, item_id, title, why, points, at, NULL::int AS id, NULL AS status, NULL AS remark FROM (${AUTO}) a WHERE student_id = $1
    UNION ALL
    SELECT kind, NULL, reason, CASE kind WHEN 'request' THEN 'Class involvement' ELSE 'Added by Sir Aiman' END,
      points, coalesce(class_date::timestamptz, created_at), id, status, remark
    FROM cp_entries WHERE student_id = $1
    ORDER BY at DESC NULLS LAST`, [sid]);
}

/** Totals per student (optionally one class), ranked within class. */
export async function cpBoard(cls = "") {
  return db().query(`
    WITH a AS (SELECT student_id, sum(points)::int AS pts FROM (${AUTO}) z GROUP BY 1),
    e AS (SELECT student_id, sum(points) FILTER (WHERE kind='request')::int AS inv, sum(points) FILTER (WHERE kind='manual')::int AS man
          FROM cp_entries WHERE status = 'approved' GROUP BY 1)
    SELECT s.id, s.nickname, s.full_name, s.matric, s.class_code,
      coalesce(a.pts,0) AS auto, coalesce(e.inv,0) AS involve, coalesce(e.man,0) AS manual,
      coalesce(a.pts,0) + coalesce(e.inv,0) + coalesce(e.man,0) AS total,
      rank() OVER (PARTITION BY s.class_code ORDER BY coalesce(a.pts,0) + coalesce(e.inv,0) + coalesce(e.man,0) DESC) AS rank,
      count(*) OVER (PARTITION BY s.class_code) AS of
    FROM students s LEFT JOIN a ON a.student_id = s.id LEFT JOIN e ON e.student_id = s.id
    WHERE s.active AND ($1 = '' OR s.class_code = $1)
    ORDER BY s.class_code, total DESC, s.nickname`, [cls]);
}

export async function cpRequests(status = "pending") {
  return db().query(`SELECT e.id, e.points, e.reason, to_char(e.class_date,'YYYY-MM-DD') AS class_date, e.status, e.remark, e.created_at,
      s.id AS student_id, s.nickname, s.full_name, s.class_code
    FROM cp_entries e JOIN students s ON s.id = e.student_id
    WHERE e.kind = 'request' AND e.status = $1 ORDER BY e.created_at ${status === "pending" ? "ASC" : "DESC"} LIMIT 100`, [status]);
}

export async function pendingCp() {
  return ((await db()`SELECT count(*)::int AS n FROM cp_entries WHERE status = 'pending'`)[0]?.n as number) || 0;
}

export async function recentManual() {
  return db().query(`SELECT e.id, e.points, e.reason, e.created_at, s.nickname, s.class_code
    FROM cp_entries e JOIN students s ON s.id = e.student_id WHERE e.kind = 'manual' ORDER BY e.created_at DESC LIMIT 15`);
}

export const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** Reward days (top CP student in each class), kept in reward_dates so the lecturer can edit them. */
const todayMYT = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
export const dayLabel = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const daysUntil = (d: string) => Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(todayMYT() + "T00:00:00Z")) / 86400000);

export type RewardDay = { id: number; date: string; note: string | null; given: boolean; winners: any; daysLeft: number; label: string };
export async function rewardDays(): Promise<RewardDay[]> {
  const rows = await db()`SELECT id, to_char(date,'YYYY-MM-DD') AS date, note, given, winners FROM reward_dates ORDER BY date`;
  return (rows as any[]).map((r) => ({ ...r, daysLeft: daysUntil(r.date), label: dayLabel(r.date) }));
}
export async function nextReward(): Promise<RewardDay | null> {
  return (await rewardDays()).find((r) => r.daysLeft >= 0) ?? null;
}
/** Current #1 (ties included) in each class. */
export async function leaders() {
  const rows = await cpBoard("");
  const out: Record<string, { names: string[]; total: number }> = {};
  for (const r of rows as any[]) if (Number(r.rank) === 1) {
    out[r.class_code] ??= { names: [], total: r.total };
    out[r.class_code].names.push(r.nickname);
  }
  return out;
}
