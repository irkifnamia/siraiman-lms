import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { actingStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { driveConnected, uploadAbsenceDoc } from "@/lib/drive";
import { NOTE_REASONS } from "@/lib/absenceNotes";
import { BRAND } from "@/lib/brand";

export const maxDuration = 60;

/** Student sends an absence reason with an optional supporting document (MC, letter…). */
export async function POST(req: Request) {
  // In Student view the lecturer may send a report on the student's behalf.
  const s = await actingStudent();
  if (!s) return NextResponse.json({ error: "Your session has expired. Please log in again." }, { status: 401 });
  let fd: FormData;
  try { fd = await req.formData(); } catch { return NextResponse.json({ error: "The upload was cut off. Please try again." }, { status: 400 }); }
  const start = String(fd.get("start_date") || ""), end = String(fd.get("end_date") || "") || start;
  const reason = String(fd.get("reason") || ""), detail = String(fd.get("detail") || "").trim() || null;
  const file = fd.get("file") as File | null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return NextResponse.json({ error: "Choose the date you were absent." }, { status: 400 });
  if (end < start) return NextResponse.json({ error: "The end date can't be before the start date." }, { status: 400 });
  if (!NOTE_REASONS.includes(reason)) return NextResponse.json({ error: "Choose a reason." }, { status: 400 });
  if (reason === "Other" && !detail) return NextResponse.json({ error: "Explain the reason in the details box." }, { status: 400 });
  let fileUrl: string | null = null, fileName: string | null = null;
  try {
    if (file && file.size > 0) {
      if (!(await driveConnected())) return NextResponse.json({ error: `Document upload isn't available right now. Send it without the document and show it to ${BRAND.teacher}.` }, { status: 400 });
      const st = (await db()`SELECT matric, nickname FROM students WHERE id = ${s.sid}`)[0];
      const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
      const id = await uploadAbsenceDoc(file, `${start}_${st.matric}_${st.nickname}${ext}`, s.cls || "");
      fileUrl = `drive:${id}`; fileName = file.name;
    }
    await db()`INSERT INTO absence_notes(student_id, start_date, end_date, reason, detail, file_url, file_name, by_lecturer)
      VALUES (${s.sid}, ${start}, ${end}, ${reason}, ${detail}, ${fileUrl}, ${fileName}, ${!!s.preview})`;
  } catch (e: any) {
    console.error("absence-note failed", e);
    return NextResponse.json({ error: e?.message?.includes("4 MB") ? "The document is too large (max 4 MB)." : "Couldn't send it. Please try again in a minute." }, { status: 500 });
  }
  revalidatePath("/absence");
  revalidatePath("/admin/student-absences");
  return NextResponse.json({ ok: s.preview ? `Recorded for ${s.name}.` : `Sent to ${BRAND.teacher}.` });
}
