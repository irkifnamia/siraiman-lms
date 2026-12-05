import { db } from "./db";
import { BRAND } from "./brand";

export type Slot = { id: number; day: number; start_min: number; end_min: number; kind: string; label: string; class_codes: string[]; venue: string | null };
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Colour per class, by its position in BRAND.classes; lectures share one colour. Kept in one place so every view matches. */
const CLASS_PALETTE = [
  { bar: "bg-brand-500", bg: "bg-brand-50", text: "text-brand-800", dot: BRAND.colors.accent },
  { bar: "bg-sky-500", bg: "bg-sky-50", text: "text-sky-800", dot: "#0ea5e9" },
  { bar: "bg-marigold", bg: "bg-amber-50", text: "text-amber-900", dot: "#f2b33d" },
  { bar: "bg-emerald-500", bg: "bg-emerald-50", text: "text-emerald-800", dot: "#10b981" },
];
const LECTURE = { bar: "bg-violet-500", bg: "bg-violet-50", text: "text-violet-800", dot: "#8b5cf6" };
const OTHER = { bar: "bg-slate-400", bg: "bg-slate-50", text: "text-slate-700", dot: "#94a3b8" };
export const colorOf = (s: Pick<Slot, "kind" | "label">) => {
  if (s.kind === "Lecture") return LECTURE;
  const i = BRAND.classes.indexOf(s.label);
  return i < 0 ? OTHER : CLASS_PALETTE[i % CLASS_PALETTE.length];
};

export const hm = (m: number) => {
  const h = Math.floor(m / 60), mm = m % 60, h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2, "0")}${h < 12 ? " am" : " pm"}`;
};
export const range = (s: Slot) => `${hm(s.start_min)} – ${hm(s.end_min)}`;

/** Now in Malaysia time as {day, min}. */
export function nowMYT() {
  const d = new Date(Date.now() + 8 * 3600000);
  return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

export async function allSlots(): Promise<Slot[]> {
  return (await db()`SELECT * FROM timetable_slots ORDER BY day, start_min`) as Slot[];
}
export async function slotsForClass(cls: string): Promise<Slot[]> {
  return (await db()`SELECT * FROM timetable_slots WHERE ${cls} = ANY(class_codes) ORDER BY day, start_min`) as Slot[];
}

/** Current slot (if in session) and the next upcoming one, wrapping round the week. */
export function nowAndNext(slots: Slot[]) {
  const { day, min } = nowMYT();
  const t = day * 1440 + min;
  const abs = (s: Slot) => s.day * 1440 + s.start_min;
  const current = slots.find((s) => s.day === day && s.start_min <= min && min < s.end_min) || null;
  const sorted = [...slots].sort((a, b) => abs(a) - abs(b));
  const next = sorted.find((s) => abs(s) > t) || sorted[0] || null;
  const today = slots.filter((s) => s.day === day);
  return { current, next, today, day, min };
}

export type TodayItem = {
  start: number; end: number; label: string; kind: string; venue: string | null;
  type: "class" | "missed" | "replacement"; note?: string;
};

/** Lecturer's classes today (Malaysia time): timetable minus recorded absences, plus replacement classes. */
export async function todaySchedule(): Promise<{ items: TodayItem[]; date: string; min: number }> {
  const { day, min } = nowMYT();
  const date = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const [slots, missed, repl] = await Promise.all([
    db()`SELECT * FROM timetable_slots WHERE day = ${day} ORDER BY start_min`,
    db()`SELECT s.slot_id, s.start_min, s.outcome, s.covered_by, to_char(s.repl_date,'YYYY-MM-DD') AS repl_date, s.repl_start
      FROM absence_sessions s WHERE s.session_date = ${date}`,
    db()`SELECT s.repl_start, s.repl_end, s.repl_venue, array_agg(DISTINCT s.label ORDER BY s.label) AS labels, bool_or(s.kind = 'Lecture') AS lecture
      FROM absence_sessions s WHERE s.outcome = 'replace' AND s.repl_date = ${date} AND s.repl_start IS NOT NULL
      GROUP BY 1, 2, 3`,
  ]);
  const items: TodayItem[] = (slots as Slot[]).map((s) => {
    const m: any = (missed as any[]).find((x) => x.slot_id === s.id || (x.slot_id == null && x.start_min === s.start_min));
    if (!m) return { start: s.start_min, end: s.end_min, label: s.label, kind: s.kind, venue: s.venue, type: "class" };
    const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
    const note = m.outcome === "covered" ? `Covered${m.covered_by ? ` by ${m.covered_by}` : ""}`
      : m.outcome === "selfstudy" ? "Self-study" : m.outcome === "cancelled" ? "Cancelled"
      : m.repl_date ? `Replacement ${fmt(m.repl_date)}${m.repl_start != null ? `, ${hm(m.repl_start)}` : ""}` : "Replacement not set yet";
    return { start: s.start_min, end: s.end_min, label: s.label, kind: s.kind, venue: s.venue, type: "missed", note };
  });
  for (const r of repl as any[])
    items.push({ start: r.repl_start, end: r.repl_end ?? r.repl_start + 60, label: r.labels.join(" + "), kind: r.lecture ? "Lecture" : "Tutorial", venue: r.repl_venue, type: "replacement" });
  items.sort((a, b) => a.start - b.start);
  return { items, date, min };
}
