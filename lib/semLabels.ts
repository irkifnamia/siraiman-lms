/**
 * Labels for a past semester's results, named after that semester's course (his wording):
 * "SM015 TRIAL" (trial mark), "SM015" (PSPM grade and NG), "GRED ALL SEM 1" (all PSPM grades, the old "Gabungan PSPM").
 * Without a course: "TRIAL" and "PSPM".
 */
export function semLabels(sem?: string | null, course?: string | null) {
  const c = course?.trim().toUpperCase() || null;
  const s = sem?.trim().toUpperCase() || "SEM";
  return { trial: c ? `${c} TRIAL` : "TRIAL", pspm: c ?? "PSPM", gred: `GRED ALL ${s}`, pngs: "PNGS" };
}
