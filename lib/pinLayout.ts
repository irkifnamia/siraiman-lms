/**
 * Lays out a marked draft the way Mini Task 1 and 2 were marked by hand:
 * a header (name | task, per-question scores, total) in the right-hand panel, then one box per
 * mark code (B1, K1, K1√, J0 …) with a short reason, pinned by a dot and a leader line to the
 * line of working it belongs to. Output is the Marker's annotation format (lib/ink.ts), panel 0.62.
 *
 * Coordinates: x is a fraction of (page width + panel), y a fraction of the page height.
 * Text must stay in plain ASCII (pi, sqrt, ^2) except "K1√", because the returned PDF uses Helvetica.
 */
export const PIN_PANEL = 0.62;
const P = 1 / (1 + PIN_PANEL);
const LEFT = P + 0.022, RIGHT = 0.985;
const RED = "#e11d48", DARK = "#9f1239", INK = "#1e293b", GREY = "#64748b", PINK = "#fda4af";

export type Pin = {
  question: string;    // e.g. "1", "2(a)"
  codes: string[];     // e.g. ["K1"] or ["B0", "K0", "J0"] for an unattempted part
  page: number;        // 0-based page; -1 = no particular line (box only, no pin)
  x: number; y: number; // fractions of the student's page (0–1)
  comment: string;
};

export function asciiMath(t: string) {
  const map: [string, string][] = [["π", "pi"], ["√", "sqrt"], ["²", "^2"], ["³", "^3"], ["⁴", "^4"], ["⁵", "^5"], ["≈", "~"], ["–", "-"], ["—", "-"], ["×", "x"], ["÷", "/"], ["≤", "<="], ["≥", ">="], ["∫", "integral "]];
  for (const [a, b] of map) t = t.split(a).join(b);
  return t.replace(/[^\x20-\x7E]/g, "?");
}

function wrap(text: string, width: number, max = 4) {
  const words = text.split(/\s+/).filter(Boolean), out: string[] = [];
  let line = "";
  for (const w of words) {
    if (!line) line = w;
    else if ((line + " " + w).length <= width) line += " " + w;
    else { out.push(line); line = w; }
  }
  if (line) out.push(line);
  return out.slice(0, max);
}

const r4 = (v: number) => Math.round(v * 10000) / 10000;
const earned = (c: string) => /^[A-Z]+[1-9]/.test(c);

/**
 * @param pageAspects height/width of each page of the student's work, as displayed
 * @param header first header line, e.g. "NAME  |  MINI TASK 2"
 * @param scoreLine second header line, e.g. "Q1 6/6   Q2 11/11   TOTAL 17/17"
 */
export function buildPinAnnotations(pageAspects: number[], header: string, scoreLine: string, pins: Pin[]) {
  const Ht = (pageAspects.length ? pageAspects : [1.414]).map((a) => (a > 0 ? a : 1.414) / (1 + PIN_PANEL));
  const items: any[] = [];
  const T = (page: number, x: number, y: number, size: number, text: string, color: string) =>
    items.push({ k: "text", page, x: r4(x), y: r4(y), size: r4(size), text, color });
  const L = (page: number, pts: number[], w: number, color: string) => items.push({ k: "ink", page, w: r4(w), pts: pts.map(r4), color });

  T(0, LEFT, 0.0292 / Ht[0], 0.017, asciiMath(header), INK);
  T(0, LEFT, 0.0526 / Ht[0], 0.0125, asciiMath(scoreLine), RED);

  type Row = Pin & { code: string; n: number; got: number; nopin: boolean; lines: string[]; lab: boolean; top: number; h: number };
  let last = 0;
  const rows: Row[] = pins.map((p) => {
    const page = p.page >= 0 && p.page < Ht.length ? p.page : -1;
    const nopin = page < 0;
    const r = { ...p, page: nopin ? last : page, nopin, code: p.codes.join(" "), n: p.codes.length, got: p.codes.filter(earned).length, lines: [], lab: false, top: 0, h: 0 } as Row;
    last = r.page;
    return r;
  });

  for (const pg of [...new Set(rows.map((r) => r.page))].sort((a, b) => a - b)) {
    const prs = rows.filter((r) => r.page === pg);
    const H = Ht[pg], start = pg === 0 ? 0.072 : 0.012, avail = H - start - 0.008;
    const seen = new Set<string>();
    let need = 0;
    for (const r of prs) {
      r.lines = wrap(asciiMath(r.comment || ""), r.code.length <= 2 ? 40 : r.n === 1 ? 38 : 30);
      if (!r.lines.length) r.lines = [""];
      r.lab = !seen.has(r.question); seen.add(r.question);
      need += (r.lab ? 0.0225 : 0) + 0.043 + 0.01545 * (r.lines.length - 1) + 0.0078;
    }
    const s = Math.max(0.4, Math.min(1, avail / need));
    const LAB = 0.0225 * s, GAP = 0.0078 * s, LH = 0.01545 * s, BH = 0.043 * s;
    let cur = start;
    for (const r of prs) {
      r.h = BH + LH * (r.lines.length - 1);
      const want = r.nopin ? cur : r.y * H - 0.0215 * s;
      r.top = Math.max(want, cur + (r.lab ? LAB : 0)); cur = r.top + r.h + GAP;
    }
    let lim = H - 0.006;
    for (const r of [...prs].reverse()) {
      if (r.top + r.h > lim) r.top = lim - r.h;
      lim = r.top - GAP - (r.lab ? LAB : 0);
    }
    cur = start;
    for (const r of prs) { r.top = Math.max(r.top, cur + (r.lab ? LAB : 0)); cur = r.top + r.h + GAP; }

    const f = (a: number) => a / H;
    for (const r of prs) {
      const { top, h } = r;
      if (r.lab) T(pg, LEFT, f(top - GAP - 0.0035 * s), 0.0115 * s, `QUESTION ${asciiMath(r.question)}`, GREY);
      L(pg, [LEFT, f(top), RIGHT, f(top)], 0.0012, PINK);
      L(pg, [RIGHT, f(top), RIGHT, f(top + h)], 0.0012, PINK);
      L(pg, [RIGHT, f(top + h), LEFT, f(top + h)], 0.0012, PINK);
      L(pg, [LEFT + 0.002, f(top + 0.0019 * s), LEFT + 0.002, f(top + h - 0.0019 * s)], 0.005, RED);
      const cy = f(top + 0.0215 * s);
      // keep √ only in K1√ (the PDF font draws it as a tick); anything else goes ASCII
      const code = r.code.split(" ").map((c) => (/^[A-Z]+\d√$/.test(c) ? c : asciiMath(c))).join(" ");
      T(pg, LEFT + 0.014, cy, (r.n === 1 ? 0.021 : 0.016) * s, code, r.got ? RED : DARK);
      const cw = code.length <= 2 ? 0.052 : r.n === 1 ? 0.065 : 0.014 + 0.0105 * code.length;
      const cx = LEFT + cw * (s > 0.8 ? 1 : s + 0.15);
      r.lines.forEach((t, i) => T(pg, cx, f(top + 0.0232 * s + LH * i), 0.0118 * s, t, INK));
      if (!r.nopin) {
        const px = Math.min(1, Math.max(0, r.x)) * P, py = Math.min(1, Math.max(0, r.y));
        L(pg, [px, py], 0.009, RED);
        L(pg, [px, py, P - 0.008, py, LEFT, cy], 0.0016, RED);
      }
    }
  }
  return { v: 1 as const, panel: PIN_PANEL, items };
}

/** "1(a)" → "1": the top-level question a part belongs to. */
export const topQuestion = (q: string) => (String(q).match(/\d+/) || [String(q).trim() || "?"])[0];

/** Header score line from per-part results: "Q1 3/4   Q2 2/4   TOTAL 5/8". */
export function scoreLine(parts: { question: string; awarded: number; max: number }[]) {
  const by = new Map<string, { a: number; m: number }>();
  for (const p of parts) {
    const k = topQuestion(p.question), v = by.get(k) || { a: 0, m: 0 };
    v.a += p.awarded; v.m += p.max; by.set(k, v);
  }
  const fmt = (n: number) => String(Math.round(n * 100) / 100);
  const tot = [...by.values()].reduce((s, v) => ({ a: s.a + v.a, m: s.m + v.m }), { a: 0, m: 0 });
  return [...by.entries()].map(([k, v]) => `Q${k} ${fmt(v.a)}/${fmt(v.m)}`).concat(`TOTAL ${fmt(tot.a)}/${fmt(tot.m)}`).join("   ");
}
