import { NextResponse } from "next/server";
import { actingStudent, getSession, isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { accessToken } from "@/lib/drive";
import { REACH_SQL } from "@/lib/target";
import { attachmentsOf } from "@/lib/attachments";

/** Drive file id from a stored ref ("drive:ID") or a pasted Google Drive / Docs link. */
function driveId(ref: string): string | null {
  if (ref.startsWith("drive:")) return ref.slice(6);
  const m = ref.match(/\/d\/([a-zA-Z0-9_-]{10,})/) || ref.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  return m ? m[1] : null;
}

/**
 * Attachment of a protected task, only for the in-app viewer: the task must reach the student (class + zone/PKA targeting).
 * Google Docs/Slides are exported as PDF. Never cached, never offered as a download.
 */
export async function GET(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const sess = await getSession();
  if (!sess) return new NextResponse("Unauthorized", { status: 401 });
  const admin = sess.role === "admin" && (await isAdmin(sess));
  const a = (await db()`SELECT attachment_url, attachments, class_code, published, protected FROM assignments WHERE id = ${Number(aid)}`)[0];
  // ?i= picks one of the task's attachments (0 = first).
  const att = attachmentsOf(a)[Math.max(0, Number(new URL(req.url).searchParams.get("i")) || 0)];
  if (!att) return new NextResponse("Not found", { status: 404 });
  if (!admin) {
    const viewer = await actingStudent();
    const ok = viewer && a.published
      ? (await db()`SELECT 1 FROM assignments a JOIN students st ON st.id = ${viewer.sid} WHERE a.id = ${Number(aid)} AND ${db().unsafe(REACH_SQL("a", "st"))}`).length > 0
      : false;
    if (!ok) return new NextResponse("Forbidden", { status: 403 });
  }
  const id = driveId(att.ref);
  if (!id) return new NextResponse("This attachment is a link the app can't open. Ask Sir to upload the file.", { status: 422 });
  try {
    const tok = await accessToken();
    const meta = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=mimeType&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    const mime: string = meta.mimeType || "application/octet-stream";
    const url = mime.startsWith("application/vnd.google-apps")
      ? `https://www.googleapis.com/drive/v3/files/${id}/export?mimeType=application/pdf`
      : `https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } });
    if (!r.ok) return new NextResponse("File not found", { status: r.status });
    return new NextResponse(r.body, {
      headers: {
        "Content-Type": mime.startsWith("application/vnd.google-apps") ? "application/pdf" : mime,
        "Content-Disposition": "inline",
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e: any) {
    return new NextResponse(e.message, { status: 500 });
  }
}
