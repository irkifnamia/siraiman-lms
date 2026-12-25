// Student work comes in three categories: Assessment, Task and CP (class points).
// - Task: mini tasks, zone tasks, PKA tasks, ole-ole and others done in the app (assignments.category = 'task').
// - Assessment: AMAT, UPS, assignments, Ultimate Spark and the like. Each one runs in one of two ways:
//     "app"   = in the app like a task (assignments.category = 'assessment': submission, scheme, marking, return);
//     "keyin" = outside the app, the lecturer only keys in the marks (assessments + assessment_marks tables).
// - CP: class points (lib/cp.ts).
export type Category = "assessment" | "task" | "cp";
export const CATEGORIES: { key: Category; label: string; short: string }[] = [
  { key: "assessment", label: "Assessment", short: "Assessments" },
  { key: "task", label: "Task", short: "Tasks" },
  { key: "cp", label: "Class points", short: "CP" },
];
export const asCategory = (v: string | null | undefined, fallback: Category = "task"): Category =>
  v === "assessment" || v === "task" || v === "cp" ? v : fallback;

/** Task types (assignments.kind for category task). His list, 20 Dec 2026; PKA Task added 25 Dec 2026. The first is the default for a new task. */
export const TASK_KINDS = ["Mini Task", "Zone Task", "PKA Task", "Ole-ole", "Others"];
/** Assessment types (in the app and marks only). His list, 20 Dec 2026. "Group assignment" turns on group marking on the mark sheet. */
export const ASSESSMENT_KINDS = ["AMAT", "UPS", "Individual assignment", "Group assignment", "Ultimate Spark", "Others"];

/** Item keys used by leaderboards: "t<id>" = a row in assignments, "a<id>" = a key-in assessment. */
export const itemKey = (src: "t" | "a", id: number) => `${src}${id}`;
export const itemHref = (key: string) => (key.startsWith("a") ? `/admin/assessments/${key.slice(1)}` : `/admin/assignments/${key.slice(1)}`);
