import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession, isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiConfigured, markOne, toMark } from "@/lib/aiMark";

// One submission per request, so a class of 50 never hits the function time limit.
export const maxDuration = 300;

async function guard() {
  const s = await getSession();
  return s && (await isAdmin(s));
}

/** GET → the submission ids still to mark for this task. */
export async function GET(_: Request, { params }: { params: Promise<{ aid: string }> }) {
  if (!(await guard())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const aid = Number((await params).aid);
  const a = (await db()`SELECT scheme_url, due_at FROM assignments WHERE id = ${aid}`)[0];
  if (!a) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (!aiConfigured()) return NextResponse.json({ error: "Mark with Claude is off: add ANTHROPIC_API_KEY in Vercel first." }, { status: 400 });
  if (!a.scheme_url) return NextResponse.json({ error: "Attach a marking scheme to this task first (Edit → Marking scheme)." }, { status: 400 });
  if (a.due_at && new Date(a.due_at) > new Date()) return NextResponse.json({ error: "Mark with Claude opens after the deadline." }, { status: 400 });
  const ids = (await toMark(aid)).map((r) => r.id as number);
  return NextResponse.json({ ids });
}

/** POST { subId } → marks one submission and saves Claude's draft. */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  if (!(await guard())) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!aiConfigured()) return NextResponse.json({ error: "Add ANTHROPIC_API_KEY in Vercel first." }, { status: 400 });
  const aid = Number((await params).aid);
  const body = await req.json().catch(() => null);
  if (body?.last) { revalidatePath(`/admin/assignments/${aid}`); return NextResponse.json({ ok: true }); }
  const subId = Number(body?.subId);
  if (!subId) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  return NextResponse.json(await markOne(aid, subId));
}
