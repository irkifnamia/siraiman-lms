import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, verifySession, type Session } from "./session";
import { db, getSetting } from "./db";
import { BRAND } from "@/lib/brand";

export const PREVIEW = "lms_preview";

export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  return verifySession(c.get(COOKIE)?.value);
}

/** Lecturer session is valid only if it was issued after the last password change. */
export async function isAdmin(s: Session | null) {
  if (!s || s.role !== "admin") return false;
  const ver = (await getSetting("admin_session_ver")) || "0";
  return (s.ver || "0") === ver;
}

export async function requireAdmin(): Promise<Session> {
  const s = await getSession();
  if (!(await isAdmin(s))) redirect(s ? "/logout" : "/login");
  return s!;
}

export type StudentSession = Session & { sid: number; preview?: boolean };

/** Student session — or, for the lecturer in "Student view", the chosen student's session (read-only). */
/** Same as requireStudent but returns null instead of redirecting (for API routes). */
export async function actingStudent(): Promise<StudentSession | null> {
  const s = await getSession();
  if (s?.role === "admin") {
    const pid = Number((await cookies()).get(PREVIEW)?.value);
    if (!pid || !(await isAdmin(s))) return null;
    const r = (await db()`SELECT id, nickname, full_name, class_code FROM students WHERE id = ${pid}`)[0];
    return r ? { role: "student", sid: r.id, name: r.nickname || r.full_name, cls: r.class_code, preview: true } : null;
  }
  return s?.role === "student" && s.sid ? (s as StudentSession) : null;
}

export async function requireStudent(): Promise<StudentSession> {
  const s = await getSession();
  if (s?.role === "admin") {
    const pid = Number((await cookies()).get(PREVIEW)?.value);
    if (pid && (await isAdmin(s))) {
      const r = (await db()`SELECT id, nickname, full_name, class_code FROM students WHERE id = ${pid}`)[0];
      if (r) return { role: "student", sid: r.id, name: r.nickname || r.full_name, cls: r.class_code, preview: true };
    }
    redirect("/admin");
  }
  if (!s || s.role !== "student" || !s.sid) redirect("/login");
  return s as StudentSession;
}

export const PREVIEW_MSG = "In Student view you can only record absence reports. The student must do this themselves.";

/** Lecturer profile shown in the app and on the login page. */
export async function adminProfile() {
  const [name, username] = await Promise.all([getSetting("admin_display_name"), getSetting("admin_username")]);
  return { name: name || BRAND.teacher, username: username || "" };
}
