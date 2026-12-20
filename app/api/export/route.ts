import { NextResponse, type NextRequest } from "next/server";
import { getSession, isAdmin } from "@/lib/auth";
import { REACH_SQL, reaches } from "@/lib/target";
import { db } from "@/lib/db";
import { itemsOf, leaderboard, markedRows } from "@/lib/analysis";
import { asCategory } from "@/lib/work";
import { fmtPoints, gradeOf, isPoints, r1 } from "@/lib/stats";
import { BRAND } from "@/lib/brand";
import { FLAG_RULES, studentDatabase, type Cell } from "@/lib/studentDb";
import { semLabels } from "@/lib/semLabels";

const esc = (v: any) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: any[][]) => "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n");

export async function GET(req: NextRequest) {
  const s = await getSession();
  if (!(await isAdmin(s))) return new NextResponse("Forbidden", { status: 403 });
  const p = req.nextUrl.searchParams;
  const type = p.get("type");
  const cls = p.get("class") || "";
  let out: any[][] = [];
  let name = "export";

  if (type === "students") {
    const r = await db()`SELECT * FROM students WHERE (${cls} = '' OR class_code = ${cls}) ORDER BY class_code, full_name`;
    out = [["KELAS", "NAMA PENUH", "NO MATRIK", "NICKNAME", "SISTEM", "SPM ADDMATH", "SPM MATH", BRAND.semGrades[0], BRAND.semGrades[1], "EMAIL", "PHONE", "ACTIVE"],
      ...r.map((x) => [x.class_code, x.full_name, x.matric, x.nickname, x.system, x.spm_addmath, x.spm_math, x.dm015, x.dm025, x.email, x.phone, x.active])];
    name = `students${cls ? "_" + cls : ""}`;
  } else if (type === "task") {
    const id = Number(p.get("id"));
    const a = (await db()`SELECT * FROM assignments WHERE id = ${id}`)[0];
    const r = await db()`SELECT st.class_code, st.matric, st.nickname, st.full_name, sb.submitted_at, sb.mark, sb.status, sb.feedback
      FROM students st LEFT JOIN submissions sb ON sb.student_id = st.id AND sb.assignment_id = ${id}
      JOIN assignments a ON a.id = ${id}
      WHERE st.active AND (${db().unsafe(REACH_SQL("a", "st"))} OR sb.id IS NOT NULL) ORDER BY st.class_code, st.nickname`;
    out = [["KELAS", "NO MATRIK", "NICKNAME", "NAMA", "SUBMITTED", `MARK /${Number(a.max_mark)}`, "STATUS", "FEEDBACK"],
      ...r.map((x) => [x.class_code, x.matric, x.nickname, x.full_name, x.submitted_at?.toISOString?.() ?? "", x.mark, x.status ?? "missing", x.feedback])];
    name = `task_${id}`;
  } else if (type === "gradebook") {
    const cat = asCategory(p.get("cat")) === "assessment" ? "assessment" : "task";
    const tasks = (await itemsOf(cat)).filter((t) => !t.class_code || t.class_code === cls);
    const st = await db()`SELECT id, matric, nickname, full_name, class_code, pka, zone1, zone2, zone3 FROM students WHERE active AND class_code = ${cls} ORDER BY nickname`;
    const marks = await markedRows(false, cat);
    const m = new Map(marks.map((x) => [`${x.student_id}:${x.item}`, isPoints(x) ? fmtPoints(x.mark, x.label) : x.mark]));
    out = [["NO MATRIK", "NICKNAME", "NAMA", ...tasks.map((t) => `${t.title} (/${Number(t.max_mark)})`)],
      ...st.map((x) => [x.matric, x.nickname, x.full_name, ...tasks.map((t) => m.get(`${x.id}:${t.item}`) ?? (t.mode === "app" && !reaches(t, x) ? "n/a" : ""))])];
    name = `gradebook_${cat}_${cls}`;
  } else if (type === "leaderboard") {
    const cat = asCategory(p.get("cat"));
    if (cat === "cp") {
      const { cpBoard } = await import("@/lib/cp");
      const rows = (await cpBoard(cls)) as any[];
      out = [["RANK", "NO MATRIK", "NICKNAME", "NAMA", "KELAS", "CP TASKS", "CP CLASS", "CP ADDED", "TOTAL"],
        ...rows.map((b) => [b.rank, b.matric, b.nickname, b.full_name, b.class_code, b.auto_task, b.involve, b.manual, b.total])];
      name = `leaderboard_cp_${cls || "all"}`;
    } else {
      // item = "t<id>" / "a<id>"; old links used task=<id>
      const item = p.get("item") || (p.get("task") ? `t${p.get("task")}` : null);
      const mr = await markedRows(p.get("ret") === "1", cat);
      const lb = leaderboard(mr, { cls, item });
      if (item && isPoints(mr.find((x) => x.item === item))) out = [["RANK", "NO MATRIK", "NICKNAME", "NAMA", "KELAS", "GRADE", "POINTS"],
        ...lb.map((b) => [b.rank, b.matric, b.nickname, b.full_name, b.class_code, b.label ?? "", Number(b.mark).toFixed(2)])];
      else out = [["RANK", "NO MATRIK", "NICKNAME", "NAMA", "KELAS", item ? "MARK" : cat === "assessment" ? "ASSESSMENTS COUNTED" : "TASKS COUNTED", "PERCENT", "GRADE"],
        ...lb.map((b) => [b.rank, b.matric, b.nickname, b.full_name, b.class_code, item ? `${b.mark}/${b.max}` : b.n, r1(b.score), gradeOf(b.score)])];
      name = `leaderboard_${cat}_${cls || "all"}${item ? "_" + item : ""}`;
    }
  } else if (type === "info") {
    const { targetsOf } = await import("@/lib/info");
    const r = (await db()`SELECT * FROM info_requests WHERE id = ${Number(p.get("id"))}`)[0];
    if (!r) return new NextResponse("Not found", { status: 404 });
    const [targets, resps] = await Promise.all([targetsOf(r), db()`SELECT * FROM info_responses WHERE request_id = ${r.id}`]);
    const by = new Map(resps.map((x) => [x.student_id, x]));
    out = [["KELAS", "NO MATRIK", "NICKNAME", "NAMA", ...r.fields.map((f: any) => f.label), "UPDATED"],
      ...targets.map((t) => { const a = by.get(t.id); return [t.class_code, t.matric, t.nickname, t.full_name, ...r.fields.map((f: any) => a?.answers?.[f.id] ?? ""), a ? new Date(a.updated_at).toISOString() : "not answered"]; })];
    name = `info_${r.id}_${r.title.replace(/[^\w]+/g, "_").slice(0, 30)}`;
  } else if (type === "database") {
    const sdb = await studentDatabase();
    const r = sdb.recs.filter((x) => !cls || x.class_code === cls);
    const cellText = (c: Cell | undefined) => !c ? "" : c.k === "mark" ? c.mark : c.k === "points" ? [c.label, c.value].filter((v) => v != null).join(" ")
      : ({ sent: "SENT", missing: "MISSING", open: "OPEN", pending: "PENDING", na: "N/A" } as Record<string, string>)[c.k];
    const last = r.find((x) => x.last)?.last ?? null;
    const L = semLabels(last?.sem, last?.course);
    out = [["KELAS", "NAMA PENUH", "NO MATRIK", "NICKNAME", "SISTEM", "PKA", "ZONE 1.0", "ZONE 2.0", "ZONE 3.0", "SPM ADDMATH", "SPM MATH", BRAND.semGrades[0], BRAND.semGrades[1],
      `${L.trial} MARK`, `${L.trial} GRADE`, `${L.pspm} GRADE`, `${L.pspm} NG`, L.gred, L.pngs,
      "ASSESSMENT AVG %", "TASK AVG %", "TASKS DUE", "SUBMITTED", "LATE", "MISSING", "CP", "ABSENCE REPORTS", "FLAGS", "NOTES",
      ...sdb.items.map((it) => `${it.group === "assessment" ? "ASSESSMENT" : "TASK"}: ${it.title} (${it.scale === "points" ? "points" : `/${it.max}`})`)],
      ...r.map((x) => [x.class_code, x.full_name, x.matric, x.nickname, x.system, x.pka, x.zone1, x.zone2, x.zone3, x.spm_addmath, x.spm_math, x.dm015, x.dm025,
        x.last?.trial_mark, x.last?.trial_grade, x.last?.pspm_grade, x.last?.pspm_ng, x.last?.gabungan, x.last?.pngs,
        x.asmAvg, x.taskAvg, x.due, x.done, x.late, x.missing, x.cp, x.absences, x.flags.map((f) => FLAG_RULES[f].label).join("; "), x.notes,
        ...sdb.items.map((it) => cellText(x.cells[it.key]))])];
    name = `student_database${cls ? "_" + cls : ""}`;
  } else return new NextResponse("Unknown export", { status: 400 });

  return new NextResponse(csv(out), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` },
  });
}
