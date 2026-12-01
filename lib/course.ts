// Course assessment structure and chapter distribution (2026-2027 Sem 2).
export const WEIGHTS = [
  { key: "ind", label: "Individual assignment", short: "Ind. assignment", pct: 20, bar: "bg-brand-600", dot: "bg-brand-600" },
  { key: "grp", label: "Group assignment", short: "Group assignment", pct: 20, bar: "bg-sky-500", dot: "bg-sky-500" },
  { key: "ups", label: "UPS 1, 2 & 3", short: "UPS 1–3", pct: 20, bar: "bg-amber-400", dot: "bg-amber-400" },
  { key: "pspm", label: "PSPM exam", short: "PSPM exam", pct: 40, bar: "bg-violet-500", dot: "bg-violet-500" },
] as const;

export type ChapterRow = { chap: number; name: string; pspm?: string; ups?: string; ind?: boolean; grp?: boolean };
export const CHAPTERS: ChapterRow[] = [
  { chap: 1, name: "Numerical methods", pspm: "B", ups: "UPS 1" },
  { chap: 2, name: "Integration", pspm: "B", ups: "UPS 1" },
  { chap: 3, name: "Differential equations", pspm: "B", ups: "UPS 2" },
  { chap: 4, name: "Conic sections", ups: "UPS 2", ind: true },
  { chap: 5, name: "Vectors", pspm: "A", ind: true },
  { chap: 6, name: "Data description", ups: "UPS 3", grp: true },
  { chap: 7, name: "Probability", ups: "UPS 3", grp: true },
  { chap: 8, name: "Random variables", pspm: "A & B" },
  { chap: 9, name: "Special probability distributions", pspm: "A & B" },
];
