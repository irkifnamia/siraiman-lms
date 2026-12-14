/** Steps of the first (7–8 card) Chapter 2 bridges, used only to find and upgrade them if still unedited. */
export const SEED_PUZZLES_V1_STEPS: Record<string, string[]> = {
  "Find $\\int x(x^2+3)^4\\,dx$.": [
    "Let $u = x^2 + 3$",
    "Then $\\frac{du}{dx} = 2x$, so $x\\,dx = \\frac{1}{2}\\,du$",
    "$\\int x(x^2+3)^4\\,dx = \\frac{1}{2}\\int u^4\\,du$",
    "$= \\frac{u^5}{10} + C$",
    "$= \\frac{(x^2+3)^5}{10} + C$"
  ],
  "Find $\\int \\sin^4 x\\cos x\\,dx$.": [
    "Let $u = \\sin x$",
    "Then $du = \\cos x\\,dx$",
    "$\\int \\sin^4 x\\cos x\\,dx = \\int u^4\\,du$",
    "$= \\frac{u^5}{5} + C$",
    "$= \\frac{\\sin^5 x}{5} + C$"
  ],
  "Find $\\int \\frac{e^x}{e^x + 1}\\,dx$.": [
    "Let $u = e^x + 1$",
    "Then $du = e^x\\,dx$",
    "$\\int \\frac{e^x}{e^x+1}\\,dx = \\int \\frac{1}{u}\\,du$",
    "$= \\ln|u| + C$",
    "$= \\ln(e^x + 1) + C$"
  ],
  "Find $\\int x e^{2x}\\,dx$.": [
    "Let $u = x$ and $\\frac{dv}{dx} = e^{2x}$",
    "Then $\\frac{du}{dx} = 1$ and $v = \\frac{1}{2}e^{2x}$",
    "$\\int xe^{2x}\\,dx = \\frac{x}{2}e^{2x} - \\int \\frac{1}{2}e^{2x}\\,dx$",
    "$= \\frac{x}{2}e^{2x} - \\frac{1}{4}e^{2x} + C$"
  ],
  "Find $\\int x\\ln x\\,dx$.": [
    "Let $u = \\ln x$ and $\\frac{dv}{dx} = x$",
    "Then $\\frac{du}{dx} = \\frac{1}{x}$ and $v = \\frac{x^2}{2}$",
    "$\\int x\\ln x\\,dx = \\frac{x^2}{2}\\ln x - \\int \\frac{x^2}{2}\\cdot\\frac{1}{x}\\,dx$",
    "$= \\frac{x^2}{2}\\ln x - \\int \\frac{x}{2}\\,dx$",
    "$= \\frac{x^2}{2}\\ln x - \\frac{x^2}{4} + C$"
  ],
  "Find $\\int x\\sin x\\,dx$.": [
    "Let $u = x$ and $\\frac{dv}{dx} = \\sin x$",
    "Then $\\frac{du}{dx} = 1$ and $v = -\\cos x$",
    "$\\int x\\sin x\\,dx = -x\\cos x + \\int \\cos x\\,dx$",
    "$= -x\\cos x + \\sin x + C$"
  ],
  "Find $\\int \\ln x\\,dx$.": [
    "Let $u = \\ln x$ and $\\frac{dv}{dx} = 1$",
    "Then $\\frac{du}{dx} = \\frac{1}{x}$ and $v = x$",
    "$\\int \\ln x\\,dx = x\\ln x - \\int x\\cdot\\frac{1}{x}\\,dx$",
    "$= x\\ln x - \\int 1\\,dx$",
    "$= x\\ln x - x + C$"
  ],
  "Find $\\int \\frac{3x+5}{(x+1)(x+3)}\\,dx$.": [
    "Write $\\frac{3x+5}{(x+1)(x+3)} = \\frac{A}{x+1} + \\frac{B}{x+3}$",
    "Then $3x + 5 = A(x+3) + B(x+1)$",
    "Put $x = -1$: $A = 1$; put $x = -3$: $B = 2$",
    "$\\int \\frac{3x+5}{(x+1)(x+3)}\\,dx = \\int \\left(\\frac{1}{x+1} + \\frac{2}{x+3}\\right)dx$",
    "$= \\ln|x+1| + 2\\ln|x+3| + C$"
  ],
  "Evaluate $\\int_0^1 2x(x^2+1)^3\\,dx$.": [
    "Let $u = x^2 + 1$, so $du = 2x\\,dx$",
    "When $x = 0$, $u = 1$; when $x = 1$, $u = 2$",
    "$\\int_0^1 2x(x^2+1)^3\\,dx = \\int_1^2 u^3\\,du$",
    "$= \\left[\\frac{u^4}{4}\\right]_1^2$",
    "$= \\frac{16}{4} - \\frac{1}{4} = \\frac{15}{4}$"
  ],
  "Find the area bounded by the curve $y = 4x - x^2$ and the $x$-axis.": [
    "The curve meets the $x$-axis when $4x - x^2 = 0$, so $x = 0$ or $x = 4$",
    "Area $= \\int_0^4 (4x - x^2)\\,dx$",
    "$= \\left[2x^2 - \\frac{x^3}{3}\\right]_0^4$",
    "$= 32 - \\frac{64}{3}$",
    "$= \\frac{32}{3}$ unit²"
  ],
  "Find the area of the region enclosed by $y = x^2$ and $y = 2x$.": [
    "Where they meet, $x^2 = 2x$, so $x = 0$ or $x = 2$",
    "For $0 \\le x \\le 2$, the line $y = 2x$ is above $y = x^2$",
    "Area $= \\int_0^2 (2x - x^2)\\,dx$",
    "$= \\left[x^2 - \\frac{x^3}{3}\\right]_0^2$",
    "$= 4 - \\frac{8}{3} = \\frac{4}{3}$ unit²"
  ],
  "The region bounded by $y = x^2$, the $x$-axis and $x = 2$ is rotated $360^\\circ$ about the $x$-axis. Find the volume.": [
    "Volume $= \\pi\\int_0^2 y^2\\,dx$",
    "$= \\pi\\int_0^2 x^4\\,dx$",
    "$= \\pi\\left[\\frac{x^5}{5}\\right]_0^2$",
    "$= \\frac{32\\pi}{5}$ unit³"
  ]
};
