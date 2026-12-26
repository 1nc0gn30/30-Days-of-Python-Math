# 30 Days of Python Math

Interactive 30-day web curriculum teaching mathematics through Python code, `<canvas>` visuals, and deterministic in-browser checks.

## What It Does

- **30 Structured Lessons across 4 Phases**: Covers Days 1–7 (Foundations: arithmetic, exponents, `int`/`float`/`complex`, `fractions.Fraction`, linear equations, functions), Days 8–16 (Geometry & Trig: sequences, coordinate graphing, Pythagorean theorem, trig, logarithms), Days 17–25 (Stats & Linear Algebra: mean/median/mode, variance, Monte Carlo probability, combinatorics, vectors, 2D matrices), and Days 26–30 (Calculus & Capstone: limits, derivatives, Riemann sums, multi-function solver).
- **Zero-Backend Python Math Sandbox**: Executes Python math code in the browser (`src/lib/pythonMathEngine.ts`) with support for `math`, `fractions.Fraction`, `statistics`, seeded `random`, complex numbers, `def`, loops, list comprehensions, f-strings, and deterministic challenge grading.
- **4-Mode `<canvas>` Math Visualizer**: Renders a Function & Calculus plotter (`f(x)`, tangent line `f'(x)`, Riemann rectangles), 2D Vector & 2×2 Matrix transformation grid, Geometry & Unit Circle explorer, and Probability & Statistics Monte Carlo histogram.
- **60 Concept Check Quiz Questions**: Pairs lessons with interactive concept checks (`src/components/QuizPanel.tsx`).

## Tech Stack & Structure

- **Framework**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4
- **Editor & Visuals**: `prismjs`, `react-simple-code-editor`, Motion 12, Lucide React, HTML5 `<canvas>`
- **Testing & Hosting**: `tsx` test runner, Netlify SPA config (`netlify.toml`, `public/_redirects`)

| Path | Purpose |
| --- | --- |
| `src/data/curriculum.ts`, `src/data/fallbackLessons.ts` | 30-day curriculum definitions and fallback lesson data |
| `src/lib/pythonMathEngine.ts` | In-browser Python math evaluator and challenge grader |
| `src/components/CodeEditor.tsx` | Prism-highlighted Python editor |
| `src/components/MathVisualizer.tsx` | 4-mode interactive `<canvas>` visualizer |
| `src/components/QuizPanel.tsx` | 60-question concept check interface |
| `tests/curriculum-and-engine.test.ts` | Curriculum integrity and math engine tests |

## Quickstart

```bash
git clone https://github.com/1nc0gn30/30-Days-of-Python-Math.git
cd 30-Days-of-Python-Math
npm install

# Start Vite dev server on port 3000
npm run dev

# Run TypeScript check and curriculum/engine tests
npm run lint
npm test

# Build and preview production bundle
npm run build
npm run preview
```

---

Engineered by Neal Frazier Tech ([@1nc0gn30](https://github.com/1nc0gn30)) • [NullAI Platform](https://nullai.tech)

---

**Ecosystem:** [nullai.tech](https://nullai.tech) · [zoth.tech](https://zoth.tech) · [1nc0gn30.si](https://1nc0gn30.si) · [nealfrazier.tech](https://www.nealfrazier.tech)
