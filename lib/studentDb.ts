import { REACH_SQL, reaches } from "./target";
import { db } from "./db";
import { markedRows } from "./analysis";
import { cpBoard } from "./cp";
import { isPoints, r1 } from "./stats";
import { tagRank } from "./tags";

/**
 * Student database (admin): every student's academic record in one place, to plan intervention.
 * Background (SPM, earlier matriculation grades), past semester results (student_results), this semester's
 * assessments and tasks, class points and absence reports, plus simple flags that point at students who may need help.
 */

/** One past-semester result line. Read as JSON so newer columns (trial, PSPM) show when the database has them. */
export type SemRow = {
  sem: string; course?: string | null; pngs?: number | null; gabungan?: string | null;
  trial_mark?: number | null; trial_grade?: string | null; pspm_grade?: string | null; pspm_ng?: number | null;
};

export type Rec = {
  id: number; matric: string; full_name: string; nickname: string | null; class_code: string | null; system: string | null; active: boolean;
  spm_addmath: string | null; spm_math: string | null; dm015: string | null; dm025: string | null; notes: string | null;
  pka: string | null; zone1: string | null; zone2: string | null; zone3: string | null;
  sems: SemRow[];
  /** Latest semester line (highest SEM number), for the list columns. */
  last: SemRow | null;
  asmAvg: number | null; asmN: number;
  taskAvg: number | null; taskN: number;
  due: number; done: number; late: number; missing: number;
  cp: number; cpRank: number | null; cpOf: number | null;
  absences: number;
  flags: Flag[];
  /** One cell per task / assessment column, keyed by Item.key ("t12" = task or in-app assessment, "a3" = marks-only assessment). */
  cells: Record<string, Cell>;
};

/** A task or assessment shown as its own column on the Student database. */
export type Item = {
  key: string; group: "assessment" | "task"; title: string; kind: string; max: number; scale: "mark" | "points";
  on: string | null; published: boolean;
};
/**
 * One student's result for one item:
 * mark (marked, with %), points (grade point item, e.g. "A- · 3.67"), sent (submitted, not marked yet),
 * missing (submission closed, nothing sent), open (deadline not reached or still in the late window),
 * pending (marks-only assessment with no mark yet), na (the item is not for this student: other class, or zone/PKA filters).
 */
export type Cell =
  | { k: "mark"; mark: number; max: number; pct: number }
  | { k: "points"; value: number | null; label: string | null }
  | { k: "sent" } | { k: "missing" } | { k: "open" } | { k: "pending" } | { k: "na" };

/** Sort value of a cell: % (or points) ascending; missing sorts below every mark; the rest go last. */
export function cellValue(c: Cell | undefined): number | null {
  if (!c) return null;
  if (c.k === "mark") return c.pct;
  if (c.k === "points") return c.value;
  if (c.k === "missing") return -1;
  return null;
}

/** All task and assessment columns, plus each student's cell for every one. */
export async function itemCells(students: any[]) {
  const [apps, subs, keyins, marks, exts] = await Promise.all([
    db()`SELECT * FROM assignments WHERE published AND category IN ('task', 'assessment') ORDER BY due_at NULLS LAST, id`,
    db()`SELECT sb.assignment_id, sb.student_id, sb.mark::float AS mark, sb.submitted_at, sb.status FROM submissions sb
         JOIN assignments a ON a.id = sb.assignment_id WHERE a.published`,
    db()`SELECT id, title, kind, class_code, max_mark::float AS max_mark, scale, published, held_on, created_at FROM assessments ORDER BY held_on NULLS LAST, id`,
    db()`SELECT assessment_id, student_id, mark::float AS mark, label FROM assessment_marks`,
    db()`SELECT assignment_id, student_id, due_at FROM task_extensions`,
  ]);
  const own = new Map((exts as any[]).map((r) => [`${r.assignment_id}|${r.student_id}`, r.due_at]));
  const items: Item[] = [
    ...(keyins as any[]).map((a) => ({ key: `a${a.id}`, group: "assessment" as const, title: a.title, kind: a.kind, max: Number(a.max_mark),
      scale: (a.scale === "points" ? "points" : "mark") as "mark" | "points", on: (a.held_on ?? a.created_at)?.toISOString?.() ?? null, published: a.published })),
    ...(apps as any[]).map((a) => ({ key: `t${a.id}`, group: (a.category === "assessment" ? "assessment" : "task") as "assessment" | "task", title: a.title, kind: a.kind,
      max: Number(a.max_mark), scale: "mark" as const, on: (a.due_at ?? a.created_at)?.toISOString?.() ?? null, published: true })),
  ].sort((x, y) => (x.group === y.group ? 0 : x.group === "assessment" ? -1 : 1) || String(x.on).localeCompare(String(y.on)) || x.key.localeCompare(y.key));

  const sub = new Map((subs as any[]).map((r) => [`${r.assignment_id}|${r.student_id}`, r]));
  const mk = new Map((marks as any[]).map((r) => [`${r.assessment_id}|${r.student_id}`, r]));
  const now = Date.now();
  const cells = new Map<number, Record<string, Cell>>();
  for (const s of students) {
    const row: Record<string, Cell> = {};
    for (const a of apps as any[]) {
      const key = `t${a.id}`;
      if (!reaches(a, s)) { row[key] = { k: "na" }; continue; }
      const sb = sub.get(`${a.id}|${s.id}`);
      if (sb && sb.mark !== null) row[key] = { k: "mark", mark: sb.mark, max: Number(a.max_mark), pct: r1((100 * sb.mark) / Number(a.max_mark))! };
      else if (sb) row[key] = { k: "sent" };
      else {
        const due = own.get(`${a.id}|${s.id}`) ?? a.due_at;
        const close = due ? new Date(due).getTime() + (Number(a.cp_rules) === 2 ? 30 * 60e3 : 24 * 3600e3) : null;
        row[key] = close !== null && close < now ? { k: "missing" } : { k: "open" };
      }
    }
    for (const a of keyins as any[]) {
      const key = `a${a.id}`;
      if (a.class_code && a.class_code !== s.class_code) { row[key] = { k: "na" }; continue; }
      const m = mk.get(`${a.id}|${s.id}`);
      if (!m || (m.mark === null && !m.label)) row[key] = { k: "pending" };
      else if (a.scale === "points") row[key] = { k: "points", value: m.mark, label: m.label };
      else row[key] = { k: "mark", mark: m.mark, max: Number(a.max_mark), pct: r1((100 * m.mark) / Number(a.max_mark))! };
    }
    cells.set(s.id, row);
  }
  return { items, cells };
}

/** Flag rules. Change the numbers here to make a flag stricter or looser (the Guide lists them). */
export const FLAG_RULES = {
  low_asm: { label: "Assessment below 50%", short: "Assessment", pct: 50 },
  low_task: { label: "Task average below 50%", short: "Tasks", pct: 50 },
  missing: { label: "2 or more tasks not submitted", short: "Missing", n: 2 },
  low_pspm: { label: "Last semester's course grade point (e.g. SM015 NG) below 3.00", short: "Course NG", ng: 3 },
  low_pngs: { label: "Last semester's PNGS (e.g. PNGS 1) below 3.00", short: "PNGS", pngs: 3 },
  low_spm: { label: "SPM Add Math below C (no credit)", short: "SPM AM" },
  neg_cp: { label: "Class points below 0", short: "CP" },
} as const;
export type Flag = keyof typeof FLAG_RULES;

const SPM_OK = new Set(["A+", "A", "A-", "B+", "B", "C+", "C"]); // SPM credit and above
const n = (v: any) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const semNo = (s: string) => Number(String(s).match(/\d+/)?.[0] ?? 0);

export function flagsOf(r: Omit<Rec, "flags">): Flag[] {
  const f: Flag[] = [];
  if (r.asmAvg !== null && r.asmAvg < FLAG_RULES.low_asm.pct) f.push("low_asm");
  if (r.taskAvg !== null && r.taskAvg < FLAG_RULES.low_task.pct) f.push("low_task");
  if (r.missing >= FLAG_RULES.missing.n) f.push("missing");
  const ng = n(r.last?.pspm_ng);
  if (ng !== null && ng < FLAG_RULES.low_pspm.ng) f.push("low_pspm");
  const p = n(r.last?.pngs);
  if (p !== null && p < FLAG_RULES.low_pngs.pngs) f.push("low_pngs");
  if (r.spm_addmath && !SPM_OK.has(r.spm_addmath.trim().toUpperCase())) f.push("low_spm");
  if (r.cp < 0) f.push("neg_cp");
  return f;
}

/** Average % per student from marked rows (mark items only; points items such as a grade point stay out). */
function avgBy(rows: any[]) {
  const m = new Map<number, number[]>();
  for (const x of rows) if (!isPoints(x)) m.set(x.student_id, [...(m.get(x.student_id) ?? []), Number(x.pct)]);
  return new Map([...m].map(([k, v]) => [k, { avg: r1(v.reduce((a, b) => a + b, 0) / v.length), n: v.length }]));
}

/** Past semester lines per student, oldest first. */
export async function semRows(sid?: number) {
  const rows = await db().query(
    `SELECT r.student_id, to_jsonb(r) AS j FROM student_results r WHERE ($1::int IS NULL OR r.student_id = $1)`, [sid ?? null]);
  const by = new Map<number, SemRow[]>();
  for (const { student_id, j } of rows as any[]) {
    const s: SemRow = {
      sem: j.sem, course: j.course ?? null, gabungan: j.gabungan ?? null, pngs: n(j.pngs),
      trial_mark: n(j.trial_mark), trial_grade: j.trial_grade ?? null, pspm_grade: j.pspm_grade ?? null, pspm_ng: n(j.pspm_ng),
    };
    by.set(student_id, [...(by.get(student_id) ?? []), s]);
  }
  for (const v of by.values()) v.sort((a, b) => semNo(a.sem) - semNo(b.sem) || String(a.course ?? "").localeCompare(String(b.course ?? "")));
  return by;
}

/** Latest semester's line; when one semester has several course lines, the one with PNGS/Gabungan wins, PSPM/trial filled from any. */
export function lastSem(rows: SemRow[] | undefined): SemRow | null {
  if (!rows?.length) return null;
  const top = Math.max(...rows.map((r) => semNo(r.sem)));
  const same = rows.filter((r) => semNo(r.sem) === top);
  const pick = <K extends keyof SemRow>(k: K) => same.find((r) => r[k] !== null && r[k] !== undefined)?.[k] ?? null;
  return { sem: same[0].sem, course: pick("course"), pngs: pick("pngs") as any, gabungan: pick("gabungan") as any,
    trial_mark: pick("trial_mark") as any, trial_grade: pick("trial_grade") as any, pspm_grade: pick("pspm_grade") as any, pspm_ng: pick("pspm_ng") as any };
}

/** Task submission counts per student: tasks past their deadline, submitted, late, and not submitted (as for CP: once the task closes, 30 min after the deadline, or 1 day after it for older tasks). */
async function taskCounts() {
  const rows = await db()`
    SELECT s.id AS student_id,
      count(*) FILTER (WHERE COALESCE(ex.due_at, a.due_at) < now())::int AS due,
      count(sb.id) FILTER (WHERE COALESCE(ex.due_at, a.due_at) < now())::int AS done,
      count(sb.id) FILTER (WHERE sb.submitted_at > COALESCE(ex.due_at, a.due_at))::int AS late,
      count(*) FILTER (WHERE sb.id IS NULL AND COALESCE(ex.due_at, a.due_at) + CASE WHEN a.cp_rules = 2 THEN interval '30 minutes' ELSE interval '1 day' END < now())::int AS missing
    FROM students s
    JOIN assignments a ON a.published AND a.category = 'task' AND ${db().unsafe(REACH_SQL("a", "s"))}
    LEFT JOIN task_extensions ex ON ex.assignment_id = a.id AND ex.student_id = s.id
    LEFT JOIN submissions sb ON sb.assignment_id = a.id AND sb.student_id = s.id
    GROUP BY s.id`;
  return new Map((rows as any[]).map((r) => [r.student_id, r]));
}

/** Every student's record for the list page (all active students, plus inactive when asked). */
export async function studentRecords(opts: { withInactive?: boolean } = {}): Promise<Rec[]> {
  return (await studentDatabase(opts)).recs;
}

/** Records plus the task and assessment columns (Student database page and CSV). */
export async function studentDatabase({ withInactive = false } = {}): Promise<{ recs: Rec[]; items: Item[] }> {
  const [students, asm, tasks, counts, cp, sems, abs] = await Promise.all([
    db()`SELECT id, matric, full_name, nickname, class_code, system, active, spm_addmath, spm_math, dm015, dm025, notes, pka, zone1, zone2, zone3
         FROM students WHERE active OR ${withInactive} ORDER BY class_code, full_name`,
    markedRows(false, "assessment"),
    markedRows(false, "task"),
    taskCounts(),
    cpBoard(""),
    semRows(),
    db()`SELECT student_id, count(*)::int AS n FROM absence_notes WHERE status <> 'rejected' GROUP BY 1`,
  ]);
  const { items, cells } = await itemCells(students as any[]);
  const aAvg = avgBy(asm), tAvg = avgBy(tasks);
  const cpBy = new Map((cp as any[]).map((r) => [r.id, r]));
  const absBy = new Map((abs as any[]).map((r) => [r.student_id, r.n]));
  const recs = (students as any[]).map((s) => {
    const c = counts.get(s.id), p = cpBy.get(s.id), sr = sems.get(s.id) ?? [];
    const base = {
      ...s, sems: sr, last: lastSem(sr),
      asmAvg: aAvg.get(s.id)?.avg ?? null, asmN: aAvg.get(s.id)?.n ?? 0,
      taskAvg: tAvg.get(s.id)?.avg ?? null, taskN: tAvg.get(s.id)?.n ?? 0,
      due: c?.due ?? 0, done: c?.done ?? 0, late: c?.late ?? 0, missing: c?.missing ?? 0,
      cp: Number(p?.total ?? 0), cpRank: p ? Number(p.rank) : null, cpOf: p ? Number(p.of) : null,
      absences: absBy.get(s.id) ?? 0, cells: cells.get(s.id) ?? {},
    };
    return { ...base, flags: flagsOf(base) };
  });
  return { recs, items };
}

/** Class average % per item (for "you vs class" on the record page). Key: item ("t12" / "a3") + class. */
export function classMeans(rows: any[]) {
  const m = new Map<string, number[]>();
  for (const x of rows) {
    const k = `${x.item}|${x.class_code}`;
    m.set(k, [...(m.get(k) ?? []), Number(x.pct)]);
  }
  return new Map([...m].map(([k, v]) => [k, r1(v.reduce((a, b) => a + b, 0) / v.length)]));
}

/** SPM grade order, weakest 0 (for sorting). */
const SPM_RANK: Record<string, number> = { "A+": 9, A: 8, "A-": 7, "B+": 6, B: 5, "C+": 4, C: 3, D: 2, E: 1, G: 0, F: 0, TH: 0 };
export const spmRank = (g: string | null | undefined) => (g && g.trim().toUpperCase() in SPM_RANK ? SPM_RANK[g.trim().toUpperCase()] : null);

/** Matriculation grade points, for ordering a "GRED ALL" line such as "3A 1A-" by its average grade point. */
const GP: Record<string, number> = { A: 4, "A-": 3.67, "B+": 3.33, B: 3, "B-": 2.67, "C+": 2.33, C: 2, "C-": 1.67, "D+": 1.33, D: 1, E: 0, F: 0 };
export function gredScore(s: string | null | undefined) {
  let pts = 0, n = 0;
  for (const m of String(s ?? "").toUpperCase().matchAll(/(\d*)\s*([A-F][+-]?)/g)) {
    const k = m[1] ? Number(m[1]) : 1, g = GP[m[2]];
    if (g === undefined) continue;
    pts += g * k; n += k;
  }
  return n ? pts / n : null;
}

/** List sorting. Every column of the Student database table has one. */
export const SORTS = {
  name: { label: "Class & name", get: (r: Rec) => `${r.class_code} ${r.full_name}` },
  flags: { label: "Most flags", get: (r: Rec) => r.flags.length, desc: true },
  asm: { label: "Assessment %", get: (r: Rec) => r.asmAvg },
  task: { label: "Task %", get: (r: Rec) => r.taskAvg },
  missing: { label: "Missing tasks", get: (r: Rec) => r.missing, desc: true },
  pngs: { label: "PNGS", get: (r: Rec) => r.last?.pngs ?? null },
  pspm: { label: "PSPM", get: (r: Rec) => r.last?.pspm_ng ?? null },
  trial: { label: "Trial", get: (r: Rec) => r.last?.trial_mark ?? null },
  spm: { label: "SPM Add Math", get: (r: Rec) => spmRank(r.spm_addmath) },
  gred: { label: "Gred all", get: (r: Rec) => gredScore(r.last?.gabungan) },
  pka: { label: "PKA", get: (r: Rec) => tagRank("pka", r.pka) },
  zone1: { label: "Zone 1.0", get: (r: Rec) => tagRank("zone1", r.zone1) },
  zone2: { label: "Zone 2.0", get: (r: Rec) => tagRank("zone2", r.zone2) },
  zone3: { label: "Zone 3.0", get: (r: Rec) => tagRank("zone3", r.zone3) },
  cp: { label: "Class points", get: (r: Rec) => r.cp },
} as const;
export type SortKey = keyof typeof SORTS;
/** A sort can also be one item column: "i:t12" / "i:a3". */
export const isItemSort = (k: string) => /^i:[ta]\d+$/.test(k);

/** Sort records; `desc` flips the default direction. Empty values always go last. */
export function sortRecords(rows: Rec[], key: SortKey | string, flip = false) {
  const s: { get: (r: Rec) => any; desc?: boolean } = isItemSort(key)
    ? { get: (r: Rec) => cellValue(r.cells[key.slice(2)]) }
    : (SORTS as any)[key] ?? SORTS.name;
  const down = ("desc" in s && s.desc) !== flip;
  return [...rows].sort((a, b) => {
    const x = s.get(a), y = s.get(b);
    if (x === null && y === null) return a.full_name.localeCompare(b.full_name);
    if (x === null) return 1;
    if (y === null) return -1;
    const c = typeof x === "string" ? x.localeCompare(String(y)) : (x as number) - (y as number);
    return (down ? -c : c) || a.full_name.localeCompare(b.full_name);
  });
}
