import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession, isAdmin } from "@/lib/auth";
import { fromLocalInput } from "@/lib/format";
import { clearOwnDue, deleteAndReopen, reopenFor, submitForStudent } from "@/lib/studentTask";

export const maxDuration = 60;

/**
 * POST FormData, admin only (lib/studentTask.ts):
 *   action=reopen  studentIds="1,2,3" due=YYYY-MM-DDTHH:mm (MYT) note?
 *   action=clear   studentId
 *   action=delete  studentId due note?
 *   action=submit  studentId file cp (integer, 0 = no CP)
 */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const s = await getSession();
  if (!s || !(await isAdmin(s))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const aid = Number((await params).aid);
  const fd = await req.formData().catch(() => null);
  if (!fd || !aid) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const action = String(fd.get("action") || "");
  const sid = Number(fd.get("studentId"));
  const note = String(fd.get("note") || "").trim() || null;
  const dueRaw = String(fd.get("due") || "");
  const due = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dueRaw) ? fromLocalInput(dueRaw) : null;
  const needDue = () => (!due ? "Pick the new deadline." : new Date(due).getTime() <= Date.now() ? "The new deadline has to be in the future." : null);
  try {
    let done = 0;
    if (action === "reopen") {
      const ids = String(fd.get("studentIds") || "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
      if (!ids.length) return NextResponse.json({ error: "Tick at least one student." }, { status: 400 });
      const bad = needDue(); if (bad) return NextResponse.json({ error: bad }, { status: 400 });
      done = await reopenFor(aid, ids, due!, note);
    } else if (action === "clear" && sid) {
      await clearOwnDue(aid, sid); done = 1;
    } else if (action === "delete" && sid) {
      const bad = needDue(); if (bad) return NextResponse.json({ error: bad }, { status: 400 });
      await deleteAndReopen(aid, sid, due!, note); done = 1;
    } else if (action === "submit" && sid) {
      const file = fd.get("file");
      const cp = Number(fd.get("cp"));
      if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "Attach the PDF or image." }, { status: 400 });
      if (!Number.isInteger(cp) || cp < -100 || cp > 100) return NextResponse.json({ error: "CP must be a whole number from -100 to 100." }, { status: 400 });
      const err = await submitForStudent(aid, sid, file, cp);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
      done = 1;
    } else return NextResponse.json({ error: "Bad request" }, { status: 400 });
    revalidatePath(`/admin/assignments/${aid}`);
    revalidatePath("/tasks");
    return NextResponse.json({ done });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Couldn't save." }, { status: 500 });
  }
}
