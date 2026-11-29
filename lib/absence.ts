import { db } from "./db";
import { hm } from "./timetable";

export const REASONS = ["Leave", "Medical leave", "Course / training", "Meeting", "Official duty", "Other"];
export const OUTCOMES: [string, string][] = [
  ["replace", "Replacement class"], ["covered", "Covered by another lecturer"], ["selfstudy", "Self-study task"], ["cancelled", "Cancelled (no replacement)"],
];

const SESSION_COLS = `s.id, s.absence_id, s.slot_id, to_char(s.session_date,'YYYY-MM-DD') AS session_date, s.start_min, s.end_min, s.kind, s.label,
  s.class_codes, s.venue, s.outcome, s.covered_by, to_char(s.repl_date,'YYYY-MM-DD') AS repl_date, s.repl_start, s.repl_end, s.repl_venue, s.repl_done`;

export async function absenceList() {
  return db().query(`SELECT a.id, to_char(a.start_date,'YYYY-MM-DD') AS start_date, to_char(a.end_date,'YYYY-MM-DD') AS end_date,
      a.reason, a.note, a.notify,
      count(s.*)::int AS sessions,
      count(s.*) FILTER (WHERE s.outcome='replace' AND NOT s.repl_done AND s.repl_date IS NULL)::int AS owed,
      count(s.*) FILTER (WHERE s.outcome='replace' AND NOT s.repl_done AND s.repl_date IS NOT NULL)::int AS scheduled,
      count(s.*) FILTER (WHERE s.outcome='replace' AND s.repl_done)::int AS done
    FROM absences a LEFT JOIN absence_sessions s ON s.absence_id = a.id
    GROUP BY a.id ORDER BY a.start_date DESC`);
}
export async function absenceById(id: number) {
  const a: any = (await db().query(`SELECT id, to_char(start_date,'YYYY-MM-DD') AS start_date, to_char(end_date,'YYYY-MM-DD') AS end_date, reason, note, notify FROM absences WHERE id = $1`, [id]))[0];
  if (!a) return null;
  const sessions = await db().query(`SELECT ${SESSION_COLS} FROM absence_sessions s WHERE s.absence_id = $1 ORDER BY s.session_date, s.start_min`, [id]);
  return { ...a, sessions } as any;
}
export async function owedCount() {
  return ((await db()`SELECT count(*)::int AS n FROM absence_sessions WHERE outcome='replace' AND NOT repl_done AND repl_date IS NULL`)[0]?.n as number) || 0;
}

/** Notices for students of a class: missed/replaced sessions that are still upcoming or recent (last 2 days). */
export async function noticesForClass(cls: string) {
  return db().query(`SELECT ${SESSION_COLS}, a.reason FROM absence_sessions s JOIN absences a ON a.id = s.absence_id
    WHERE a.notify AND $1 = ANY(s.class_codes)
      AND greatest(s.session_date, coalesce(s.repl_date, s.session_date)) >= (now() AT TIME ZONE 'Asia/Kuala_Lumpur')::date
    ORDER BY s.session_date, s.start_min`, [cls]);
}

export function fmtDay(d: string) {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
}
export const slotTime = (s: number, e: number) => `${hm(s)} – ${hm(e)}`;

/** Every date from start to end (inclusive), as YYYY-MM-DD with its weekday (0=Sun). */
export function eachDay(start: string, end: string) {
  const out: { date: string; dow: number }[] = [];
  for (let t = Date.parse(start + "T00:00:00Z"); t <= Date.parse(end + "T00:00:00Z") && out.length < 62; t += 86400000) {
    const d = new Date(t); out.push({ date: d.toISOString().slice(0, 10), dow: d.getUTCDay() });
  }
  return out;
}
