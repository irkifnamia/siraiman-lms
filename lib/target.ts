import { TAGS, type TagField } from "./tags";

/**
 * Task targeting. A task (assignments row) reaches a student when its class matches (NULL = all classes)
 * and every zone/PKA filter it sets matches the student's own value (assignments.target_pka, target_zone1-3
 * against students.pka, zone1-3; NULL = any). A student with no value set for a filtered tag is not reached.
 * Client-safe (no database imports).
 */
export const TARGET_TAGS: TagField[] = ["zone1", "zone2", "zone3", "pka"];
export const targetCol = (f: TagField) => `target_${f}` as const;

/** SQL condition: task alias `a` reaches student alias `s` (both table aliases in the query). */
export const REACH_SQL = (a = "a", s = "s") =>
  `((${a}.class_code IS NULL OR ${a}.class_code = ${s}.class_code)` +
  TARGET_TAGS.map((f) => ` AND (${a}.${targetCol(f)} IS NULL OR ${a}.${targetCol(f)} = ${s}.${f})`).join("") + ")";

/** Same test in code, for rows already loaded. */
export function reaches(a: Record<string, any>, s: Record<string, any>) {
  if (a.class_code && a.class_code !== s.class_code) return false;
  return TARGET_TAGS.every((f) => !a[targetCol(f)] || a[targetCol(f)] === s[f]);
}

/** The zone/PKA filters a task sets, e.g. [["Zone 3.0", "Red"]]. */
export function targetTags(a: Record<string, any>): [string, string][] {
  return TARGET_TAGS.filter((f) => a[targetCol(f)]).map((f) => [TAGS[f].label, a[targetCol(f)] as string]);
}

/** "All classes", "J1T2 · Zone 2.0 Yellow", "All classes · Zone 3.0 Red · PKA Booster". */
export function targetLabel(a: Record<string, any>) {
  return [a.class_code || "All classes", ...targetTags(a).map(([l, v]) => `${l} ${v}`)].join(" · ");
}
