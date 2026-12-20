import { db } from "./db";
import { BRAND } from "@/lib/brand";
import { REACH_SQL } from "./target";

/** Class point rules. */
export const CP = { none: -30, late: -20, early: 20, earlyN: 5, request: 10 };
/**
 * Task rules version 2 (assignments.cp_rules = 2, every task from Mini Task 2 on, and the default for new ones):
 * submission closes CP2.closeMin minutes after the deadline; late (after the deadline, before it closes) CP.late;
 * not submitted CP2.none. First CP.earlyN on time still CP.early. Rules version 1 (older tasks) keeps CP above.
 */
export const CP2 = { none: -50, closeMin: 30 };
/** SQL for the moment a task stops taking submissions (NULL = never closes). Needs columns due_at and cp_rules. */
export const CLOSE_SQL = (t = "") => `CASE WHEN ${t}cp_rules = 2 THEN ${t}due_at + interval '${CP2.closeMin} minutes' END`;
/** A student's own deadline for a task: the personal one the lecturer set when reopening it (task_extensions), else the task's. */
export const DUE_SQL = (a: string, sid: string) =>
  `COALESCE((SELECT ex.due_at FROM task_extensions ex WHERE ex.assignment_id = ${a}.id AND ex.student_id = ${sid}), ${a}.due_at)`;
/** When a task closes (rules 2 only), or null. */
export function closesAt(a: { due_at?: string | Date | null; cp_rules?: number | null }): Date | null {
  if (Number(a.cp_rules) !== 2 || !a.due_at) return null;
  return new Date(new Date(a.due_at).getTime() + CP2.closeMin * 60000);
}
export const isClosed = (a: { due_at?: string | Date | null; cp_rules?: number | null }) => {
  const c = closesAt(a);
  return !!c && c.getTime() <= Date.now();
};

/**
 * Automatic CP from tasks (assessments give none), one row per student per item that earns or loses points.
 * Tasks, rules 2 (cp_rules = 2): submission closes 30 min after the deadline; late (within those 30 min) -20; not submitted -50
 * (a submission after closing, e.g. one recorded later, counts as not submitted).
 * A personal deadline (task_extensions, when the lecturer reopens a task for a student) replaces the task's deadline for that student.
 * Submitted by the lecturer for a student (submitted_by = 'admin'): the CP he chose (cp_points; 0 = no line) replaces the automatic line, and it takes no first-5 turn.
 * Tasks, rules 1 (older tasks): late (up to 1 day after the deadline) -20; not submitted, or more than 1 day late, -30.
 * Only students a task reaches (its class and any zone/PKA filters, lib/target.ts) get these lines.
 * Both: first 5 on-time submissions in each class +20 (counted among the students the task reaches). A resubmission moves the student's time, so turns recalculate.
 * Assessments never give or take CP (his rule, 20 Dec 2026): in-app assessments (assignments.category = 'assessment') are left out here,
 * and marks-only assessments have no CP lines (any old assessment_marks.sub_status is ignored).
 */
const AUTO = `
  WITH t AS (SELECT id, title, due_at, class_code, target_pka, target_zone1, target_zone2, target_zone3, category, cp_rules,
      CASE WHEN cp_rules = 2 THEN interval '${CP2.closeMin} minutes' ELSE interval '1 day' END AS grace,
      CASE WHEN cp_rules = 2 THEN ${CP2.none} ELSE ${CP.none} END AS none_pts
    FROM assignments WHERE published AND category IS DISTINCT FROM 'assessment'),
  x AS (
    SELECT s.id AS student_id, s.class_code, t.id AS item_id, t.title, COALESCE(ex.due_at, t.due_at) AS due_at, t.category, t.cp_rules, t.grace, t.none_pts,
      sb.submitted_at, sb.cp_points, sb.submitted_by,
      CASE WHEN sb.id IS NOT NULL AND sb.submitted_by IS DISTINCT FROM 'admin' AND (COALESCE(ex.due_at, t.due_at) IS NULL OR sb.submitted_at <= COALESCE(ex.due_at, t.due_at))
        THEN row_number() OVER (PARTITION BY t.id, s.class_code, (sb.id IS NOT NULL AND sb.submitted_by IS DISTINCT FROM 'admin' AND (COALESCE(ex.due_at, t.due_at) IS NULL OR sb.submitted_at <= COALESCE(ex.due_at, t.due_at))) ORDER BY sb.submitted_at) END AS turn
    FROM students s JOIN t ON ${REACH_SQL("t", "s")}
    LEFT JOIN task_extensions ex ON ex.assignment_id = t.id AND ex.student_id = s.id
    LEFT JOIN submissions sb ON sb.assignment_id = t.id AND sb.student_id = s.id
    WHERE s.active),
  task AS (
    SELECT student_id, 'task' AS src, item_id, title,
      CASE WHEN submitted_by = 'admin' THEN NULLIF(cp_points, 0)
           WHEN submitted_at IS NULL AND due_at + grace < now() THEN none_pts
           WHEN submitted_at > due_at + grace THEN none_pts
           WHEN submitted_at > due_at THEN ${CP.late}
           WHEN turn <= ${CP.earlyN} THEN ${CP.early} END AS points,
      CASE WHEN submitted_by = 'admin' THEN 'Submitted by ${BRAND.teacher.replace(/'/g, "''")} for you'
           WHEN submitted_at IS NULL AND due_at + grace < now() THEN 'Not submitted'
           WHEN submitted_at > due_at + grace THEN CASE WHEN cp_rules = 2 THEN 'Submitted after closing (counts as not submitted)' ELSE 'More than 1 day late (counts as not submitted)' END
           WHEN submitted_at > due_at THEN CASE WHEN cp_rules = 2 THEN 'Late (within ${CP2.closeMin} min)' ELSE 'Late (within 1 day)' END
           WHEN turn <= ${CP.earlyN} THEN 'Submitted ' || CASE turn WHEN 1 THEN '1st' WHEN 2 THEN '2nd' WHEN 3 THEN '3rd' ELSE turn || 'th' END END AS why,
      CASE WHEN submitted_at IS NULL THEN due_at + grace ELSE submitted_at END AS at,
      category AS cat
    FROM x),
  u AS (SELECT * FROM task WHERE points IS NOT NULL)
  SELECT u.student_id, u.src, u.item_id, u.title, coalesce(j.points, u.points) AS points,
    CASE WHEN j.points IS NULL THEN u.why ELSE u.why || ' · adjusted' || coalesce(': ' || j.note, '') END AS why,
    u.at, u.points AS auto_points, (j.points IS NOT NULL) AS adjusted, u.cat
  FROM u LEFT JOIN cp_adjust j ON j.student_id = u.student_id AND j.src = u.src AND j.item_id = u.item_id`;

/** Every CP line for one student, newest first. */
export async function cpHistory(sid: number) {
  return db().query(`
    SELECT src, item_id, title, why, points, at, NULL::int AS id, NULL AS status, NULL AS remark, auto_points, adjusted, NULL AS class_date, cat FROM (${AUTO}) a WHERE student_id = $1
    UNION ALL
    SELECT kind, NULL, reason, CASE kind WHEN 'request' THEN 'Class involvement' ELSE 'Added by ' || $2::text END,
      points, coalesce(class_date::timestamptz, created_at), id, status, remark, NULL::int, false, to_char(class_date,'YYYY-MM-DD'), 'cp'
    FROM cp_entries WHERE student_id = $1
    ORDER BY at DESC NULLS LAST`, [sid, BRAND.teacher]);
}

export type Window = { from: string | null; to: string | null };
// Points belong to a round by when they happened (Malaysia dates): after the previous reward day, up to and including this one.
const IN_WIN = (col: string) => `($2::date IS NULL OR ${col} >= (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Kuala_Lumpur'))
  AND ($3::date IS NULL OR ${col} < (($3::date + 1)::timestamp AT TIME ZONE 'Asia/Kuala_Lumpur'))`;

/** Totals per student (optionally one class, optionally one round), ranked within class. */
export async function cpBoard(cls = "", win: Window = { from: null, to: null }) {
  return db().query(`
    WITH a AS (SELECT student_id, sum(points)::int AS pts, coalesce(sum(points) FILTER (WHERE cat = 'task'),0)::int AS tk
      FROM (${AUTO}) z WHERE ${IN_WIN("at")} GROUP BY 1),
    e AS (SELECT student_id, sum(points) FILTER (WHERE kind='request')::int AS inv, sum(points) FILTER (WHERE kind='manual')::int AS man
          FROM cp_entries WHERE status = 'approved'
            AND ${IN_WIN("coalesce(class_date::timestamp AT TIME ZONE 'Asia/Kuala_Lumpur', created_at)")} GROUP BY 1)
    SELECT s.id, s.nickname, s.full_name, s.matric, s.class_code,
      coalesce(a.pts,0) AS auto, coalesce(a.tk,0) AS auto_task, coalesce(e.inv,0) AS involve, coalesce(e.man,0) AS manual,
      coalesce(a.pts,0) + coalesce(e.inv,0) + coalesce(e.man,0) AS total,
      rank() OVER (PARTITION BY s.class_code ORDER BY coalesce(a.pts,0) + coalesce(e.inv,0) + coalesce(e.man,0) DESC) AS rank,
      count(*) OVER (PARTITION BY s.class_code) AS of
    FROM students s LEFT JOIN a ON a.student_id = s.id LEFT JOIN e ON e.student_id = s.id
    WHERE s.active AND ($1 = '' OR s.class_code = $1)
    ORDER BY s.class_code, total DESC, s.nickname`, [cls, win.from, win.to]);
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

export type RewardDay = { id: number; date: string; note: string | null; given: boolean; winners: any; kind: string; daysLeft: number; label: string; no?: number; from?: string | null };
export async function rewardDays(): Promise<RewardDay[]> {
  const rows = await db()`SELECT id, to_char(date,'YYYY-MM-DD') AS date, note, given, winners, kind FROM reward_dates ORDER BY date`;
  let no = 0, prev: string | null = null;
  return (rows as any[]).map((r) => {
    const d: RewardDay = { ...r, daysLeft: daysUntil(r.date), label: dayLabel(r.date) };
    if (r.kind === "round") { d.no = ++no; d.from = prev; prev = r.date; }
    return d;
  });
}
/** The round in progress (next round reward day), or null when all rounds are over. */
export async function nextReward(): Promise<RewardDay | null> {
  return (await rewardDays()).find((r) => r.kind === "round" && r.daysLeft >= 0) ?? null;
}
export const roundWindow = (r: RewardDay): Window => ({ from: r.from ?? null, to: r.date });
/** Most recent round whose winners have been recorded. */
export async function lastRecordedRound(): Promise<RewardDay | null> {
  return (await rewardDays()).filter((r) => r.kind === "round" && r.given && r.daysLeft <= 0).pop() ?? null;
}
/** Current #1 (ties included) in each class — for a round, or overall when no window. A tie is settled later with a Reward Showdown (lib/showdown.ts). */
export async function leaders(win?: Window) {
  const rows = await cpBoard("", win);
  const out: Record<string, { names: string[]; ids: number[]; total: number }> = {};
  for (const r of rows as any[]) if (Number(r.rank) === 1 && r.total > 0) {
    out[r.class_code] ??= { names: [], ids: [], total: r.total };
    out[r.class_code].names.push(r.nickname);
    out[r.class_code].ids.push(r.id);
  }
  return out;
}
