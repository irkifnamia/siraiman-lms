/**
 * Starter content for Chapter 2 (Integration), drafted by Claude for the lecturer to review.
 * Inserted once with status 'pending' (only in the DM025 app); nothing is used in a game until approved.
 */
export const SEED_CHAPTER = "2. Integration";

type Mcq = [question: string, options: string[], answer: number, time: number];
export const SEED_QUESTIONS: Mcq[] = [
  ["Find $\\int (3x^2 - 4x + 5)\\,dx$.", ["$x^3 - 2x^2 + 5x + C$", "$6x - 4 + C$", "$x^3 - 4x^2 + 5x + C$", "$3x^3 - 2x^2 + 5 + C$"], 0, 20],
  ["Find $\\int e^{3x}\\,dx$.", ["$\\frac{1}{3}e^{3x} + C$", "$3e^{3x} + C$", "$e^{3x} + C$", "$\\frac{e^{3x+1}}{3x+1} + C$"], 0, 20],
  ["Find $\\int \\frac{1}{2x+1}\\,dx$.", ["$\\frac{1}{2}\\ln|2x+1| + C$", "$\\ln|2x+1| + C$", "$2\\ln|2x+1| + C$", "$-\\frac{1}{(2x+1)^2} + C$"], 0, 20],
  ["Find $\\int \\cos 4x\\,dx$.", ["$\\frac{1}{4}\\sin 4x + C$", "$-\\frac{1}{4}\\sin 4x + C$", "$4\\sin 4x + C$", "$-4\\sin 4x + C$"], 0, 20],
  ["Find $\\int \\sec^2 x\\,dx$.", ["$\\tan x + C$", "$\\sec x\\tan x + C$", "$\\frac{\\sec^3 x}{3} + C$", "$-\\cot x + C$"], 0, 20],
  ["Using $u = x^2 + 1$, find $\\int 2x(x^2+1)^3\\,dx$.", ["$\\frac{(x^2+1)^4}{4} + C$", "$\\frac{(x^2+1)^4}{2} + C$", "$\\frac{x^2(x^2+1)^4}{4} + C$", "$(x^2+1)^4 + C$"], 0, 30],
  ["Find $\\int \\frac{\\ln x}{x}\\,dx$.", ["$\\frac{(\\ln x)^2}{2} + C$", "$\\ln(\\ln x) + C$", "$\\frac{1}{x^2} + C$", "$x\\ln x - x + C$"], 0, 30],
  ["Find $\\int \\frac{2x}{x^2+5}\\,dx$.", ["$\\ln(x^2+5) + C$", "$2\\ln(x^2+5) + C$", "$\\frac{1}{x^2+5} + C$", "$\\frac{1}{2}\\ln(x^2+5) + C$"], 0, 30],
  ["Find $\\int \\sin^3 x\\cos x\\,dx$.", ["$\\frac{\\sin^4 x}{4} + C$", "$\\frac{\\cos^4 x}{4} + C$", "$-\\frac{\\sin^4 x}{4} + C$", "$3\\sin^2 x\\cos x + C$"], 0, 30],
  ["Find $\\int x e^{x}\\,dx$.", ["$xe^{x} - e^{x} + C$", "$xe^{x} + e^{x} + C$", "$\\frac{x^2}{2}e^{x} + C$", "$e^{x} - xe^{x} + C$"], 0, 30],
  ["To find $\\int x\\ln x\\,dx$ by parts, the best choice of $u$ is", ["$u = \\ln x$", "$u = x$", "$u = x\\ln x$", "$u = 1$"], 0, 20],
  ["Find $\\int x\\cos x\\,dx$.", ["$x\\sin x + \\cos x + C$", "$x\\sin x - \\cos x + C$", "$-x\\sin x + \\cos x + C$", "$\\frac{x^2}{2}\\sin x + C$"], 0, 45],
  ["Find $\\int \\ln x\\,dx$.", ["$x\\ln x - x + C$", "$\\frac{1}{x} + C$", "$x\\ln x + C$", "$\\frac{(\\ln x)^2}{2} + C$"], 0, 30],
  ["Express $\\frac{1}{x(x+1)}$ in partial fractions.", ["$\\frac{1}{x} - \\frac{1}{x+1}$", "$\\frac{1}{x} + \\frac{1}{x+1}$", "$\\frac{1}{x+1} - \\frac{1}{x}$", "$\\frac{2}{x} - \\frac{1}{x+1}$"], 0, 30],
  ["Find $\\int \\frac{1}{x(x+1)}\\,dx$.", ["$\\ln\\left|\\frac{x}{x+1}\\right| + C$", "$\\ln|x(x+1)| + C$", "$\\ln\\left|\\frac{x+1}{x}\\right| + C$", "$\\frac{1}{x^2+x} + C$"], 0, 30],
  ["Given $\\frac{5x+1}{(x-1)(x+2)} = \\frac{A}{x-1} + \\frac{B}{x+2}$, find $A$ and $B$.", ["$A = 2,\\ B = 3$", "$A = 3,\\ B = 2$", "$A = 2,\\ B = -3$", "$A = -2,\\ B = 3$"], 0, 45],
  ["Evaluate $\\int_0^2 (2x+1)\\,dx$.", ["$6$", "$5$", "$4$", "$8$"], 0, 30],
  ["Evaluate $\\int_1^e \\frac{1}{x}\\,dx$.", ["$1$", "$e$", "$0$", "$e - 1$"], 0, 20],
  ["Evaluate $\\int_0^{\\pi/2} \\sin x\\,dx$.", ["$1$", "$0$", "$-1$", "$\\frac{\\pi}{2}$"], 0, 20],
  ["If $\\int_1^3 f(x)\\,dx = 5$, find $\\int_3^1 2f(x)\\,dx$.", ["$-10$", "$10$", "$-5$", "$\\frac{5}{2}$"], 0, 30],
  ["Find the area bounded by $y = x^2$, the $x$-axis, $x = 0$ and $x = 3$.", ["$9$ unit²", "$27$ unit²", "$3$ unit²", "$6$ unit²"], 0, 30],
  ["Find the area of the region enclosed by $y = x$ and $y = x^2$.", ["$\\frac{1}{6}$ unit²", "$\\frac{1}{3}$ unit²", "$\\frac{1}{2}$ unit²", "$\\frac{5}{6}$ unit²"], 0, 45],
  ["The region under $y = \\sqrt{x}$ from $x = 0$ to $x = 4$ is rotated $360^\\circ$ about the $x$-axis. Find the volume.", ["$8\\pi$ unit³", "$16\\pi$ unit³", "$4\\pi$ unit³", "$\\frac{16}{3}\\pi$ unit³"], 0, 45],
  ["Using $u = 2x - 1$, $\\int_1^2 (2x-1)^3\\,dx$ becomes", ["$\\frac{1}{2}\\int_1^3 u^3\\,du$", "$\\int_1^2 u^3\\,du$", "$\\frac{1}{2}\\int_1^2 u^3\\,du$", "$2\\int_1^3 u^3\\,du$"], 0, 45],
];

type Puzzle = [problem: string, steps: string[], wrongs: string[]];
/**
 * Bridge Builder: steps in the correct order, plus wrong steps (common mistakes).
 * 13–14 cards each, so a team of about 6 gets at least 2 cards per player.
 * No two right steps may be swappable: the order must be the only sensible one.
 */
export const SEED_PUZZLES: Puzzle[] = [
  ["Find $\\int x(x^2+3)^4\\,dx$.",
    ["Let $u = x^2 + 3$", "Then $\\frac{du}{dx} = 2x$", "So $x\\,dx = \\frac{1}{2}\\,du$", "$\\int x(x^2+3)^4\\,dx = \\int u^4\\cdot\\frac{1}{2}\\,du$", "$= \\frac{1}{2}\\int u^4\\,du$", "$= \\frac{1}{2}\\cdot\\frac{u^5}{5} + C$", "$= \\frac{(x^2+3)^5}{10} + C$"],
    ["Let $u = (x^2+3)^4$", "Then $\\frac{du}{dx} = x$", "So $x\\,dx = 2\\,du$", "$\\int x(x^2+3)^4\\,dx = \\int u^4\\,du$", "$= \\frac{1}{2}\\cdot\\frac{u^3}{3} + C$", "$= \\frac{(x^2+3)^5}{5} + C$", "$= \\frac{x^2(x^2+3)^5}{10} + C$"]],
  ["Find $\\int \\sin^4 x\\cos x\\,dx$.",
    ["Let $u = \\sin x$", "Then $\\frac{du}{dx} = \\cos x$", "So $du = \\cos x\\,dx$", "$\\int \\sin^4 x\\cos x\\,dx = \\int u^4\\,du$", "$= \\frac{u^5}{5} + C$", "$= \\frac{\\sin^5 x}{5} + C$"],
    ["Let $u = \\sin^4 x$", "Then $\\frac{du}{dx} = -\\cos x$", "So $du = \\sin x\\,dx$", "$\\int \\sin^4 x\\cos x\\,dx = \\int u^4\\cos x\\,du$", "$= 4u^3 + C$", "$= \\frac{\\cos^5 x}{5} + C$", "$= -\\frac{\\sin^5 x}{5} + C$"]],
  ["Find $\\int \\frac{e^x}{e^x + 1}\\,dx$.",
    ["Let $u = e^x + 1$", "Then $\\frac{du}{dx} = e^x$", "So $du = e^x\\,dx$", "$\\int \\frac{e^x}{e^x+1}\\,dx = \\int \\frac{1}{u}\\,du$", "$= \\ln|u| + C$", "$= \\ln(e^x + 1) + C$"],
    ["Then $\\frac{du}{dx} = e^x + 1$", "So $du = \\frac{dx}{e^x}$", "$\\int \\frac{e^x}{e^x+1}\\,dx = \\int u\\,du$", "$= \\frac{u^2}{2} + C$", "$= -\\frac{1}{u^2} + C$", "$= \\ln(e^x) + C$", "$= \\frac{1}{e^x + 1} + C$"]],
  ["Find $\\int x e^{2x}\\,dx$.",
    ["Use integration by parts: $\\int u\\frac{dv}{dx}\\,dx = uv - \\int v\\frac{du}{dx}\\,dx$", "Let $u = x$ and $\\frac{dv}{dx} = e^{2x}$", "Then $\\frac{du}{dx} = 1$ and $v = \\frac{1}{2}e^{2x}$", "$\\int xe^{2x}\\,dx = \\frac{x}{2}e^{2x} - \\int \\frac{1}{2}e^{2x}\\,dx$", "$= \\frac{x}{2}e^{2x} - \\frac{1}{2}\\cdot\\frac{1}{2}e^{2x} + C$", "$= \\frac{x}{2}e^{2x} - \\frac{1}{4}e^{2x} + C$"],
    ["Use integration by parts: $\\int u\\frac{dv}{dx}\\,dx = uv + \\int v\\frac{du}{dx}\\,dx$", "Then $\\frac{du}{dx} = 0$ and $v = \\frac{1}{2}e^{2x}$", "Then $\\frac{du}{dx} = 1$ and $v = 2e^{2x}$", "$\\int xe^{2x}\\,dx = \\frac{x}{2}e^{2x} + \\int \\frac{1}{2}e^{2x}\\,dx$", "$\\int xe^{2x}\\,dx = 2xe^{2x} - \\int 2e^{2x}\\,dx$", "$= \\frac{x}{2}e^{2x} - \\frac{1}{2}e^{2x} + C$", "$= \\frac{x}{2}e^{2x} + \\frac{1}{4}e^{2x} + C$"]],
  ["Find $\\int x\\ln x\\,dx$.",
    ["Use integration by parts with $u = \\ln x$ and $\\frac{dv}{dx} = x$", "Then $\\frac{du}{dx} = \\frac{1}{x}$ and $v = \\frac{x^2}{2}$", "$\\int x\\ln x\\,dx = \\frac{x^2}{2}\\ln x - \\int \\frac{x^2}{2}\\cdot\\frac{1}{x}\\,dx$", "$= \\frac{x^2}{2}\\ln x - \\int \\frac{x}{2}\\,dx$", "$= \\frac{x^2}{2}\\ln x - \\frac{1}{2}\\cdot\\frac{x^2}{2} + C$", "$= \\frac{x^2}{2}\\ln x - \\frac{x^2}{4} + C$"],
    ["Then $\\frac{du}{dx} = \\ln x$ and $v = \\frac{x^2}{2}$", "Then $\\frac{du}{dx} = \\frac{1}{x}$ and $v = x^2$", "Then $\\frac{du}{dx} = \\frac{1}{x}$ and $v = 1$", "$\\int x\\ln x\\,dx = \\frac{x^2}{2}\\ln x + \\int \\frac{x^2}{2}\\cdot\\frac{1}{x}\\,dx$", "$= \\frac{x^2}{2}\\ln x - \\int \\frac{x^3}{2}\\,dx$", "$= \\frac{x^2}{2}\\ln x - \\frac{x^2}{2} + C$", "$= \\frac{x^2}{2}\\ln x + \\frac{x^2}{4} + C$"]],
  ["Find $\\int x\\sin x\\,dx$.",
    ["Use integration by parts with $u = x$ and $\\frac{dv}{dx} = \\sin x$", "Then $\\frac{du}{dx} = 1$ and $v = -\\cos x$", "$\\int x\\sin x\\,dx = x(-\\cos x) - \\int (-\\cos x)(1)\\,dx$", "$= -x\\cos x + \\int \\cos x\\,dx$", "$= -x\\cos x + \\sin x + C$", "Check: $\\frac{d}{dx}(-x\\cos x + \\sin x) = x\\sin x$ ✓"],
    ["Then $\\frac{du}{dx} = 1$ and $v = \\cos x$", "Then $\\frac{du}{dx} = 0$ and $v = -\\cos x$", "$\\int x\\sin x\\,dx = x(-\\cos x) + \\int (-\\cos x)(1)\\,dx$", "$= -x\\cos x - \\int \\cos x\\,dx$", "$= -x\\cos x - \\sin x + C$", "$= x\\cos x + \\sin x + C$", "Check: $\\frac{d}{dx}(-x\\cos x + \\sin x) = -x\\sin x$"]],
  ["Find $\\int \\ln x\\,dx$.",
    ["Write $\\int \\ln x\\,dx = \\int 1\\cdot\\ln x\\,dx$", "Use integration by parts with $u = \\ln x$ and $\\frac{dv}{dx} = 1$", "Then $\\frac{du}{dx} = \\frac{1}{x}$ and $v = x$", "$\\int \\ln x\\,dx = x\\ln x - \\int x\\cdot\\frac{1}{x}\\,dx$", "$= x\\ln x - \\int 1\\,dx$", "$= x\\ln x - x + C$"],
    ["Use integration by parts with $u = 1$ and $\\frac{dv}{dx} = \\ln x$", "Then $\\frac{du}{dx} = \\frac{1}{x}$ and $v = \\frac{x^2}{2}$", "Then $\\frac{du}{dx} = \\frac{1}{x}$ and $v = 1$", "$\\int \\ln x\\,dx = x\\ln x + \\int x\\cdot\\frac{1}{x}\\,dx$", "$= x\\ln x - \\int x\\,dx$", "$= x\\ln x + x + C$", "$= \\frac{(\\ln x)^2}{2} + C$"]],
  ["Find $\\int \\frac{3x+5}{(x+1)(x+3)}\\,dx$.",
    ["Write $\\frac{3x+5}{(x+1)(x+3)} = \\frac{A}{x+1} + \\frac{B}{x+3}$", "Then $3x + 5 = A(x+3) + B(x+1)$", "Put $x = -1$ and $x = -3$: $A = 1$, $B = 2$", "$\\int \\frac{3x+5}{(x+1)(x+3)}\\,dx = \\int \\left(\\frac{1}{x+1} + \\frac{2}{x+3}\\right)dx$", "$= \\int \\frac{1}{x+1}\\,dx + 2\\int \\frac{1}{x+3}\\,dx$", "$= \\ln|x+1| + 2\\ln|x+3| + C$", "$= \\ln\\left|(x+1)(x+3)^2\\right| + C$"],
    ["Write $\\frac{3x+5}{(x+1)(x+3)} = \\frac{A}{x+1}\\cdot\\frac{B}{x+3}$", "Then $3x + 5 = A(x+1) + B(x+3)$", "Put $x = -1$ and $x = -3$: $A = 2$, $B = 1$", "$\\int \\frac{3x+5}{(x+1)(x+3)}\\,dx = \\int \\left(\\frac{2}{x+1} + \\frac{1}{x+3}\\right)dx$", "$= -\\frac{1}{(x+1)^2} - \\frac{2}{(x+3)^2} + C$", "$= \\ln|x+1| + \\ln|x+3| + C$", "$= \\ln\\left|(x+1)^2(x+3)^2\\right| + C$"]],
  ["Evaluate $\\int_0^1 2x(x^2+1)^3\\,dx$.",
    ["Let $u = x^2 + 1$", "Then $du = 2x\\,dx$", "Limits: when $x = 0$, $u = 1$; when $x = 1$, $u = 2$", "$\\int_0^1 2x(x^2+1)^3\\,dx = \\int_1^2 u^3\\,du$", "$= \\left[\\frac{u^4}{4}\\right]_1^2$", "$= \\frac{2^4}{4} - \\frac{1^4}{4}$", "$= \\frac{15}{4}$"],
    ["Then $du = x\\,dx$", "Limits: when $x = 0$, $u = 0$; when $x = 1$, $u = 1$", "$\\int_0^1 2x(x^2+1)^3\\,dx = \\int_0^1 u^3\\,du$", "$= \\left[3u^2\\right]_1^2$", "$= \\left[\\frac{u^4}{4}\\right]_0^1$", "$= \\frac{2^4}{4} + \\frac{1^4}{4}$", "$= 4$"]],
  ["Find the area bounded by the curve $y = 4x - x^2$ and the $x$-axis.",
    ["The curve meets the $x$-axis when $4x - x^2 = 0$", "$x(4 - x) = 0$, so $x = 0$ or $x = 4$", "Area $= \\int_0^4 (4x - x^2)\\,dx$", "$= \\left[2x^2 - \\frac{x^3}{3}\\right]_0^4$", "$= \\left(2(4)^2 - \\frac{4^3}{3}\\right) - 0$", "$= 32 - \\frac{64}{3}$", "$= \\frac{32}{3}$ unit²"],
    ["$x(4 - x) = 0$, so $x = 0$ or $x = -4$", "Area $= \\int_0^4 (x^2 - 4x)\\,dx$", "Area $= \\int_0^2 (4x - x^2)\\,dx$", "$= \\left[4x^2 - \\frac{x^3}{3}\\right]_0^4$", "$= \\left[2x^2 - \\frac{x^3}{2}\\right]_0^4$", "$= 32 + \\frac{64}{3}$", "$= \\frac{64}{3}$ unit²"]],
  ["Find the area of the region enclosed by $y = x^2$ and $y = 2x$.",
    ["Where they meet, $x^2 = 2x$", "$x(x - 2) = 0$, so $x = 0$ or $x = 2$", "For $0 \\le x \\le 2$, the line $y = 2x$ is above $y = x^2$", "Area $= \\int_0^2 (2x - x^2)\\,dx$", "$= \\left[x^2 - \\frac{x^3}{3}\\right]_0^2$", "$= 4 - \\frac{8}{3}$", "$= \\frac{4}{3}$ unit²"],
    ["$x(x - 2) = 0$, so $x = 0$ or $x = -2$", "For $0 \\le x \\le 2$, the curve $y = x^2$ is above $y = 2x$", "Area $= \\int_0^2 (x^2 - 2x)\\,dx$", "$= \\left[2x^2 - \\frac{x^3}{3}\\right]_0^2$", "$= \\left[x^2 - 2x\\right]_0^2$", "$= 4 + \\frac{8}{3}$", "$= \\frac{20}{3}$ unit²"]],
  ["The region bounded by $y = x^2$, the $x$-axis and $x = 2$ is rotated $360^\\circ$ about the $x$-axis. Find the volume.",
    ["Volume $= \\pi\\int_0^2 y^2\\,dx$", "$= \\pi\\int_0^2 (x^2)^2\\,dx$", "$= \\pi\\int_0^2 x^4\\,dx$", "$= \\pi\\left[\\frac{x^5}{5}\\right]_0^2$", "$= \\pi\\left(\\frac{32}{5} - 0\\right)$", "$= \\frac{32\\pi}{5}$ unit³"],
    ["Volume $= \\pi\\int_0^2 y\\,dx$", "Volume $= 2\\pi\\int_0^2 y^2\\,dx$", "$= \\pi\\int_0^2 x^3\\,dx$", "$= \\pi\\left[\\frac{x^4}{4}\\right]_0^2$", "$= \\pi\\left[5x^4\\right]_0^2$", "$= \\pi\\left(\\frac{32}{5} - \\frac{1}{5}\\right)$", "$= \\frac{32\\pi}{3}$ unit³"]],
];
