import { db } from "./db";
import { isPoints, rank } from "./stats";
export { isPoints };

export type Scope = { cls?: string | null; item?: string | null };

/**
 * Marked work for leaderboards, one row per student per item, for one category:
 * - "task": marked task submissions.
 * - "assessment": marked submissions of assessments run in the app, plus keyed-in marks of assessments run outside it.
 * visibleOnly = only what students can see (returned submissions, published keyed-in assessments).
 * Each row has item = "t<assignment id>" or "a<assessment id>".
 */
export async function markedRows(visibleOnly = false, category: "task" | "assessment" = "task") {
  const inApp = await db()`
    SELECT 't' || a.id AS item, 'app' AS mode, sb.student_id, a.id AS item_id, sb.mark::float AS mark, a.max_mark::float AS max_mark,
           100.0 * sb.mark / a.max_mark AS pct, a.title, a.kind, a.class_code AS task_class, 'mark' AS scale, NULL AS label,
           st.nickname, st.full_name, st.matric, st.class_code
    FROM submissions sb
    JOIN assignments a ON a.id = sb.assignment_id
    JOIN students st ON st.id = sb.student_id
    WHERE sb.mark IS NOT NULL AND st.active AND a.category = ${category} AND (${!visibleOnly} OR sb.status = 'returned')`;
  if (category === "task") return inApp;
  const keyIn = await db()`
    SELECT 'a' || a.id AS item, 'keyin' AS mode, m.student_id, a.id AS item_id, m.mark::float AS mark, a.max_mark::float AS max_mark,
           100.0 * m.mark / a.max_mark AS pct, a.title, a.kind, a.class_code AS task_class, a.scale, m.label,
           st.nickname, st.full_name, st.matric, st.class_code
    FROM assessment_marks m
    JOIN assessments a ON a.id = m.assessment_id
    JOIN students st ON st.id = m.student_id
    WHERE m.mark IS NOT NULL AND st.active AND (${!visibleOnly} OR a.published)`;
  return [...inApp, ...keyIn];
}

/** Leaderboard rows for a scope: one item's % or the average % across marked items (mark items only). */
export function leaderboard(rows: any[], { cls, item }: Scope) {
  const r = rows.filter((x) => (!cls || x.class_code === cls) && (item ? x.item === item : !isPoints(x)));
  const by = new Map<number, any>();
  for (const x of r) {
    const e = by.get(x.student_id) || { student_id: x.student_id, nickname: x.nickname, full_name: x.full_name, matric: x.matric, class_code: x.class_code, pcts: [] as number[], mark: x.mark, max: x.max_mark, label: x.label };
    e.pcts.push(Number(x.pct));
    by.set(x.student_id, e);
  }
  return rank([...by.values()].map((e) => ({ ...e, n: e.pcts.length, score: e.pcts.reduce((a: number, b: number) => a + b, 0) / e.pcts.length })));
}

/** Items (columns) for a category: tasks, or in-app + key-in assessments. */
export async function itemsOf(category: "task" | "assessment") {
  const app = await db()`SELECT 't' || id AS item, 'app' AS mode, 'mark' AS scale, id, title, kind, class_code, target_pka, target_zone1, target_zone2, target_zone3, max_mark::float AS max_mark, published, coalesce(due_at::date, created_at::date) AS on_date
    FROM assignments WHERE category = ${category} ORDER BY due_at NULLS LAST, id`;
  if (category === "task") return app;
  const keyin = await db()`SELECT 'a' || id AS item, 'keyin' AS mode, scale, id, title, kind, class_code, max_mark::float AS max_mark, published, coalesce(held_on, created_at::date) AS on_date
    FROM assessments ORDER BY held_on NULLS LAST, id`;
  return [...app, ...keyin].sort((a, b) => +new Date(a.on_date) - +new Date(b.on_date) || a.item.localeCompare(b.item));
}
