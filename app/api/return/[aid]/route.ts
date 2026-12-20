import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession, isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { RETURN_KINDS, returnAnnotatedOne, returnMarks, returnScheme, type ReturnKind } from "@/lib/returns";

// Annotated copies are built one per request (PDF build + Drive upload), so a whole class never hits the time limit.
export const maxDuration = 120;

/**
 * POST { kind: "mark" | "scheme", studentIds: number[] } → applied to all at once
 * POST { kind: "annotated", studentId: number }          → one student's marked PDF
 */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const s = await getSession();
  if (!s || !(await isAdmin(s))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const aid = Number((await params).aid);
  const body = await req.json().catch(() => null);
  const kind = body?.kind as ReturnKind;
  if (!RETURN_KINDS.includes(kind)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  try {
    if (kind === "annotated") {
      const sid = Number(body.studentId);
      const sub = (await db()`SELECT sb.id, st.nickname FROM students st LEFT JOIN submissions sb ON sb.student_id = st.id AND sb.assignment_id = ${aid} WHERE st.id = ${sid}`)[0];
      if (!sub) return NextResponse.json({ error: "Student not found" }, { status: 404 });
      const r = sub.id ? await returnAnnotatedOne(sub.id) : { ok: false, why: "no submission" };
      revalidatePath(`/admin/assignments/${aid}`);
      return NextResponse.json({ done: r.ok ? 1 : 0, skipped: r.ok ? [] : [{ name: sub.nickname, why: r.why }] });
    }
    const ids = (Array.isArray(body.studentIds) ? body.studentIds : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0);
    if (!ids.length) return NextResponse.json({ error: "Select at least one student." }, { status: 400 });
    const r = kind === "mark" ? await returnMarks(aid, ids) : await returnScheme(aid, ids);
    revalidatePath(`/admin/assignments/${aid}`);
    return NextResponse.json(r);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Couldn't return." }, { status: 500 });
  }
}
