// Difficulty levels for Class Clash (no server imports, so client forms can use it too).
/** Difficulty of a quiz question or bridge. */
export const LEVELS = ["easy", "medium", "hard"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABEL: Record<Level, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
export const LEVEL_TONE: Record<Level, string> = { easy: "bg-sky-100 text-sky-700", medium: "bg-violet-100 text-violet-700", hard: "bg-rose-100 text-rose-700" };
export const asLevel = (x: unknown): Level => (LEVELS.includes(x as Level) ? (x as Level) : "medium");
/** Level choices in game setup. "mix" uses every level. */
export const LEVEL_PICKS = [
  { key: "mix", label: "Mix (all levels)", levels: ["easy", "medium", "hard"] },
  { key: "easy", label: "Easy", levels: ["easy"] },
  { key: "medium", label: "Medium", levels: ["medium"] },
  { key: "hard", label: "Hard", levels: ["hard"] },
  { key: "easy-medium", label: "Easy + Medium", levels: ["easy", "medium"] },
  { key: "medium-hard", label: "Medium + Hard", levels: ["medium", "hard"] },
] as const satisfies readonly { key: string; label: string; levels: readonly Level[] }[];
export type LevelPick = (typeof LEVEL_PICKS)[number]["key"];
export const levelPick = (x: unknown) => LEVEL_PICKS.find((p) => p.key === x) ?? LEVEL_PICKS[0];
