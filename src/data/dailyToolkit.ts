export interface MathDrillCard {
  id: string;
  category: string;
  prompt: string;
  formula?: string;
  answer: string;
  snippet?: string;
  gotcha: string;
  choices: string[];
  correctIndex: number;
}

export interface MathCheatSheetItem {
  id: string;
  category: string;
  title: string;
  formula: string;
  pythonCode: string;
  description: string;
  tags: string[];
}

export interface Sm2CardState {
  box: number;
  reps: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: number;
  lapses: number;
}

export interface MathDrillState {
  cards: Record<string, Sm2CardState>;
  totalReviewed: number;
  totalCorrect: number;
  drillXp: number;
  sessionStreak: number;
  bestSessionStreak: number;
}

export const MATH_DRILL_STORAGE_KEY = 'pythonMathCommuteDrill_v1';

export const DEFAULT_MATH_DRILL_STATE: MathDrillState = {
  cards: {},
  totalReviewed: 0,
  totalCorrect: 0,
  drillXp: 0,
  sessionStreak: 0,
  bestSessionStreak: 0,
};

export function loadMathDrillState(): MathDrillState {
  if (typeof window === 'undefined') return DEFAULT_MATH_DRILL_STATE;
  try {
    const raw = localStorage.getItem(MATH_DRILL_STORAGE_KEY);
    if (!raw) return DEFAULT_MATH_DRILL_STATE;
    const parsed = JSON.parse(raw) as Partial<MathDrillState>;
    return {
      cards: parsed.cards && typeof parsed.cards === 'object' ? parsed.cards : {},
      totalReviewed: Number(parsed.totalReviewed) || 0,
      totalCorrect: Number(parsed.totalCorrect) || 0,
      drillXp: Number(parsed.drillXp) || 0,
      sessionStreak: Number(parsed.sessionStreak) || 0,
      bestSessionStreak: Number(parsed.bestSessionStreak) || 0,
    };
  } catch {
    return DEFAULT_MATH_DRILL_STATE;
  }
}

export function saveMathDrillState(state: MathDrillState): void {
  try {
    localStorage.setItem(MATH_DRILL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export type ReviewRating = 'again' | 'good' | 'easy';

export function applyMathSm2Review(
  prev: MathDrillState,
  cardId: string,
  rating: ReviewRating,
  now = Date.now()
): { next: MathDrillState; xpDelta: number } {
  const existing: Sm2CardState = prev.cards[cardId] ?? {
    box: 1,
    reps: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewAt: 0,
    lapses: 0,
  };

  const dayMs = 86_400_000;
  let nextCard: Sm2CardState;
  let xpDelta = 0;
  let isCorrect = false;

  if (rating === 'again') {
    xpDelta = 5;
    nextCard = {
      box: 1,
      reps: 0,
      intervalDays: 0,
      easeFactor: Math.max(1.3, Number((existing.easeFactor - 0.2).toFixed(2))),
      nextReviewAt: now + 60_000,
      lapses: existing.lapses + 1,
    };
  } else if (rating === 'good') {
    isCorrect = true;
    xpDelta = 15;
    const reps = existing.reps + 1;
    const intervalDays =
      reps === 1 ? 1 : reps === 2 ? 3 : Math.max(4, Math.round(existing.intervalDays * existing.easeFactor));
    nextCard = {
      box: Math.min(5, existing.box + 1),
      reps,
      intervalDays,
      easeFactor: existing.easeFactor,
      nextReviewAt: now + intervalDays * dayMs,
      lapses: existing.lapses,
    };
  } else {
    isCorrect = true;
    xpDelta = 25;
    const reps = existing.reps + 1;
    const ef = Math.min(3.0, Number((existing.easeFactor + 0.15).toFixed(2)));
    const intervalDays =
      reps === 1 ? 4 : reps === 2 ? 8 : Math.max(10, Math.round(existing.intervalDays * ef * 1.25));
    nextCard = {
      box: Math.min(5, existing.box + 2),
      reps,
      intervalDays,
      easeFactor: ef,
      nextReviewAt: now + intervalDays * dayMs,
      lapses: existing.lapses,
    };
  }

  const nextStreak = isCorrect ? prev.sessionStreak + 1 : 0;

  return {
    xpDelta,
    next: {
      cards: { ...prev.cards, [cardId]: nextCard },
      totalReviewed: prev.totalReviewed + 1,
      totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
      drillXp: prev.drillXp + xpDelta,
      sessionStreak: nextStreak,
      bestSessionStreak: Math.max(prev.bestSessionStreak, nextStreak),
    },
  };
}

export function getDueMathCards(
  deck: MathDrillCard[],
  state: MathDrillState,
  now = Date.now()
): MathDrillCard[] {
  return deck.filter((c) => {
    const meta = state.cards[c.id];
    return !meta || meta.nextReviewAt <= now;
  });
}

export const MATH_DRILL_CARDS: MathDrillCard[] = [
  {
    id: 'pm-float-eq',
    category: 'Foundations',
    prompt: 'Why is `0.1 + 0.2 == 0.3` False in IEEE-754 Python floats, and how should you compare them?',
    formula: '0.1 + 0.2 = 0.30000000000000004',
    answer: 'Base-2 floats cannot represent 0.1 or 0.2 exactly. Compare with `math.isclose(a, b, rel_tol=1e-9)` or use `fractions.Fraction` / `decimal.Decimal`.',
    snippet: 'import math\nmath.isclose(0.1 + 0.2, 0.3, rel_tol=1e-9)  # True',
    gotcha: 'Never use raw `==` on floating-point numerical results.',
    choices: [
      'Binary rounding error; use `math.isclose()` or `Decimal`/`Fraction`',
      'Python truncates floats to 16 bits by default',
      'Use `round(0.1 + 0.2)` == `0.3` because `round` returns float 0.3',
      'Python evaluates `+` left-to-right only for integers',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-power-assoc',
    category: 'Foundations',
    prompt: 'What does `2 ** 3 ** 2` evaluate to in Python?',
    formula: '2 ** (3 ** 2) = 2 ** 9',
    answer: '`512` — exponentiation `**` is right-associative, so `3 ** 2 = 9` runs first, then `2 ** 9 = 512`.',
    snippet: 'print(2 ** 3 ** 2)    # 512\nprint((2 ** 3) ** 2)  # 64',
    gotcha: 'Also `-3 ** 2 == -9` because `**` binds tighter than unary minus!',
    choices: ['512', '64', '36', '128'],
    correctIndex: 0,
  },
  {
    id: 'pm-fraction-exact',
    category: 'Foundations',
    prompt: 'Why should you pass strings (`Fraction("0.1")`) instead of floats (`Fraction(0.1)`) to `fractions.Fraction`?',
    answer: '`Fraction("0.1")` gives exact `1/10`, whereas `Fraction(0.1)` converts the imprecise binary float into `3602879701896397/36028797018963968`.',
    snippet: 'from fractions import Fraction\nFraction("0.1") + Fraction("0.2")  # Fraction(3, 10)',
    gotcha: 'Call `.limit_denominator()` if you must simplify a float-derived Fraction.',
    choices: [
      'String parsing yields exact `1/10`; float input preserves IEEE-754 binary noise',
      'Fraction rejects float arguments with TypeError',
      'String arguments run on GPU',
      'Float arguments always round to nearest integer',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-dot-ortho',
    category: 'Linear Algebra',
    prompt: 'If two non-zero vectors satisfy `a · b = 0`, what is their geometric relationship?',
    formula: 'a · b = ||a|| ||b|| cos(θ) = 0',
    answer: 'They are orthogonal (perpendicular, `θ = 90° = π/2` radians).',
    snippet: 'import numpy as np\nnp.dot([3, 4], [-4, 3])  # 0 -> orthogonal',
    gotcha: 'Positive dot product = acute angle; negative = obtuse; zero = right angle.',
    choices: [
      'Orthogonal (90° / π/2 radians apart)',
      'Parallel in the same direction',
      'Unit vectors of length 1',
      'Linearly dependent',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-matmul-shape',
    category: 'Linear Algebra',
    prompt: 'If matrix `A` has shape `(3, 5)` and `B` has shape `(5, 2)`, what is the shape of `A @ B`?',
    formula: '(m × k) @ (k × n) → (m × n)',
    answer: '`(3, 2)` — inner dimensions (`5 == 5`) must match and collapse; outer dimensions `(3, 2)` remain.',
    snippet: 'C = A @ B  # equivalent to np.matmul(A, B), NOT A * B (elementwise)',
    gotcha: 'In NumPy, `*` is elementwise Hadamard product; `@` is matrix multiplication.',
    choices: ['(3, 2)', '(5, 5)', '(2, 3)', 'ValueError: shapes not aligned'],
    correctIndex: 0,
  },
  {
    id: 'pm-det-singular',
    category: 'Linear Algebra',
    prompt: 'What does `det(A) == 0` tell you about a square matrix `A`?',
    formula: 'det(A) = 0 ⇔ rank(A) < n',
    answer: '`A` is singular (non-invertible) — its columns are linearly dependent and it squashes volume to 0.',
    snippet: 'det = np.linalg.det(A)\nif abs(det) > 1e-12:\n    x = np.linalg.solve(A, b)',
    gotcha: 'Prefer `np.linalg.solve(A, b)` over `np.linalg.inv(A) @ b` for stability and speed.',
    choices: [
      'Matrix is singular (non-invertible) with linearly dependent columns',
      'Matrix is orthogonal with unit determinant',
      'All eigenvalues are strictly positive',
      'Matrix equals the identity matrix',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-eigen',
    category: 'Linear Algebra',
    prompt: 'What defines an eigenvector `v` and eigenvalue `λ` of matrix `A`?',
    formula: 'A v = λ v   (v ≠ 0)',
    answer: 'Applying transformation `A` to `v` only scales `v` by `λ` without changing its span/direction.',
    snippet: 'vals, vecs = np.linalg.eig(A)\n# For symmetric matrices use np.linalg.eigh(A)',
    gotcha: 'In `np.linalg.eig`, eigenvectors are stored as COLUMNS (`vecs[:, i]`), not rows!',
    choices: [
      '`A @ v = λ * v` — `A` scales `v` along its own line',
      '`A + v = λ * v` — `A` shifts `v` by constant `λ`',
      '`v @ v.T = A` — outer product equals `A`',
      '`det(A) = λ` for every eigenvalue',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-broadcast',
    category: 'NumPy',
    prompt: 'Under NumPy broadcasting rules, can shape `(4, 3)` add to shape `(3,)` and what is the result shape?',
    formula: '(4, 3) + (1, 3) → (4, 3)',
    answer: 'Yes! Trailing dimensions align right-to-left (`3 == 3`), `(3,)` prepends `1` → `(1, 3)` stretches to `(4, 3)`.',
    snippet: 'X_centered = X - X.mean(axis=0)  # (N, D) - (D,) -> (N, D)',
    gotcha: 'To subtract row means from `(4, 3)`, pass `keepdims=True` so shape is `(4, 1)`, not `(4,)`.',
    choices: [
      'Yes, result shape is `(4, 3)`',
      'No, raises ValueError because dims differ',
      'Yes, result shape is `(4, 4)`',
      'Yes, result shape is `(3, 4)`',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-np-axis',
    category: 'NumPy',
    prompt: 'On a 2D array `M` of shape `(rows, cols)`, what does `M.sum(axis=0)` collapse?',
    formula: 'shape (R, C) → sum(axis=0) → shape (C,)',
    answer: 'Collapses rows (axis 0), producing ONE sum per column (length `cols`).',
    snippet: 'col_means = M.mean(axis=0)          # shape (C,)\nrow_means = M.mean(axis=1, keepdims=True)  # shape (R, 1)',
    gotcha: 'Mnemonic: the `axis` argument names the dimension that DISAPPEARS.',
    choices: [
      'Collapses rows, returning column totals of shape `(cols,)`',
      'Collapses columns, returning row totals of shape `(rows,)`',
      'Returns a single scalar sum of all elements',
      'Transposes the matrix before summing',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-np-view-copy',
    category: 'NumPy',
    prompt: 'What is the crucial memory difference between basic slicing `a[1:4]` and fancy indexing `a[[1, 2, 3]]` in NumPy?',
    answer: 'Basic slicing returns a zero-copy VIEW sharing memory with `a`; fancy/boolean indexing allocates a fresh COPY.',
    snippet: 'sub = a[1:4].copy()   # explicit copy so mutating sub will not mutate a',
    gotcha: 'Mutating a view mutates the parent array silently — call `.copy()` whenever detaching.',
    choices: [
      'Basic slicing returns a shared-memory view; fancy indexing returns a copy',
      'Both always allocate independent copies',
      'Fancy indexing returns a view; basic slicing copies',
      'Views are read-only in NumPy',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-central-diff',
    category: 'Calculus',
    prompt: 'Why is the central difference `(f(x+h) - f(x-h)) / (2h)` far more accurate than forward difference `(f(x+h) - f(x)) / h`?',
    formula: "f'(x) ≈ [f(x+h) - f(x-h)] / (2h) + O(h²)",
    answer: 'Even Taylor error terms cancel out, upgrading truncation error from `O(h)` to `O(h²)`!',
    snippet: 'deriv = lambda f, x, h=1e-6: (f(x + h) - f(x - h)) / (2 * h)',
    gotcha: 'Making `h` too tiny (e.g. `1e-16`) causes catastrophic floating-point cancellation; `h ≈ 1e-5..1e-6` is the sweet spot.',
    choices: [
      'First-order error cancels out, giving O(h²) accuracy instead of O(h)',
      'It only evaluates `f` once instead of twice',
      'It eliminates floating-point roundoff completely',
      'Forward difference fails on polynomials',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-chain-rule',
    category: 'Calculus',
    prompt: 'What is the derivative of `f(x) = sin(3x²)` by the chain rule?',
    formula: "d/dx [g(u(x))] = g'(u(x)) · u'(x)",
    answer: '`6x · cos(3x²)` — outer derivative `cos(u)` times inner derivative `6x`.',
    snippet: '# Verify numerically: (sin(3*(x+h)**2) - sin(3*(x-h)**2))/(2*h) == 6*x*cos(3*x**2)',
    gotcha: 'Backpropagation in neural networks is literally repeated chain-rule multiplication.',
    choices: ['6x · cos(3x²)', 'cos(3x²)', '3x² · cos(6x)', '-6x · cos(3x²)'],
    correctIndex: 0,
  },
  {
    id: 'pm-gradient-descent',
    category: 'Calculus',
    prompt: 'Why does gradient descent update parameters with `x = x - lr * grad` (MINUS the gradient)?',
    formula: 'x_{t+1} = x_t - η ∇f(x_t)',
    answer: 'The gradient `∇f(x)` points in the direction of steepest ASCENT; subtracting it steps toward the steepest DESCENT (minimum).',
    snippet: 'for _ in range(steps):\n    x -= lr * grad(x)',
    gotcha: 'Too large a learning rate `lr` overshoots and diverges; too small crawls.',
    choices: [
      'The gradient points uphill (steepest ascent), so minus moves downhill',
      'Gradients are always negative near minima',
      'Subtracting guarantees global optimum in 1 step',
      'Adding the gradient causes division by zero',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-simpson-trap',
    category: 'Calculus',
    prompt: 'Which numerical integration rule approximates each sub-interval with a parabola for `O(h⁴)` accuracy?',
    formula: '∫f ≈ (h/3)[f₀ + 4f₁ + 2f₂ + ... + 4f_{n-1} + f_n]',
    answer: "Simpson's 1/3 rule (requires an even number of sub-intervals `n`).",
    snippet: 'area = np.trapezoid(y, x)  # O(h²) trapezoid rule in NumPy 2.0+',
    gotcha: 'Simpson integrates all cubic polynomials (degree ≤ 3) with ZERO truncation error.',
    choices: [
      "Simpson's 1/3 rule",
      'Left Riemann sum',
      'Euler forward method',
      'Midpoint rectangle rule',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-taylor-exp',
    category: 'Calculus',
    prompt: 'What is the Maclaurin series (Taylor expansion around `x = 0`) for `e^x`?',
    formula: 'e^x = Σ x^n / n! = 1 + x + x²/2! + x³/3! + ...',
    answer: '`1 + x + x²/2! + x³/3! + ...` — converges for every real and complex `x`.',
    snippet: 'import math\ne_approx = sum(x**n / math.factorial(n) for n in range(15))',
    gotcha: 'Setting `x = iπ` links `e^(iπ) + 1 = 0` via the series for `cos` and `sin`.',
    choices: [
      '1 + x + x²/2! + x³/3! + ...',
      '1 - x + x² - x³ + ...',
      'x - x³/3! + x⁵/5! - ...',
      '1 + x + x² + x³ + ...',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-ddof',
    category: 'Stats & Prob',
    prompt: 'Why does `np.std(data, ddof=1)` differ from `np.std(data)` (default `ddof=0`)?',
    formula: 's² = (1 / (n - 1)) Σ (xᵢ - x̄)²',
    answer: '`ddof=0` divides by `N` (population std); `ddof=1` divides by `N - 1` (Bessel correction for unbiased sample variance).',
    snippet: 'sample_std = np.std(x, ddof=1)  # matches statistics.stdev(x)',
    gotcha: 'Python `statistics.stdev` defaults to `N - 1`, whereas `np.std` defaults to `N`!',
    choices: [
      '`ddof=1` uses `N - 1` (sample); `ddof=0` uses `N` (population)',
      '`ddof=1` drops the largest outlier automatically',
      '`ddof=1` computes mean absolute deviation instead',
      'They are identical whenever `N > 10`',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-bayes',
    category: 'Stats & Prob',
    prompt: "In Bayes' theorem `P(A|B) = P(B|A) P(A) / P(B)`, what is `P(A)` called?",
    formula: 'Posterior = (Likelihood × Prior) / Evidence',
    answer: 'The **Prior** probability — your baseline belief in `A` before observing evidence `B`.',
    snippet: 'posterior = (likelihood * prior) / (likelihood * prior + false_pos * (1 - prior))',
    gotcha: 'Ignoring a rare base rate (low prior) causes the classic false-positive paradox in medical tests.',
    choices: ['Prior probability', 'Likelihood', 'Posterior odds', 'Marginal evidence'],
    correctIndex: 0,
  },
  {
    id: 'pm-pearson-corr',
    category: 'Stats & Prob',
    prompt: 'What does a Pearson correlation `r = 0` between `X` and `Y` mean?',
    formula: 'r = cov(X, Y) / (σ_X σ_Y) ∈ [-1, 1]',
    answer: 'No LINEAR relationship — `X` and `Y` can still have a strong NON-LINEAR relationship (like `y = x²` on `[-1, 1]`).',
    snippet: 'r = np.corrcoef(x, y)[0, 1]',
    gotcha: 'Correlation zero ≠ independence; always plot or inspect scatter residuals!',
    choices: [
      'No linear correlation, though non-linear dependence may still exist',
      '`X` and `Y` are mathematically independent',
      'All values of `Y` are zero',
      'Variance of `X` equals variance of `Y`',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-trig-radians',
    category: 'Geometry & Trig',
    prompt: 'What unit do `math.sin()`, `math.cos()`, and `np.sin()` expect?',
    formula: 'radians = degrees × (π / 180)',
    answer: '**Radians**, NOT degrees! `math.sin(90)` computes `sin(90 rad) ≈ 0.894`, not `1.0`.',
    snippet: 'math.sin(math.radians(90))  # 1.0',
    gotcha: 'Convert with `math.radians(deg)` and `math.degrees(rad)` (or `np.deg2rad` / `np.rad2deg`).',
    choices: ['Radians (use `math.radians(deg)` to convert)', 'Degrees (0 to 360)', 'Gradians (0 to 400)', 'Normalized turns (0 to 1)'],
    correctIndex: 0,
  },
  {
    id: 'pm-atan2',
    category: 'Geometry & Trig',
    prompt: 'Why should you compute vector polar angle with `math.atan2(y, x)` instead of `math.atan(y / x)`?',
    formula: 'θ = atan2(y, x) ∈ (-π, π]',
    answer: '`atan2(y, x)` handles `x = 0` without `ZeroDivisionError` AND preserves the exact quadrant using both signs.',
    snippet: 'angle_deg = math.degrees(math.atan2(dy, dx))',
    gotcha: 'Notice parameter order: `y` comes FIRST, then `x`!',
    choices: [
      'Avoids division by zero when `x=0` and resolves all 4 quadrants',
      'Returns degrees instead of radians',
      'Computes 3D spherical elevation automatically',
      'Is 10x faster because it skips trigonometry',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-complex-abs',
    category: 'Geometry & Trig',
    prompt: 'What does `abs(3 + 4j)` return in Python?',
    formula: '|a + bi| = √(a² + b²)',
    answer: '`5.0` — the Euclidean modulus (magnitude) `√(3² + 4²) = 5.0`.',
    snippet: 'import cmath\nz = 3 + 4j\nr, phi = cmath.polar(z)  # (5.0, 0.9273 rad)',
    gotcha: 'Python uses `j` (engineering convention) instead of `i` for the imaginary unit.',
    choices: ['5.0', '7', '12', '3 + 4j'],
    correctIndex: 0,
  },
  {
    id: 'pm-log-rules',
    category: 'Foundations',
    prompt: 'Why do ML models sum log-probabilities `Σ log(pᵢ)` instead of multiplying probabilities `Π pᵢ`?',
    formula: 'log(a · b) = log(a) + log(b)',
    answer: 'Multiplying many small probabilities underflows float64 to `0.0`; log turns products into numerically stable sums.',
    snippet: 'log_p = np.sum(np.log(probs))  # avoids floating-point underflow',
    gotcha: 'Remember `math.log(x)` is natural log (`ln`); pass base `math.log(x, 2)` or `math.log10(x)`.',
    choices: [
      'Prevents floating-point underflow and turns products into stable sums',
      'Logarithms make probabilities sum to 1 automatically',
      'Addition is illegal on probabilities',
      '`math.log` works on negative probabilities',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-cosine-sim',
    category: 'Linear Algebra',
    prompt: 'What is the cosine similarity between two vectors `u` and `v`?',
    formula: 'cos(θ) = (u · v) / (||u||₂ ||v||₂)',
    answer: 'Dot product divided by the product of their L2 norms — measures angular alignment independent of vector magnitude.',
    snippet: 'cos_sim = np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v))',
    gotcha: 'Essential for embeddings and semantic search: ranges from `-1` (opposite) to `+1` (identical direction).',
    choices: [
      '(u · v) / (||u|| ||v||)',
      '||u - v||₂',
      '(u × v) / (||u|| + ||v||)',
      'np.sum(u + v) / len(u)',
    ],
    correctIndex: 0,
  },
  {
    id: 'pm-svd',
    category: 'Linear Algebra',
    prompt: 'What does Singular Value Decomposition `U, S, Vt = np.linalg.svd(A)` factor ANY `(m × n)` matrix into?',
    formula: 'A = U Σ Vᵀ',
    answer: 'Orthogonal left singular vectors `U`, non-negative singular values `Σ`, and orthogonal right singular vectors `Vᵀ` — powers PCA & pseudoinverse.',
    snippet: 'U, S, Vt = np.linalg.svd(A, full_matrices=False)\nA_rank_k = (U[:, :k] * S[:k]) @ Vt[:k, :]',
    gotcha: 'Unlike eigendecomposition, SVD exists for EVERY rectangular matrix.',
    choices: [
      'Orthogonal `U`, singular values `Σ`, and orthogonal `Vᵀ` for any shape',
      'Lower and upper triangular matrices only for square symmetric matrices',
      'Diagonal matrix of integer determinants',
      'Fast Fourier frequency bins',
    ],
    correctIndex: 0,
  },
];

export const MATH_CHEAT_SHEET: MathCheatSheetItem[] = [
  // NumPy Arrays & Broadcasting
  {
    id: 'mcs-np-create',
    category: 'NumPy Core',
    title: 'Array Creation & Grids',
    formula: 'x ∈ [a, b], N points',
    pythonCode: 'x = np.linspace(0, 2*np.pi, 100)\ngrid = np.arange(0, 10, 0.5)\nZ = np.zeros((3, 4)); I = np.eye(3)',
    description: 'Prefer `linspace` for exact endpoint grids and `arange` for integer/step ranges.',
    tags: ['numpy', 'linspace', 'eye', 'zeros'],
  },
  {
    id: 'mcs-np-broadcast',
    category: 'NumPy Core',
    title: 'Standardize Columns (Z-Score) via Broadcasting',
    formula: 'z = (X - μ) / σ',
    pythonCode: 'Z = (X - X.mean(axis=0)) / X.std(axis=0, ddof=1)',
    description: 'Zero loops: subtracts column means `(D,)` from `(N, D)` matrix automatically.',
    tags: ['broadcasting', 'z-score', 'normalize', 'axis'],
  },
  {
    id: 'mcs-np-mask',
    category: 'NumPy Core',
    title: 'Boolean Masking & Conditional `np.where`',
    formula: 'y = f(x) if cond else g(x)',
    pythonCode: 'clipped = np.where(a > 0, a, 0.0)\nin_band = a[(a >= -1) & (a <= 1)]',
    description: 'Always use bitwise `&`, `|`, `~` with parentheses for array boolean masks.',
    tags: ['mask', 'where', 'filter', 'relu'],
  },
  {
    id: 'mcs-np-einsum',
    category: 'NumPy Core',
    title: 'Einstein Summation (`einsum`) Patterns',
    formula: 'C_{ik} = Σ_j A_{ij} B_{jk}',
    pythonCode: 'np.einsum("ij,jk->ik", A, B)  # matmul\nnp.einsum("ii->", A)           # trace\nnp.einsum("ij,ij->i", U, V)   # row-wise dot',
    description: 'Readable, fast tensor contraction without reshape gymnastics.',
    tags: ['einsum', 'tensor', 'trace', 'dot'],
  },
  // Linear Algebra
  {
    id: 'mcs-la-dot-norm',
    category: 'Linear Algebra',
    title: 'Dot Product, L2 Norm & Cosine Similarity',
    formula: 'cos θ = (u · v) / (‖u‖₂ ‖v‖₂)',
    pythonCode: 'dot = u @ v\nnorm = np.linalg.norm(u)\ncos = (u @ v) / (np.linalg.norm(u) * np.linalg.norm(v))',
    description: 'Core geometry primitives for projections and vector similarity.',
    tags: ['dot', 'norm', 'cosine', 'vector'],
  },
  {
    id: 'mcs-la-solve',
    category: 'Linear Algebra',
    title: 'Solve Linear System `Ax = b`',
    formula: 'A x = b  (faster & stabler than A⁻¹b)',
    pythonCode: 'x = np.linalg.solve(A, b)\n# Overdetermined least squares:\nx_ls, *_ = np.linalg.lstsq(A, b, rcond=None)',
    description: 'Uses LU factorization; avoid explicit `inv(A) @ b` in numerical code.',
    tags: ['solve', 'lstsq', 'linear-system'],
  },
  {
    id: 'mcs-la-eig',
    category: 'Linear Algebra',
    title: 'Eigenvalues & Symmetric `eigh`',
    formula: 'A v = λ v',
    pythonCode: 'vals, vecs = np.linalg.eigh(cov_matrix)  # sorted real eigenvalues\ntop_pc = vecs[:, -1]                     # principal axis',
    description: 'Use `eigh` for Hermitian/symmetric matrices (guaranteed real, sorted, faster).',
    tags: ['eigen', 'pca', 'symmetric', 'eigh'],
  },
  {
    id: 'mcs-la-svd',
    category: 'Linear Algebra',
    title: 'Low-Rank SVD Compression',
    formula: 'A ≈ U_k Σ_k V_kᵀ',
    pythonCode: 'U, S, Vt = np.linalg.svd(A, full_matrices=False)\nA_k = (U[:, :k] * S[:k]) @ Vt[:k, :]',
    description: 'Best rank-k approximation in Frobenius and spectral norm (Eckart-Young).',
    tags: ['svd', 'rank', 'pca', 'compression'],
  },
  {
    id: 'mcs-la-proj',
    category: 'Linear Algebra',
    title: 'Orthogonal Projection of `v` onto `u`',
    formula: 'proj_u(v) = [(v · u) / (u · u)] u',
    pythonCode: 'proj = (np.dot(v, u) / np.dot(u, u)) * u',
    description: 'Decomposes `v` into parallel (`proj`) and perpendicular (`v - proj`) parts.',
    tags: ['projection', 'orthogonal', 'gram-schmidt'],
  },
  // Calculus & Optimization
  {
    id: 'mcs-calc-deriv',
    category: 'Calculus',
    title: 'Central-Difference Numerical Derivative',
    formula: "f'(x) ≈ [f(x+h) - f(x-h)] / (2h)",
    pythonCode: 'def deriv(f, x, h=1e-6):\n    return (f(x + h) - f(x - h)) / (2 * h)',
    description: 'Second-order `O(h²)` derivative approximation for smooth functions.',
    tags: ['derivative', 'finite-difference', 'slope'],
  },
  {
    id: 'mcs-calc-grad',
    category: 'Calculus',
    title: 'Multivariate Numerical Gradient',
    formula: '∇f(x) = [∂f/∂x₁, ..., ∂f/∂xₙ]',
    pythonCode: 'def grad(f, x, h=1e-6):\n    g = np.zeros_like(x, dtype=float)\n    for i in range(len(x)):\n        e = np.zeros_like(x); e[i] = h\n        g[i] = (f(x + e) - f(x - e)) / (2 * h)\n    return g',
    description: 'Great for gradient-checking analytical backprop implementations.',
    tags: ['gradient', 'partial', 'backprop'],
  },
  {
    id: 'mcs-calc-integrate',
    category: 'Calculus',
    title: 'Definite Integral (Trapezoid & Midpoint)',
    formula: '∫_a^b f(x) dx ≈ Σ (h/2)(yᵢ + y_{i+1})',
    pythonCode: 'xs = np.linspace(a, b, 1001)\narea = np.trapezoid(f(xs), xs)  # NumPy 2.0 (np.trapz in 1.x)',
    description: 'Fast vectorized numerical quadrature over sampled arrays.',
    tags: ['integral', 'riemann', 'trapezoid', 'area'],
  },
  {
    id: 'mcs-calc-newton',
    category: 'Calculus',
    title: "Newton-Raphson Root Finding",
    formula: "x_{n+1} = x_n - f(x_n) / f'(x_n)",
    pythonCode: 'x = x0\nfor _ in range(20):\n    x -= f(x) / deriv(f, x)',
    description: 'Quadratic convergence near simple roots (doubles digits per step).',
    tags: ['newton', 'root', 'solver', 'zero'],
  },
  {
    id: 'mcs-calc-gd',
    category: 'Calculus',
    title: 'Gradient Descent Loop',
    formula: 'θ ← θ - η ∇L(θ)',
    pythonCode: 'theta = np.zeros(d)\nfor _ in range(1000):\n    theta -= lr * grad_loss(theta)',
    description: 'Core iterative optimizer for convex and neural loss surfaces.',
    tags: ['optimization', 'gradient-descent', 'ml'],
  },
  // Probability & Statistics
  {
    id: 'mcs-stat-summary',
    category: 'Stats & Prob',
    title: 'Mean, Sample Std & Quantiles',
    formula: 'IQR = Q₃ - Q₁',
    pythonCode: 'mean = np.mean(x); std = np.std(x, ddof=1)\nq25, med, q75 = np.percentile(x, [25, 50, 75])',
    description: 'Median and IQR stay robust when data contains heavy outliers.',
    tags: ['mean', 'median', 'std', 'percentile', 'iqr'],
  },
  {
    id: 'mcs-stat-ols',
    category: 'Stats & Prob',
    title: 'Simple Linear Regression (Closed Form)',
    formula: 'm = cov(x,y) / var(x),  b = ȳ - m x̄',
    pythonCode: 'm, b = np.polyfit(x, y, 1)\ny_hat = m * x + b\nr2 = 1 - np.sum((y - y_hat)**2) / np.sum((y - y.mean())**2)',
    description: 'Fits slope, intercept, and coefficient of determination `R²` in 3 lines.',
    tags: ['regression', 'ols', 'polyfit', 'r2'],
  },
  {
    id: 'mcs-stat-normal',
    category: 'Stats & Prob',
    title: 'Gaussian PDF & Standard Normal CDF',
    formula: 'Φ(z) = ½ [1 + erf(z / √2)]',
    pythonCode: 'import math\npdf = lambda x, mu=0, s=1: math.exp(-0.5*((x-mu)/s)**2) / (s*math.sqrt(2*math.pi))\ncdf = lambda x, mu=0, s=1: 0.5 * (1 + math.erf((x-mu)/(s*math.sqrt(2))))',
    description: 'Zero-dependency Normal distribution using stdlib `math.erf`.',
    tags: ['normal', 'gaussian', 'erf', 'cdf', 'pdf'],
  },
  {
    id: 'mcs-stat-comb',
    category: 'Stats & Prob',
    title: 'Exact Combinatorics & Binomial Probability',
    formula: 'P(X=k) = C(n,k) p^k (1-p)^{n-k}',
    pythonCode: 'import math\nways = math.comb(n, k)\np_k = math.comb(n, k) * (p**k) * ((1 - p)**(n - k))',
    description: '`math.comb(n, k)` and `math.perm(n, k)` use exact arbitrary-precision ints.',
    tags: ['combinatorics', 'binomial', 'comb', 'perm'],
  },
  {
    id: 'mcs-stat-rng',
    category: 'Stats & Prob',
    title: 'Reproducible Monte Carlo RNG (NumPy)',
    formula: 'π ≈ 4 · mean(x² + y² ≤ 1)',
    pythonCode: 'rng = np.random.default_rng(42)\nx, y = rng.random((2, 100_000))\npi_est = 4 * np.mean(x*x + y*y <= 1.0)',
    description: 'Use modern `default_rng(seed)` generator instead of legacy `np.random.seed`.',
    tags: ['random', 'monte-carlo', 'seed', 'simulation'],
  },
  // Exact Arithmetic, Trig & Geometry
  {
    id: 'mcs-exact-frac',
    category: 'Exact & Trig',
    title: 'Exact Rational & Decimal Arithmetic',
    formula: '1/3 + 1/6 = 1/2 (zero roundoff)',
    pythonCode: 'from fractions import Fraction\nfrom decimal import Decimal\nFraction(1, 3) + Fraction(1, 6)\nDecimal("0.1") + Decimal("0.2")',
    description: 'Essential for financial ledger math and symbolic rational steps.',
    tags: ['fraction', 'decimal', 'exact', 'precision'],
  },
  {
    id: 'mcs-exact-modpow',
    category: 'Exact & Trig',
    title: 'Modular Exponentiation & Modular Inverse',
    formula: 'a^e mod m,  a⁻¹ mod m',
    pythonCode: 'pow(base, exp, mod)    # fast O(log exp) RSA math\npow(a, -1, mod)        # modular inverse (Python 3.8+)\nmath.gcd(a, b); math.lcm(a, b)',
    description: 'Built-in 3-argument `pow()` avoids computing gigantic intermediate powers.',
    tags: ['modulo', 'pow', 'gcd', 'lcm', 'number-theory'],
  },
  {
    id: 'mcs-trig-rot',
    category: 'Exact & Trig',
    title: '2D Rotation Matrix & Polar Conversion',
    formula: 'R(θ) = [[cos θ, -sin θ], [sin θ, cos θ]]',
    pythonCode: 't = math.radians(deg)\nR = np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]])\np_rot = R @ p',
    description: 'Counter-clockwise rotation in 2D plane; `R.T == R⁻¹`.',
    tags: ['rotation', 'matrix', 'trig', 'geometry'],
  },
  {
    id: 'mcs-trig-hypot',
    category: 'Exact & Trig',
    title: 'Overflow-Safe Euclidean Distance (`math.hypot` / `dist`)',
    formula: 'd(p, q) = √(Σ (pᵢ - qᵢ)²)',
    pythonCode: 'math.hypot(dx, dy)         # 2D/nD norm without overflow\nmath.dist((x1, y1), (x2, y2))',
    description: 'More accurate and overflow-safe than manual `sqrt(x**2 + y**2)`.',
    tags: ['distance', 'hypot', 'euclidean', 'geometry'],
  },
  {
    id: 'mcs-complex-euler',
    category: 'Exact & Trig',
    title: "Complex Polar Form & Euler's Formula",
    formula: 'z = r e^{iφ} = r(cos φ + i sin φ)',
    pythonCode: 'import cmath\nz = cmath.rect(5.0, math.pi / 3)\nr, phi = cmath.polar(z)',
    description: 'Convert seamlessly between Cartesian `a + bj` and polar `(r, φ)`.',
    tags: ['complex', 'euler', 'polar', 'cmath'],
  },
];
