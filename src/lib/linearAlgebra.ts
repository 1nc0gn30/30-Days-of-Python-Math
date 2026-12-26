import { evaluateMathExpression } from './pythonMathEngine';

export interface Matrix2x2 {
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface ComplexNumber {
  re: number;
  im: number;
}

export interface MatrixAnalysis {
  det: number;
  trace: number;
  discriminant: number;
  invertible: boolean;
  rank: 0 | 1 | 2;
  orientation: 'preserved' | 'flipped' | 'collapsed';
  eigenType: 'real-distinct' | 'real-repeated' | 'complex';
  eigenvalues: [ComplexNumber, ComplexNumber];
  eigenDisplay: string;
  realEigenvectors: [number, number][];
  characteristicPoly: string;
}

export interface MatrixPreset {
  id: string;
  label: string;
  description: string;
  matrix: Matrix2x2;
}

export interface FunctionPreset {
  id: string;
  label: string;
  expression: string;
  defaultX0: number;
  defaultA: number;
  defaultB: number;
  note: string;
}

export const FUNCTION_PRESETS: FunctionPreset[] = [
  {
    id: 'sin',
    label: 'sin(x)',
    expression: 'sin(x)',
    defaultX0: 0.8,
    defaultA: 0,
    defaultB: 3.14,
    note: 'Periodic wave · ∫[0,π] sin(x) dx = 2.000',
  },
  {
    id: 'parabola',
    label: 'x^2 - 2',
    expression: 'x^2 - 2',
    defaultX0: 1.4,
    defaultA: -1.5,
    defaultB: 2.0,
    note: 'Quadratic roots at ±√2 ≈ ±1.414',
  },
  {
    id: 'gaussian',
    label: 'exp(-x^2)',
    expression: 'exp(-x^2)',
    defaultX0: 0.7,
    defaultA: -2.0,
    defaultB: 2.0,
    note: 'Gaussian bell · ∫[-∞,∞] = √π ≈ 1.772',
  },
  {
    id: 'modulated',
    label: 'cos(2*x)*x',
    expression: 'cos(2*x)*x',
    defaultX0: 1.0,
    defaultA: -1.5,
    defaultB: 2.5,
    note: 'Oscillating linear envelope · odd symmetry',
  },
  {
    id: 'cubic',
    label: '0.25*x^3 - x',
    expression: '0.25*x^3 - x',
    defaultX0: 1.2,
    defaultA: -2.0,
    defaultB: 2.5,
    note: 'Local extrema at x = ±2/√3 ≈ ±1.155',
  },
  {
    id: 'lorentzian',
    label: '3/(1 + x^2)',
    expression: '3/(1 + x^2)',
    defaultX0: 1.0,
    defaultA: -2.0,
    defaultB: 2.0,
    note: 'Cauchy / Lorentzian peak · smooth everywhere',
  },
];

export const MATRIX_PRESETS: MatrixPreset[] = [
  {
    id: 'shear',
    label: 'Horizontal Shear',
    description: 'Slants ĵ right while keeping area = 1 (repeated λ = 1)',
    matrix: { a: 1, b: 1, c: 0, d: 1 },
  },
  {
    id: 'rotate90',
    label: '90° Rotation',
    description: 'Pure counterclockwise rotation (complex eigenvalues ±i)',
    matrix: { a: 0, b: -1, c: 1, d: 0 },
  },
  {
    id: 'stretch-flip',
    label: 'Stretch & Reflection',
    description: 'Scales x by 2 and reflects y (negative determinant = -2)',
    matrix: { a: 2, b: 0, c: 0, d: -1 },
  },
  {
    id: 'singular',
    label: 'Singular Collapse',
    description: 'Projects 2D space onto a 1D line (det = 0, non-invertible)',
    matrix: { a: 1.2, b: 1.2, c: 0.8, d: 0.8 },
  },
  {
    id: 'squeeze',
    label: 'Hyperbolic Squeeze',
    description: 'Preserves area (det = 1) with distinct real λ = 2, 0.5',
    matrix: { a: 2, b: 0, c: 0, d: 0.5 },
  },
  {
    id: 'spiral',
    label: 'Scale + Rotate',
    description: 'Rotates 45° and scales by √2 (complex λ = 1 ± i)',
    matrix: { a: 1, b: -1, c: 1, d: 1 },
  },
];

function cleanZero(n: number): number {
  return Math.abs(n) < 1e-9 ? 0 : n;
}

function fmt2(n: number): string {
  const c = cleanZero(n);
  return Number.isInteger(c) ? String(c) : c.toFixed(2);
}

function computeUnitEigenvector(m: Matrix2x2, lambda: number): [number, number] | null {
  // Solve (A - λI)v = 0
  const r1x = m.a - lambda;
  const r1y = m.b;
  const r2x = m.c;
  const r2y = m.d - lambda;

  let vx = 0;
  let vy = 0;
  if (Math.hypot(r1x, r1y) >= Math.hypot(r2x, r2y) && Math.hypot(r1x, r1y) > 1e-7) {
    vx = -r1y;
    vy = r1x;
  } else if (Math.hypot(r2x, r2y) > 1e-7) {
    vx = -r2y;
    vy = r2x;
  } else {
    return null;
  }

  const len = Math.hypot(vx, vy);
  if (len < 1e-9) return null;
  return [vx / len, vy / len];
}

export function analyzeMatrix2x2(m: Matrix2x2): MatrixAnalysis {
  const det = cleanZero(m.a * m.d - m.b * m.c);
  const trace = cleanZero(m.a + m.d);
  const discriminant = cleanZero(trace * trace - 4 * det);
  const invertible = Math.abs(det) > 1e-6;

  let rank: 0 | 1 | 2;
  if (invertible) {
    rank = 2;
  } else if (Math.hypot(m.a, m.b, m.c, m.d) > 1e-6) {
    rank = 1;
  } else {
    rank = 0;
  }

  const orientation: MatrixAnalysis['orientation'] = !invertible
    ? 'collapsed'
    : det > 0
    ? 'preserved'
    : 'flipped';

  let eigenType: MatrixAnalysis['eigenType'];
  let eigenvalues: [ComplexNumber, ComplexNumber];
  let eigenDisplay: string;
  const realEigenvectors: [number, number][] = [];

  if (discriminant > 1e-7) {
    eigenType = 'real-distinct';
    const root = Math.sqrt(discriminant);
    const l1 = cleanZero((trace + root) / 2);
    const l2 = cleanZero((trace - root) / 2);
    eigenvalues = [
      { re: l1, im: 0 },
      { re: l2, im: 0 },
    ];
    eigenDisplay = `λ₁ = ${fmt2(l1)}, λ₂ = ${fmt2(l2)} (Real)`;
    const v1 = computeUnitEigenvector(m, l1);
    const v2 = computeUnitEigenvector(m, l2);
    if (v1) realEigenvectors.push(v1);
    if (v2) realEigenvectors.push(v2);
  } else if (Math.abs(discriminant) <= 1e-7) {
    eigenType = 'real-repeated';
    const l = cleanZero(trace / 2);
    eigenvalues = [
      { re: l, im: 0 },
      { re: l, im: 0 },
    ];
    eigenDisplay = `λ₁ = λ₂ = ${fmt2(l)} (Repeated Real)`;
    const v = computeUnitEigenvector(m, l);
    if (v) realEigenvectors.push(v);
  } else {
    eigenType = 'complex';
    const re = cleanZero(trace / 2);
    const im = cleanZero(Math.sqrt(-discriminant) / 2);
    eigenvalues = [
      { re, im },
      { re, im: -im },
    ];
    eigenDisplay =
      re === 0
        ? `λ = ±${fmt2(im)}i (Pure Imaginary)`
        : `λ = ${fmt2(re)} ± ${fmt2(im)}i (Complex)`;
  }

  const trSign = trace >= 0 ? `− ${fmt2(trace)}` : `+ ${fmt2(Math.abs(trace))}`;
  const detSign = det >= 0 ? `+ ${fmt2(det)}` : `− ${fmt2(Math.abs(det))}`;
  const characteristicPoly = `λ² ${trSign}λ ${detSign} = 0`;

  return {
    det,
    trace,
    discriminant,
    invertible,
    rank,
    orientation,
    eigenType,
    eigenvalues,
    eigenDisplay,
    realEigenvectors,
    characteristicPoly,
  };
}

export function interpolateMatrix(m: Matrix2x2, t: number): Matrix2x2 {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    a: cleanZero(1 + (m.a - 1) * clamped),
    b: cleanZero(m.b * clamped),
    c: cleanZero(m.c * clamped),
    d: cleanZero(1 + (m.d - 1) * clamped),
  };
}

/**
 * Composite Simpson's rule numerical integration over [a, b] using safe evaluator.
 */
export function simpsonIntegral(expr: string, a: number, b: number, steps = 200): number {
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) < 1e-9) return 0;
  const n = steps % 2 === 0 ? steps : steps + 1;
  const h = (b - a) / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const x = a + i * h;
    const y = evaluateMathExpression(expr, x);
    if (!Number.isFinite(y)) return NaN;
    const coeff = i === 0 || i === n ? 1 : i % 2 === 0 ? 2 : 4;
    sum += coeff * y;
  }
  return (h / 3) * sum;
}
