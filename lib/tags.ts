/**
 * Intervention tags the lecturer sets per student on the Student database (stored on students: pka, zone1, zone2, zone3).
 * Change the option lists here; the order is the sort order. Client-safe (no database imports).
 */
export const PKA_OPTIONS = ["Booster", "Aim A", "CoMath"] as const;
export const ZONE_OPTIONS = ["Blue", "Green", "Yellow", "Red"] as const;

export const TAGS = {
  pka: { label: "PKA", options: PKA_OPTIONS as readonly string[] },
  zone1: { label: "Zone 1.0", options: ZONE_OPTIONS as readonly string[] },
  zone2: { label: "Zone 2.0", options: ZONE_OPTIONS as readonly string[] },
  zone3: { label: "Zone 3.0", options: ZONE_OPTIONS as readonly string[] },
} as const;
export type TagField = keyof typeof TAGS;
export const TAG_FIELDS = Object.keys(TAGS) as TagField[];

/** Colour for a zone or PKA value (Tailwind classes for the dropdown and the My status card). PKA: Aim A purple, Booster orange, CoMath grey. */
export function tagTone(v: string | null | undefined) {
  switch ((v ?? "").toLowerCase()) {
    case "blue": return "bg-sky-50 text-sky-700 border-sky-200";
    case "green": return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "yellow": return "bg-amber-50 text-amber-700 border-amber-200";
    case "red": return "bg-rose-50 text-rose-700 border-rose-200";
    case "aim a": return "bg-purple-100 text-purple-800 border-purple-300";
    case "booster": return "bg-orange-100 text-orange-800 border-orange-300";
    case "comath": return "bg-slate-200 text-slate-700 border-slate-400";
    case "": return "bg-white text-slate-400 border-slate-200";
    default: return "bg-brand-50 text-brand-700 border-brand-200";
  }
}
/** Sort position of a value in its option list (unset = null, sorts last). */
export const tagRank = (f: TagField, v: string | null | undefined) => {
  const i = v ? TAGS[f].options.indexOf(v) : -1;
  return i < 0 ? (v ? TAGS[f].options.length : null) : i;
};
