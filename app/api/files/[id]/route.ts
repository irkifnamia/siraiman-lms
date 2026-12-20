import { NextResponse } from "next/server";
import { getSession, isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { streamFromDrive } from "@/lib/drive";
import { REACH_SQL } from "@/lib/target";

/** Streams a private Drive file to the lecturer, or to the student who owns it / class it's shared with. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSession();
  if (!s) return new NextResponse("Unauthorized", { status: 401 });
  const ref = `drive:${id}`;
  if (s.role === "admin" && !(await isAdmin(s))) return new NextResponse("Session expired", { status: 401 });
  if (s.role !== "admin") {
    const ok = await db()`
      SELECT 1 FROM submissions WHERE file_url = ${ref} AND student_id = ${s.sid}
      UNION ALL SELECT 1 FROM submissions WHERE marked_file_url = ${ref} AND student_id = ${s.sid} AND annotated_returned_at IS NOT NULL
      UNION ALL SELECT 1 FROM assignments a JOIN scheme_access sa ON sa.assignment_id = a.id AND sa.student_id = ${s.sid} WHERE a.scheme_url = ${ref}
      UNION ALL SELECT 1 FROM assignments a JOIN students st ON st.id = ${s.sid} WHERE (a.attachment_url = ${ref} OR a.attachments @> ${JSON.stringify([{ ref }])}::jsonb) AND a.published AND NOT a.protected AND ${db().unsafe(REACH_SQL("a", "st"))}
      UNION ALL SELECT 1 FROM absence_notes WHERE file_url = ${ref} AND student_id = ${s.sid}
      UNION ALL SELECT 1 FROM resources WHERE url = ${ref} AND (class_code IS NULL OR class_code = ${s.cls})
      LIMIT 1`;
    if (!ok.length) return new NextResponse("Forbidden", { status: 403 });
  }
  try {
    const { res, name, type } = await streamFromDrive(id);
    if (!res.ok) return new NextResponse("File not found", { status: res.status });
    return new NextResponse(res.body, {
      headers: {
        "Content-Type": type,
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(name || "file")}`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (e: any) {
    return new NextResponse(e.message, { status: 500 });
  }
}
