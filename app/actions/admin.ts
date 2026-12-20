"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, setSetting } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { gradeOf } from "@/lib/stats";
import { driveConnected, folderIdFrom, uploadToDrive } from "@/lib/drive";
import { fromLocalInput } from "@/lib/format";
import { BRAND } from "@/lib/brand";
import { TAGS, type TagField } from "@/lib/tags";
import { targetCol } from "@/lib/target";
import { ASSESSMENT_KINDS, TASK_KINDS } from "@/lib/work";
import { attachmentsOf, type Att } from "@/lib/attachments";

const str = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const num = (fd: FormData, k: string) => (str(fd, k) === null ? null : Number(str(fd, k)));

/** Accepts either an uploaded file (field `${prefix}_file`) or a URL (field `${prefix}_url`). */
async function fileOrUrl(fd: FormData, prefix: string, folder: string) {
  const f = fd.get(`${prefix}_file`) as File | null;
  if (f && f.size > 0) {
    if (!(await driveConnected())) throw new Error("Connect Google Drive in Settings to upload files.");
    return `drive:${await uploadToDrive(f, f.name, folder)}`;
  }
  return str(fd, `${prefix}_url`);
}

/* ---------- Announcements ---------- */
export async function saveAnnouncement(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const v = [str(fd, "title"), str(fd, "body"), str(fd, "class_code"), fd.get("pinned") === "on"] as const;
  if (!v[0] || !v[1]) return;
  if (id) await db()`UPDATE announcements SET title=${v[0]}, body=${v[1]}, class_code=${v[2]}, pinned=${v[3]} WHERE id=${id}`;
  else await db()`INSERT INTO announcements(title, body, class_code, pinned) VALUES (${v[0]}, ${v[1]}, ${v[2]}, ${v[3]})`;
  revalidatePath("/admin/announcements");
  redirect("/admin/announcements");
}
export async function deleteAnnouncement(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM announcements WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/announcements");
}
export async function togglePin(fd: FormData) {
  await requireAdmin();
  await db()`UPDATE announcements SET pinned = NOT pinned WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/announcements");
}

/* ---------- Lesson plan ---------- */
export async function savePlan(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const week = num(fd, "week"), topic = str(fd, "topic");
  if (!week || !topic) return;
  const [sd, sub, obj, act, url, status, lec] = [str(fd, "start_date"), str(fd, "subtopics"), str(fd, "objectives"), str(fd, "activities"), str(fd, "resource_url"), str(fd, "status") || "planned", str(fd, "lecture")];
  if (id) await db()`UPDATE learning_plan SET week=${week}, start_date=${sd}, topic=${topic}, subtopics=${sub}, objectives=${obj}, activities=${act}, resource_url=${url}, status=${status}, lecture=${lec} WHERE id=${id}`;
  else await db()`INSERT INTO learning_plan(week, start_date, topic, subtopics, objectives, activities, resource_url, status, lecture) VALUES (${week}, ${sd}, ${topic}, ${sub}, ${obj}, ${act}, ${url}, ${status}, ${lec})`;
  revalidatePath("/admin/plan");
  redirect("/admin/plan");
}
export async function setPlanStatus(fd: FormData) {
  await requireAdmin();
  await db()`UPDATE learning_plan SET status = ${str(fd, "status")} WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/plan");
}
export async function deletePlan(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM learning_plan WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/plan");
}

/* ---------- Assignments ---------- */
export async function saveAssignment(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const title = str(fd, "title");
  if (!title) return { error: "Title is required." };
  // Several attachments: the ones kept (minus any ticked Remove), then new uploads, then pasted links (one per line).
  let atts: Att[];
  try {
    let kept: Att[] = [];
    try { kept = attachmentsOf({ attachments: JSON.parse(str(fd, "attachments_keep") || "[]") }); } catch { kept = []; }
    const drop = new Set(fd.getAll("attachment_remove").map(String));
    atts = kept.filter((_, i) => !drop.has(String(i)));
    const files = (fd.getAll("attachment_files") as File[]).filter((f) => f && typeof f !== "string" && f.size > 0);
    if (files.length && !(await driveConnected())) return { error: "Connect Google Drive in Settings to upload files." };
    for (const f of files) atts.push({ ref: `drive:${await uploadToDrive(f, f.name, "Task attachments")}`, name: f.name });
    const links = (str(fd, "attachment_links") || "").split(/\s*\n\s*/).map((x) => x.trim()).filter((x) => /^https?:\/\//i.test(x));
    links.forEach((u, i) => atts.push({ ref: u, name: links.length > 1 ? `Link ${i + 1}` : "Link" }));
  } catch (e: any) {
    return { error: e.message };
  }
  let scheme: string | null;
  try {
    scheme = fd.get("scheme_remove") === "on" ? null
      : (await fileOrUrl(fd, "scheme", "Marking schemes")) ?? (str(fd, "scheme_keep") || null);
  } catch (e: any) {
    return { error: e.message };
  }
  const category = str(fd, "category") === "assessment" ? "assessment" : "task";
  const weight = category === "assessment" ? num(fd, "weight") : null;
  if (weight !== null && (weight < 0 || weight > 100)) return { error: "Weight must be between 0 and 100%." };
  const v = {
    description: str(fd, "description"), kind: str(fd, "kind") || (category === "assessment" ? ASSESSMENT_KINDS[0] : TASK_KINDS[0]), cls: str(fd, "class_code"),
    due: fromLocalInput(str(fd, "due_at")), max: num(fd, "max_mark") ?? 100, published: fd.get("published") === "on", prot: fd.get("protected") === "on",
  };
  // Zone / PKA targeting is for tasks only; a value not in the option list is ignored (Any).
  const tg = (f: TagField) => { const x = category === "task" ? str(fd, targetCol(f)) : null; return x && TAGS[f].options.includes(x) ? x : null; };
  const t = { pka: tg("pka"), z1: tg("zone1"), z2: tg("zone2"), z3: tg("zone3") };
  const att = atts[0]?.ref ?? null;
  const attJson = JSON.stringify(atts);
  let aid = id;
  if (id) {
    await db()`UPDATE assignments SET title=${title}, description=${v.description}, kind=${v.kind}, class_code=${v.cls}, due_at=${v.due}, max_mark=${v.max}, attachment_url=${att}, attachments=${attJson}::jsonb, scheme_url=${scheme}, published=${v.published}, protected=${v.prot}, category=${category}, weight=${weight},
      target_pka=${t.pka}, target_zone1=${t.z1}, target_zone2=${t.z2}, target_zone3=${t.z3} WHERE id=${id}`;
  } else {
    const r = await db()`INSERT INTO assignments(title, description, kind, class_code, due_at, max_mark, attachment_url, attachments, scheme_url, published, protected, category, weight, target_pka, target_zone1, target_zone2, target_zone3)
      VALUES (${title}, ${v.description}, ${v.kind}, ${v.cls}, ${v.due}, ${v.max}, ${att}, ${attJson}::jsonb, ${scheme}, ${v.published}, ${v.prot}, ${category}, ${weight}, ${t.pka}, ${t.z1}, ${t.z2}, ${t.z3}) RETURNING id`;
    aid = r[0].id;
  }
  revalidatePath("/admin/assignments");
  revalidatePath("/admin/assessments");
  redirect(`/admin/assignments/${aid}`);
}
export async function deleteAssignment(fd: FormData) {
  await requireAdmin();
  const r = await db()`DELETE FROM assignments WHERE id = ${num(fd, "id")} RETURNING category`;
  revalidatePath("/admin/assignments");
  revalidatePath("/admin/assessments");
  redirect(r[0]?.category === "assessment" ? "/admin/assessments" : "/admin/assignments");
}

/* ---------- Mark & return ---------- */
export async function markSubmission(_: any, fd: FormData) {
  await requireAdmin();
  const aid = num(fd, "assignment_id")!, sid = num(fd, "student_id")!;
  const mark = num(fd, "mark"), feedback = str(fd, "feedback");
  const ret = fd.get("intent") === "return";
  const a = (await db()`SELECT max_mark FROM assignments WHERE id = ${aid}`)[0];
  if (mark !== null && (isNaN(mark) || mark < 0 || mark > Number(a.max_mark))) return { error: `Mark must be 0–${Number(a.max_mark)}` };
  if (ret && mark === null) return { error: "Enter a mark before returning." };
  // Allows marking students who submitted on paper (no online submission) too.
  await db()`
    INSERT INTO submissions(assignment_id, student_id, file_name, mark, feedback, status, returned_at)
    VALUES (${aid}, ${sid}, 'Paper / in class', ${mark}, ${feedback}, ${ret ? "returned" : "submitted"}, ${ret ? new Date().toISOString() : null})
    ON CONFLICT (assignment_id, student_id) DO UPDATE SET
      mark = EXCLUDED.mark, feedback = EXCLUDED.feedback,
      ai_status = CASE WHEN submissions.ai_status IN ('draft', 'error') THEN 'checked' ELSE submissions.ai_status END,
      status = CASE WHEN ${ret} THEN 'returned' ELSE submissions.status END,
      returned_at = CASE WHEN ${ret} THEN now() ELSE submissions.returned_at END`;
  revalidatePath(`/admin/assignments/${aid}`);
  return { ok: ret ? "Returned" : "Saved", at: Date.now() };
}
export async function returnAllMarked(fd: FormData) {
  await requireAdmin();
  const aid = num(fd, "id");
  await db()`UPDATE submissions SET status='returned', returned_at=now() WHERE assignment_id=${aid} AND mark IS NOT NULL AND status <> 'returned'`;
  revalidatePath(`/admin/assignments/${aid}`);
}
export async function unreturn(fd: FormData) {
  await requireAdmin();
  await db()`UPDATE submissions SET status='submitted', returned_at=NULL WHERE id=${num(fd, "id")}`;
  revalidatePath(`/admin/assignments/${num(fd, "assignment_id")}`);
}

/* ---------- Students ---------- */
export async function saveStudent(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const up = (k: string) => str(fd, k)?.toUpperCase() ?? null;
  const v = {
    matric: up("matric"), name: up("full_name"), nick: up("nickname"), cls: up("class_code"), sys: up("system"),
    am: up("spm_addmath"), m: up("spm_math"), d1: up("dm015"), d2: up("dm025"),
    email: str(fd, "email"), phone: str(fd, "phone"), notes: str(fd, "notes"),
  };
  if (!v.matric || !v.name) return { error: "Matric and full name are required." };
  if (v.cls) await db()`INSERT INTO classes(code, semester_id) VALUES (${v.cls}, (SELECT id FROM semesters WHERE is_current LIMIT 1)) ON CONFLICT DO NOTHING`;
  try {
    if (id) {
      await db()`UPDATE students SET matric=${v.matric}, full_name=${v.name}, nickname=${v.nick}, class_code=${v.cls}, system=${v.sys},
        spm_addmath=${v.am}, spm_math=${v.m}, dm015=${v.d1}, dm025=${v.d2}, email=${v.email}, phone=${v.phone}, notes=${v.notes} WHERE id=${id}`;
    } else {
      const r = await db()`INSERT INTO students(matric, full_name, nickname, class_code, system, spm_addmath, spm_math, dm015, dm025, email, phone, notes)
        VALUES (${v.matric}, ${v.name}, ${v.nick}, ${v.cls}, ${v.sys}, ${v.am}, ${v.m}, ${v.d1}, ${v.d2}, ${v.email}, ${v.phone}, ${v.notes}) RETURNING id`;
      revalidatePath("/admin/students");
      redirect(`/admin/students/${r[0].id}`);
    }
  } catch (e: any) {
    if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e;
    return { error: e.message?.includes("unique") ? "That matric number already exists." : e.message };
  }
  revalidatePath(`/admin/students/${id}`);
  return { ok: "Saved", at: Date.now() };
}
export async function resetPin(fd: FormData) {
  await requireAdmin();
  await db()`UPDATE students SET pin_hash = NULL WHERE id = ${num(fd, "id")}`;
  revalidatePath(`/admin/students/${num(fd, "id")}`);
}
export async function toggleActive(fd: FormData) {
  await requireAdmin();
  await db()`UPDATE students SET active = NOT active WHERE id = ${num(fd, "id")}`;
  revalidatePath(`/admin/students/${num(fd, "id")}`);
}
export async function deleteStudent(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM students WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/students");
  redirect("/admin/students");
}

/* ---------- Resources ---------- */
export async function saveResource(_: any, fd: FormData) {
  await requireAdmin();
  const title = str(fd, "title");
  let url: string | null;
  try {
    url = await fileOrUrl(fd, "res", "Resources");
  } catch (e: any) {
    return { error: e.message };
  }
  if (!title || !url) return { error: "Title and a file or link are required." };
  await db()`INSERT INTO resources(title, url, category, class_code) VALUES (${title}, ${url}, ${str(fd, "category") || "Notes"}, ${str(fd, "class_code")})`;
  revalidatePath("/admin/resources");
  return { ok: "Added", at: Date.now() };
}
export async function deleteResource(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM resources WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/resources");
}

/* ---------- Settings ---------- */
export async function disconnectDrive() {
  await requireAdmin();
  await setSetting("google_refresh_token", null);
  revalidatePath("/admin/settings");
}
export async function saveSemester(fd: FormData) {
  await requireAdmin();
  const sd = str(fd, "start_date"), ed = str(fd, "end_date");
  await db()`UPDATE semesters SET start_date=${sd}, end_date=${ed} WHERE is_current`;
  revalidatePath("/admin/settings");
}

/* ---------- Import students from CSV (same columns as the semester sheet) ---------- */
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); rows.push(row); row = []; cur = "";
    } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

export async function importStudents(_: any, fd: FormData) {
  await requireAdmin();
  const f = fd.get("csv") as File | null;
  const text = f && f.size ? await f.text() : String(fd.get("csv_text") || "");
  const rows = parseCSV(text.trim()).filter((r) => r.some((x) => x.trim()));
  if (rows.length < 2) return { error: "No rows found." };
  const head = rows[0].map((h) => h.replace(/\s+/g, " ").trim().toUpperCase());
  const idx = (re: RegExp) => head.findIndex((h) => re.test(h));
  const c = {
    cls: idx(/^KELAS|^CLASS/), name: idx(/^NAMA|^FULL ?NAME|^NAME/), matric: idx(/MATRI/), nick: idx(/NICK/), sys: idx(/SISTEM|SYSTEM/),
    am: idx(/ADD ?MATH/), m: idx(/^SPM ?MATH/), d1: idx(new RegExp(`DM015|${BRAND.semGrades[0]}`, "i")), d2: idx(new RegExp(`DM025|${BRAND.semGrades[1]}`, "i")),
  };
  if (c.matric < 0 || c.name < 0) return { error: "CSV needs at least NO MATRIK and NAMA PENUH columns." };
  const g = (r: string[], i: number) => (i < 0 ? null : (r[i] || "").trim().toUpperCase() || null);
  const data = rows.slice(1).filter((r) => g(r, c.matric));
  const classes = [...new Set(data.map((r) => g(r, c.cls)).filter(Boolean))] as string[];
  if (classes.length)
    await db()`INSERT INTO classes(code, semester_id) SELECT x, (SELECT id FROM semesters WHERE is_current LIMIT 1) FROM unnest(${classes}::text[]) x ON CONFLICT DO NOTHING`;
  const col = (i: number) => data.map((r) => g(r, i));
  const res = await db()`
    INSERT INTO students(matric, full_name, nickname, class_code, system, spm_addmath, spm_math, dm015, dm025)
    SELECT * FROM unnest(${col(c.matric)}::text[], ${col(c.name)}::text[], ${col(c.nick)}::text[], ${col(c.cls)}::text[],
      ${col(c.sys)}::text[], ${col(c.am)}::text[], ${col(c.m)}::text[], ${col(c.d1)}::text[], ${col(c.d2)}::text[])
    ON CONFLICT (matric) DO UPDATE SET full_name=EXCLUDED.full_name, nickname=EXCLUDED.nickname, class_code=EXCLUDED.class_code,
      system=EXCLUDED.system, spm_addmath=EXCLUDED.spm_addmath, spm_math=EXCLUDED.spm_math, dm015=EXCLUDED.dm015, dm025=EXCLUDED.dm025
    RETURNING (xmax = 0) AS inserted`;
  const added = res.filter((r) => r.inserted).length;
  revalidatePath("/admin/students");
  return { ok: `Imported ${res.length} rows · ${added} new, ${res.length - added} updated.`, at: Date.now() };
}

export async function saveSubmissionFolder(fd: FormData) {
  await requireAdmin();
  const v = str(fd, "folder");
  await setSetting("submission_folder_id", v ? folderIdFrom(v) : null);
  revalidatePath("/admin/settings");
}

/* ---------- Info requests ---------- */
export async function saveInfoRequest(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const title = str(fd, "title");
  if (!title) return { error: "Give the request a title." };
  let fields: any[];
  try { fields = JSON.parse(String(fd.get("fields") || "[]")); } catch { return { error: "Invalid fields." }; }
  fields = fields
    .map((f) => ({ id: String(f.id), label: String(f.label || "").trim(), type: f.type, required: !!f.required,
      ...(f.type === "choice" ? { options: (f.options || []).map((o: string) => o.trim()).filter(Boolean) } : {}) }))
    .filter((f) => f.label);
  if (!fields.length) return { error: "Add at least one question." };
  if (fields.some((f) => f.type === "choice" && f.options.length < 2)) return { error: "Multiple-choice questions need at least two options." };
  const classes = fd.getAll("target_classes").map(String).filter(Boolean);
  const studs = fd.getAll("target_students").map(Number).filter(Boolean);
  const due = fromLocalInput(str(fd, "due_at"));
  const open = fd.get("open") !== "off";
  const desc = str(fd, "description");
  let rid = id;
  if (id) {
    await db()`UPDATE info_requests SET title=${title}, description=${desc}, fields=${JSON.stringify(fields)}::jsonb,
      target_classes=${classes}, target_students=${studs}, due_at=${due}, open=${open} WHERE id=${id}`;
  } else {
    const r = await db()`INSERT INTO info_requests(title, description, fields, target_classes, target_students, due_at, open)
      VALUES (${title}, ${desc}, ${JSON.stringify(fields)}::jsonb, ${classes}, ${studs}, ${due}, ${open}) RETURNING id`;
    rid = r[0].id;
  }
  revalidatePath("/admin/info");
  redirect(`/admin/info/${rid}`);
}
export async function toggleInfoOpen(fd: FormData) {
  await requireAdmin();
  await db()`UPDATE info_requests SET open = NOT open WHERE id = ${num(fd, "id")}`;
  revalidatePath(`/admin/info/${num(fd, "id")}`);
}
export async function deleteInfoRequest(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM info_requests WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/info");
  redirect("/admin/info");
}

/* ---------- Semester results (past semesters: Trial, PSPM, Gabungan PSPM, PNGS) on the student's My info ---------- */
/** Save one past semester's official results for a student. All fields blank removes that semester. */
export async function saveStudentResult(_: any, fd: FormData) {
  await requireAdmin();
  const sid = num(fd, "sid")!;
  const orig = str(fd, "orig");
  const up = (k: string) => str(fd, k)?.toUpperCase().replace(/\s+/g, " ") ?? null;
  const sem = up("sem"), course = up("course"), gab = up("gabungan"), pspmGrade = up("pspm_grade");
  const pngs = str(fd, "pngs"), ng = str(fd, "pspm_ng"), trial = str(fd, "trial_mark");
  if (!sem) return { error: "Name the semester, e.g. SEM 1." };
  const gp = /^\d(\.\d{1,2})?$/;
  if (pngs !== null && (!gp.test(pngs) || Number(pngs) > 4)) return { error: "PNGS must be a number from 0 to 4.00." };
  if (ng !== null && (!gp.test(ng) || Number(ng) > 4)) return { error: "PSPM NG must be a number from 0 to 4.00." };
  if (trial !== null && (!/^\d+(\.\d+)?$/.test(trial) || Number(trial) > 100)) return { error: "Trial mark must be a number from 0 to 100." };
  if (pspmGrade !== null && !/^([A-D][+-]?|E|F)$/.test(pspmGrade)) return { error: `“${pspmGrade}” is not a grade (A, A-, B+ … F).` };
  const trialGrade = trial !== null ? gradeOf(Number(trial)) : null;
  if (orig && orig !== sem) await db()`DELETE FROM student_results WHERE student_id = ${sid} AND sem = ${orig}`;
  if ([course, trial, pspmGrade, ng, gab, pngs].every((v) => v === null)) await db()`DELETE FROM student_results WHERE student_id = ${sid} AND sem = ${sem}`;
  else await db()`INSERT INTO student_results(student_id, sem, course, trial_mark, trial_grade, pspm_grade, pspm_ng, pngs, gabungan, updated_at)
    VALUES (${sid}, ${sem}, ${course}, ${trial}::numeric, ${trialGrade}, ${pspmGrade}, ${ng}::numeric, ${pngs}::numeric, ${gab}, now())
    ON CONFLICT (student_id, sem) DO UPDATE SET course = EXCLUDED.course, trial_mark = EXCLUDED.trial_mark, trial_grade = EXCLUDED.trial_grade,
      pspm_grade = EXCLUDED.pspm_grade, pspm_ng = EXCLUDED.pspm_ng, pngs = EXCLUDED.pngs, gabungan = EXCLUDED.gabungan, updated_at = now()`;
  revalidatePath(`/admin/students/${sid}`);
  revalidatePath("/info");
  return { ok: "Saved.", at: Date.now() };
}

/* ---------- Assessments (marks outside Tasks) ---------- */
export async function saveAssessment(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const title = str(fd, "title");
  const max = num(fd, "max_mark");
  if (!title) return { error: "Give the assessment a name." };
  if (!max || max <= 0) return { error: "Full mark must be more than 0." };
  const weight = num(fd, "weight");
  if (weight !== null && (weight < 0 || weight > 100)) return { error: "Weight must be between 0 and 100%." };
  const v = { kind: str(fd, "kind") || "Individual assignment", cls: str(fd, "class_code"), held: str(fd, "held_on"), pub: fd.get("published") === "on",
    scale: str(fd, "scale") === "points" ? "points" : "mark" };
  let aid = id;
  if (id) await db()`UPDATE assessments SET title=${title}, kind=${v.kind}, class_code=${v.cls}, max_mark=${max}, weight=${weight}, held_on=${v.held}, published=${v.pub}, scale=${v.scale} WHERE id=${id}`;
  else aid = (await db()`INSERT INTO assessments(title, kind, class_code, max_mark, weight, held_on, published, scale) VALUES (${title}, ${v.kind}, ${v.cls}, ${max}, ${weight}, ${v.held}, ${v.pub}, ${v.scale}) RETURNING id`)[0].id;
  revalidatePath("/admin/assessments");
  redirect(`/admin/assessments/${aid}`);
}
export async function toggleAssessmentPublish(fd: FormData) {
  await requireAdmin();
  await db()`UPDATE assessments SET published = NOT published WHERE id = ${num(fd, "id")}`;
  revalidatePath(`/admin/assessments/${num(fd, "id")}`);
}
export async function deleteAssessment(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM assessments WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/assessments");
  redirect("/admin/assessments");
}

/** Save the whole mark sheet. Group work: members with a blank mark get their group's mark. */
export async function saveAssessmentMarks(_: any, fd: FormData) {
  await requireAdmin();
  const aid = num(fd, "assessment_id")!;
  const a = (await db()`SELECT max_mark::float AS max FROM assessments WHERE id = ${aid}`)[0];
  if (!a) return { error: "Assessment not found." };
  const ids = fd.getAll("sid").map(Number);
  const rows = ids.map((sid) => ({
    sid, mark: str(fd, `m_${sid}`), grp: str(fd, `g_${sid}`)?.toUpperCase() ?? null, remark: str(fd, `r_${sid}`), label: str(fd, `l_${sid}`)?.toUpperCase() ?? null,
    sub: null as string | null, // assessments give no CP, so no submission status is kept
  }));
  for (const r of rows) {
    if (r.mark !== null && !/^\d+(\.\d+)?$/.test(r.mark)) return { error: `“${r.mark}” is not a number.` };
    if (r.mark !== null && Number(r.mark) > a.max) return { error: `Marks can't exceed ${a.max} (found ${r.mark}).` };
  }
  const groupMark = new Map<string, string>();
  rows.forEach((r) => { if (r.grp && r.mark !== null && !groupMark.has(r.grp)) groupMark.set(r.grp, r.mark); });
  rows.forEach((r) => { if (r.grp && r.mark === null && groupMark.has(r.grp)) r.mark = groupMark.get(r.grp)!; });
  const keep = rows.filter((r) => r.mark !== null || r.grp || r.remark || r.sub || r.label);
  await db()`DELETE FROM assessment_marks WHERE assessment_id = ${aid} AND NOT (student_id = ANY(${keep.map((r) => r.sid)}::int[]))`;
  if (keep.length)
    await db()`INSERT INTO assessment_marks(assessment_id, student_id, mark, grp, remark, sub_status, label, updated_at)
      SELECT ${aid}, x.sid, x.mark::numeric, x.grp, x.remark, x.sub, x.label, now()
      FROM unnest(${keep.map((r) => r.sid)}::int[], ${keep.map((r) => r.mark)}::text[], ${keep.map((r) => r.grp)}::text[], ${keep.map((r) => r.remark)}::text[], ${keep.map((r) => r.sub)}::text[], ${keep.map((r) => r.label)}::text[]) AS x(sid, mark, grp, remark, sub, label)
      ON CONFLICT (assessment_id, student_id) DO UPDATE SET mark = EXCLUDED.mark, grp = EXCLUDED.grp, remark = EXCLUDED.remark, sub_status = EXCLUDED.sub_status, label = EXCLUDED.label, updated_at = now()`;
  revalidatePath("/admin/cp");
  revalidatePath(`/admin/assessments/${aid}`);
  const filled = keep.filter((r) => r.mark !== null).length;
  return { ok: `Saved ${filled} mark${filled === 1 ? "" : "s"}.`, at: Date.now() };
}

/** Paste "MATRIC, MARK" lines (comma, tab or space separated) copied from a spreadsheet.
 *  Points items also take a grade: "MATRIC, POINTS, GRADE" (either order of points and grade). */
export async function pasteAssessmentMarks(_: any, fd: FormData) {
  await requireAdmin();
  const aid = num(fd, "assessment_id")!;
  const a = (await db()`SELECT max_mark::float AS max, class_code, scale FROM assessments WHERE id = ${aid}`)[0];
  const points = a.scale === "points";
  const lines = String(fd.get("paste") || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const parsed: { matric: string; mark: string; label: string | null }[] = [], bad: string[] = [];
  for (const l of lines) {
    const m = points
      ? l.match(/^([A-Za-z]{2}\d{6,})[\s,;\t]+(?:([A-Ea-e][+-]?|F|f)[\s,;\t]+)?(\d+(?:\.\d+)?)(?:[\s,;\t]+([A-Ea-e][+-]?|F|f))?\s*$/)
      : l.match(/^([A-Za-z]{2}\d{6,})[\s,;\t]+(\d+(?:\.\d+)?)/);
    if (!m) { if (!/matri|mark|grade|point/i.test(l)) bad.push(l); continue; }
    const mark = points ? m[3] : m[2];
    if (Number(mark) > a.max) { bad.push(`${l} (over ${a.max})`); continue; }
    parsed.push({ matric: m[1].toUpperCase(), mark, label: points ? (m[2] || m[4] || "").toUpperCase() || null : null });
  }
  if (!parsed.length) return { error: "No “MATRIC, MARK” lines found." };
  const studs = await db()`SELECT id, upper(matric) AS matric FROM students WHERE upper(matric) = ANY(${parsed.map((p) => p.matric)}::text[])
    AND (${a.class_code}::text IS NULL OR class_code = ${a.class_code})`;
  const byM = new Map(studs.map((s) => [s.matric, s.id]));
  const ok = parsed.filter((p) => byM.has(p.matric));
  const unknown = parsed.filter((p) => !byM.has(p.matric)).map((p) => p.matric);
  if (ok.length)
    await db()`INSERT INTO assessment_marks(assessment_id, student_id, mark, label, updated_at)
      SELECT ${aid}, x.sid, x.mark::numeric, x.label, now() FROM unnest(${ok.map((p) => byM.get(p.matric))}::int[], ${ok.map((p) => p.mark)}::text[], ${ok.map((p) => p.label)}::text[]) AS x(sid, mark, label)
      ON CONFLICT (assessment_id, student_id) DO UPDATE SET mark = EXCLUDED.mark, label = coalesce(EXCLUDED.label, assessment_marks.label), updated_at = now()`;
  revalidatePath(`/admin/assessments/${aid}`);
  const notes = [unknown.length ? `Not found${a.class_code ? " in " + a.class_code : ""}: ${unknown.join(", ")}` : "", bad.length ? `Skipped: ${bad.slice(0, 5).join(" | ")}` : ""].filter(Boolean).join(". ");
  return { ok: `Imported ${ok.length} mark${ok.length === 1 ? "" : "s"}.${notes ? " " + notes : ""}`, at: Date.now() };
}

/* ---------- Timetable ---------- */
export async function saveSlot(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const day = num(fd, "day"), label = str(fd, "label"), kind = str(fd, "kind") || "Tutorial", venue = str(fd, "venue")?.toUpperCase() ?? null;
  const t = (k: string) => { const v = str(fd, k); if (!v) return null; const [h, m] = v.split(":").map(Number); return h * 60 + m; };
  const s = t("start"), e = t("end");
  if (day === null || !label || s === null || e === null) return { error: "Day, class/label, start and end are required." };
  if (e <= s) return { error: "End time must be after start time." };
  const classes = fd.getAll("class_codes").map(String).filter(Boolean);
  if (id) await db()`UPDATE timetable_slots SET day=${day}, start_min=${s}, end_min=${e}, kind=${kind}, label=${label}, class_codes=${classes}, venue=${venue} WHERE id=${id}`;
  else await db()`INSERT INTO timetable_slots(day, start_min, end_min, kind, label, class_codes, venue) VALUES (${day}, ${s}, ${e}, ${kind}, ${label}, ${classes}, ${venue})`;
  revalidatePath("/admin/timetable");
  redirect("/admin/timetable");
}
export async function deleteSlot(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM timetable_slots WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/timetable");
}

/* ---------- Absence & replacement classes ---------- */
export async function createAbsence(_: any, fd: FormData) {
  await requireAdmin();
  const { eachDay } = await import("@/lib/absence");
  const start = str(fd, "start_date"), end = str(fd, "end_date") || start;
  if (!start) return { error: "Choose the date you'll be absent." };
  if (end! < start) return { error: "End date can't be before the start date." };
  const days = eachDay(start, end!);
  if (days.length > 31) return { error: "That range is over a month. Record it in smaller parts." };
  const reason = str(fd, "reason") || "Leave", note = str(fd, "note"), notify = fd.get("notify") === "on";
  const slots = await db()`SELECT * FROM timetable_slots`;
  const hits: any[] = days.flatMap((d) => slots.filter((s: any) => s.day === d.dow).map((s: any) => ({ ...s, date: d.date })));
  const picks = new Set(fd.getAll("pick").map(String));
  const OUT = ["replace", "covered", "selfstudy", "cancelled"];
  const chosen = hits.filter((h) => picks.has(`${h.id}|${h.date}`)).map((h) => { const o = String(fd.get(`out_${h.id}|${h.date}`) || "replace"); return { ...h, outcome: OUT.includes(o) ? o : "replace" }; });
  if (hits.length && !chosen.length) return { error: "Tick at least one class you'll miss." };
  const aid = (await db()`INSERT INTO absences(start_date, end_date, reason, note, notify) VALUES (${start}, ${end}, ${reason}, ${note}, ${notify}) RETURNING id`)[0].id;
  if (chosen.length)
    await db()`INSERT INTO absence_sessions(absence_id, slot_id, session_date, start_min, end_min, kind, label, class_codes, venue, outcome)
      SELECT ${aid}, x.slot, x.d::date, x.s, x.e, x.k, x.l, string_to_array(x.c, ','), x.v, x.o
      FROM unnest(${chosen.map((h) => h.id)}::int[], ${chosen.map((h) => h.date)}::text[], ${chosen.map((h) => h.start_min)}::int[], ${chosen.map((h) => h.end_min)}::int[],
        ${chosen.map((h) => h.kind)}::text[], ${chosen.map((h) => h.label)}::text[], ${chosen.map((h) => (h.class_codes || []).join(","))}::text[], ${chosen.map((h) => h.venue)}::text[], ${chosen.map((h) => h.outcome)}::text[])
      AS x(slot, d, s, e, k, l, c, v, o)`;
  revalidatePath("/admin/absences");
  redirect(`/admin/absences/${aid}`);
}

export async function saveAbsenceSession(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id")!;
  if (fd.get("remove")) { await db()`DELETE FROM absence_sessions WHERE id = ${id}`; revalidatePath("/admin/absences", "layout"); return { ok: "Removed", at: Date.now() }; }
  const outcome = str(fd, "outcome") || "replace";
  const t = (k: string) => { const v = str(fd, k); if (!v) return null; const [h, m] = v.split(":").map(Number); return h * 60 + m; };
  const rd = str(fd, "repl_date"), rs = t("repl_start"), re = t("repl_end");
  if (outcome === "replace" && rd && (rs === null || re === null)) return { error: "Add the replacement start and end time." };
  if (rs !== null && re !== null && re <= rs) return { error: "Replacement end must be after start." };
  const done = fd.get("repl_done") === "on";
  await db()`UPDATE absence_sessions SET outcome=${outcome}, covered_by=${str(fd, "covered_by")},
    repl_date=${outcome === "replace" ? rd : null}, repl_start=${outcome === "replace" ? rs : null}, repl_end=${outcome === "replace" ? re : null},
    repl_venue=${outcome === "replace" ? str(fd, "repl_venue")?.toUpperCase() ?? null : null}, repl_done=${outcome === "replace" && done} WHERE id=${id}`;
  revalidatePath("/admin/absences", "layout");
  return { ok: "Saved", at: Date.now() };
}

export async function bulkReplace(_: any, fd: FormData) {
  await requireAdmin();
  const ids = fd.getAll("sid").map(Number).filter(Boolean);
  if (!ids.length) return { error: "Tick at least one class." };
  const t = (k: string) => { const v = str(fd, k); if (!v) return null; const [h, m] = v.split(":").map(Number); return h * 60 + m; };
  const rd = str(fd, "repl_date"), rs = t("repl_start"), re = t("repl_end"), venue = str(fd, "repl_venue")?.toUpperCase() ?? null;
  if (!rd) return { error: "Choose the replacement date." };
  if (rs === null || re === null) return { error: "Add the start and end time." };
  if (re <= rs) return { error: "End must be after start." };
  const done = fd.get("repl_done") === "on";
  await db()`UPDATE absence_sessions SET outcome='replace', covered_by=NULL, repl_date=${rd}, repl_start=${rs}, repl_end=${re}, repl_venue=${venue}, repl_done=${done}
    WHERE id = ANY(${ids}::int[])`;
  revalidatePath("/admin/absences", "layout");
  return { ok: `${ids.length} class${ids.length > 1 ? "es" : ""} set`, at: Date.now() };
}

export async function updateAbsence(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  await db()`UPDATE absences SET reason=${str(fd, "reason") || "Leave"}, note=${str(fd, "note")}, notify=${fd.get("notify") === "on"} WHERE id=${id}`;
  revalidatePath(`/admin/absences/${id}`);
}
export async function deleteAbsence(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM absences WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/absences");
  redirect("/admin/absences");
}

/** Student view: let the lecturer browse the student side as one student (read-only). */
export async function startPreview(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  if (!id) return;
  const { cookies } = await import("next/headers");
  (await cookies()).set("lms_preview", String(id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 4 });
  redirect("/");
}
export async function exitPreview() {
  const { cookies } = await import("next/headers");
  (await cookies()).delete("lms_preview");
  redirect("/admin/student-view");
}

/** Lecturer reviews a student's absence note. */
export async function reviewNote(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id"), status = str(fd, "status");
  if (!id || !["accepted", "rejected", "pending"].includes(status || "")) return { error: "Choose Accept or Not accepted." };
  await db()`UPDATE absence_notes SET status = ${status}, remark = ${str(fd, "remark")}, reviewed_at = ${status === "pending" ? null : new Date().toISOString()} WHERE id = ${id}`;
  revalidatePath("/admin/student-absences");
  revalidatePath("/admin");
  return { ok: status === "accepted" ? "Accepted" : status === "rejected" ? "Marked not accepted" : "Moved back to pending", at: Date.now() };
}

/* ---------- Class points ---------- */
const cpPaths = () => { revalidatePath("/admin/cp"); revalidatePath("/admin"); revalidatePath("/cp"); revalidatePath("/"); };

export async function reviewCp(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id"), status = str(fd, "status"), pts = Math.round(Number(str(fd, "points") ?? 0));
  if (!id || !["approved", "rejected"].includes(status || "")) return { error: "Choose Approve or Reject." };
  if (status === "approved" && (!pts || Math.abs(pts) > 100)) return { error: "Points must be between 1 and 100." };
  await db()`UPDATE cp_entries SET status = ${status}, points = ${status === "approved" ? pts : 0}, remark = ${str(fd, "remark")}, reviewed_at = now() WHERE id = ${id}`;
  cpPaths();
  return { ok: status === "approved" ? `Approved +${pts}` : "Rejected", at: Date.now() };
}

export async function keyInCp(_: any, fd: FormData) {
  await requireAdmin();
  const ids = fd.getAll("sid").map(Number).filter(Boolean);
  const pts = Math.round(Number(str(fd, "points") ?? 0)), reason = str(fd, "reason");
  if (!ids.length) return { error: "Tick at least one student." };
  if (!pts || Math.abs(pts) > 100) return { error: "Points must be between -100 and 100 (not 0)." };
  if (!reason) return { error: "Add a reason." };
  const date = str(fd, "class_date");
  await db()`INSERT INTO cp_entries(student_id, points, reason, kind, status, class_date, reviewed_at)
    SELECT x, ${pts}, ${reason}, 'manual', 'approved', ${date}::date, now() FROM unnest(${ids}::int[]) AS x`;
  cpPaths();
  return { ok: `${pts > 0 ? "+" : ""}${pts} CP for ${ids.length} student${ids.length > 1 ? "s" : ""}.`, at: Date.now() };
}

export async function deleteCp(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM cp_entries WHERE id = ${num(fd, "id")}`;
  cpPaths();
}

/* ---------- Reward days ---------- */
export async function addRewardDay(_: any, fd: FormData) {
  await requireAdmin();
  const d = str(fd, "date");
  if (!d) return { error: "Choose a date." };
  const r = await db()`INSERT INTO reward_dates(date, note) VALUES (${d}, ${str(fd, "note")}) ON CONFLICT (date) DO NOTHING RETURNING id`;
  if (!r.length) return { error: "That date is already on the list." };
  revalidatePath("/admin/rewards"); revalidatePath("/admin"); revalidatePath("/");
  return { ok: "Added", at: Date.now() };
}
export async function deleteRewardDay(fd: FormData) {
  await requireAdmin();
  await db()`DELETE FROM reward_dates WHERE id = ${num(fd, "id")}`;
  revalidatePath("/admin/rewards"); revalidatePath("/admin"); revalidatePath("/");
}
/** Save who won (a snapshot of the current #1 in each class), or clear it. */
export async function recordWinners(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  if (fd.get("undo")) await db()`UPDATE reward_dates SET given = false, winners = NULL WHERE id = ${id}`;
  else {
    const { leaders, rewardDays, roundWindow } = await import("@/lib/cp");
    const d = (await rewardDays()).find((x) => x.id === id);
    if (!d) return;
    const w = await leaders(d.kind === "round" ? roundWindow(d) : undefined);
    await db()`UPDATE reward_dates SET given = true, winners = ${JSON.stringify(w)}::jsonb WHERE id = ${id}`;
  }
  revalidatePath("/admin/rewards"); revalidatePath("/admin"); revalidatePath("/");
}

/** Settle a tied class for a recorded reward day: open a Reward Showdown on the projector. */
export async function startShowdown(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id"), cls = str(fd, "cls") ?? "";
  const { rewardDays } = await import("@/lib/cp");
  const d = (await rewardDays()).find((x) => x.id === id);
  if (!d || !cls) return;
  const { createShowdown } = await import("@/lib/showdown");
  const r = await createShowdown(d.id, cls, str(fd, "chapter") ?? "", d.kind === "final" ? "End-of-semester" : `Round ${d.no}`);
  if ("error" in r) redirect(`/admin/rewards?err=${encodeURIComponent(r.error!)}`);
  redirect(`/admin/arena/${r.id}`);
}

/** Edit or delete a recorded CP entry (request or key-in). */
export async function editCp(_: any, fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  if (!id) return { error: "Missing entry." };
  if (fd.get("delete")) { await db()`DELETE FROM cp_entries WHERE id = ${id}`; cpPaths(); revalidatePath("/admin/students", "layout"); return { ok: "Deleted", at: Date.now(), gone: true }; }
  const pts = Math.round(Number(str(fd, "points") ?? NaN)), reason = str(fd, "reason");
  if (!Number.isFinite(pts) || Math.abs(pts) > 100) return { error: "Points must be between -100 and 100." };
  if (!reason) return { error: "Add a reason." };
  await db()`UPDATE cp_entries SET points = ${pts}, reason = ${reason}, class_date = ${str(fd, "class_date")}::date,
    status = CASE WHEN status = 'rejected' AND ${pts} <> 0 THEN 'approved' ELSE status END WHERE id = ${id}`;
  cpPaths(); revalidatePath("/admin/students", "layout");
  return { ok: "Saved", at: Date.now() };
}

/** Override (or reset) an automatic task/assessment CP line for one student. */
export async function adjustAutoCp(_: any, fd: FormData) {
  await requireAdmin();
  const sid = num(fd, "student_id"), item = num(fd, "item_id"), src = str(fd, "src");
  if (!sid || !item || !["task", "assessment"].includes(src || "")) return { error: "Missing line." };
  if (fd.get("reset")) {
    await db()`DELETE FROM cp_adjust WHERE student_id = ${sid} AND src = ${src} AND item_id = ${item}`;
  } else {
    const pts = Math.round(Number(str(fd, "points") ?? NaN));
    if (!Number.isFinite(pts) || Math.abs(pts) > 100) return { error: "Points must be between -100 and 100." };
    await db()`INSERT INTO cp_adjust(student_id, src, item_id, points, note) VALUES (${sid}, ${src}, ${item}, ${pts}, ${str(fd, "note")})
      ON CONFLICT (student_id, src, item_id) DO UPDATE SET points = EXCLUDED.points, note = EXCLUDED.note, updated_at = now()`;
  }
  cpPaths(); revalidatePath("/admin/students", "layout");
  return { ok: fd.get("reset") ? "Back to automatic" : "Saved", at: Date.now() };
}

/* ---------- Student database: intervention notes (same private notes as the student's profile) ---------- */
export async function saveStudentNotes(_: any, fd: FormData) {
  await requireAdmin();
  const sid = num(fd, "sid");
  if (!sid) return { error: "Student not found." };
  await db()`UPDATE students SET notes = ${str(fd, "notes")} WHERE id = ${sid}`;
  revalidatePath(`/admin/database/${sid}`);
  revalidatePath("/admin/database");
  revalidatePath(`/admin/students/${sid}`);
  return { ok: "Saved.", at: Date.now() };
}

/* ---------- Student database: PKA and zone tags (dropdowns on the table and record page) ---------- */
export async function saveStudentTag(sid: number, field: string, value: string) {
  await requireAdmin();
  if (!(field in TAGS)) return { error: "Unknown field." };
  const v = value.trim() || null;
  if (v !== null && !TAGS[field as keyof typeof TAGS].options.includes(v)) return { error: "Not one of the choices." };
  const id = Number(sid);
  if (!Number.isInteger(id)) return { error: "Student not found." };
  // field is checked against the fixed list above, so only these four column names can reach the query.
  if (field === "pka") await db()`UPDATE students SET pka = ${v} WHERE id = ${id}`;
  else if (field === "zone1") await db()`UPDATE students SET zone1 = ${v} WHERE id = ${id}`;
  else if (field === "zone2") await db()`UPDATE students SET zone2 = ${v} WHERE id = ${id}`;
  else if (field === "zone3") await db()`UPDATE students SET zone3 = ${v} WHERE id = ${id}`;
  revalidatePath("/admin/database");
  revalidatePath(`/admin/database/${id}`);
  return { ok: true };
}
