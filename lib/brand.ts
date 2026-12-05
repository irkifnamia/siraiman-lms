/**
 * Per-deployment branding. One codebase runs as several apps (e.g. SIR AIMAN LMS, MADAM ZAHIRAH LMS):
 * each Vercel project sets these NEXT_PUBLIC_ variables. Unset = the original Sir Aiman app.
 */
const env = (v: string | undefined, d: string) => (v && v.trim() ? v.trim() : d);

const THEMES = {
  teal: { theme: "#0f6661", hero: "#0f6661", accent: "#0d8078", track: "#e2efec" },
  pink: { theme: "#111111", hero: "#111111", accent: "#db2777", track: "#fbe4ef" },
} as const;
export type ThemeName = keyof typeof THEMES;

const theme = (env(process.env.NEXT_PUBLIC_THEME, "teal") in THEMES ? env(process.env.NEXT_PUBLIC_THEME, "teal") : "teal") as ThemeName;
const logoDir = env(process.env.NEXT_PUBLIC_LOGO_DIR, "");

export const BRAND = {
  /** Full app name, e.g. "SIR AIMAN LMS". */
  name: env(process.env.NEXT_PUBLIC_APP_NAME, "SIR AIMAN LMS"),
  /** Short name used in headers, e.g. "Sir Aiman LMS". */
  short: env(process.env.NEXT_PUBLIC_APP_SHORT, "Sir Aiman LMS"),
  /** How students address the lecturer, e.g. "Sir Aiman". */
  teacher: env(process.env.NEXT_PUBLIC_TEACHER, "Sir Aiman"),
  /** Full legal name, for the privacy page. */
  teacherFull: env(process.env.NEXT_PUBLIC_TEACHER_FULL, "Aiman Fikri bin Jamaludin"),
  subject: env(process.env.NEXT_PUBLIC_SUBJECT, "Mathematics"),
  /** This semester's course code, e.g. DM025 / SK025. */
  course: env(process.env.NEXT_PUBLIC_COURSE, "DM025"),
  college: env(process.env.NEXT_PUBLIC_COLLEGE, "Kedah Matriculation College"),
  contact: env(process.env.NEXT_PUBLIC_CONTACT_EMAIL, "irkifnamia@gmail.com"),
  usernameHint: env(process.env.NEXT_PUBLIC_USERNAME_HINT, "siraiman"),
  /** Class codes in display order; sets each class's colour in the timetable. */
  classes: env(process.env.NEXT_PUBLIC_CLASSES, "F3T1,H7T5,J1T2").split(",").map((c) => c.trim()).filter(Boolean),
  /** Labels for the two matriculation grade columns (stored as dm015 / dm025). */
  semGrades: (env(process.env.NEXT_PUBLIC_SEM_GRADES, "DM015,DM025").split(",").map((c) => c.trim()).concat(["DM015", "DM025"]).slice(0, 2)) as [string, string],
  theme,
  colors: THEMES[theme],
  /** Logo files live in /public (default) or /public/<LOGO_DIR>. */
  logo: (f: string) => `${logoDir ? `/${logoDir.replace(/^\/|\/$/g, "")}` : ""}/${f}`,
};
