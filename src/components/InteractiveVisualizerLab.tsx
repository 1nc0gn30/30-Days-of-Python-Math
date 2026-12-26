import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Grid3X3,
  Play,
  Pause,
  RotateCcw,
  Copy,
  Check,
  SlidersHorizontal,
  MoveHorizontal,
} from 'lucide-react';
import { evaluateMathExpression, numericalDerivative } from '../lib/pythonMathEngine';
import {
  FUNCTION_PRESETS,
  MATRIX_PRESETS,
  analyzeMatrix2x2,
  interpolateMatrix,
  simpsonIntegral,
  type Matrix2x2,
} from '../lib/linearAlgebra';

type LabMode = 'function' | 'matrix';

export function InteractiveVisualizerLab() {
  const [labMode, setLabMode] = useState<LabMode>(() => {
    if (typeof window === 'undefined') return 'function';
    const sub = new URLSearchParams(window.location.search).get('mode');
    return sub === 'matrix' ? 'matrix' : 'function';
  });

  // Mode A: Function & Derivative Plotter state
  const funcCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [expr, setExpr] = useState<string>(FUNCTION_PRESETS[0].expression);
  const [x0, setX0] = useState<number>(FUNCTION_PRESETS[0].defaultX0);
  const [intA, setIntA] = useState<number>(FUNCTION_PRESETS[0].defaultA);
  const [intB, setIntB] = useState<number>(FUNCTION_PRESETS[0].defaultB);
  const [showDerivCurve, setShowDerivCurve] = useState<boolean>(true);
  const [showIntegral, setShowIntegral] = useState<boolean>(true);
  const [isDraggingX0, setIsDraggingX0] = useState<boolean>(false);

  // Mode B: 2x2 Matrix Transform state
  const matCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [matrix, setMatrix] = useState<Matrix2x2>(MATRIX_PRESETS[0].matrix);
  const [morphT, setMorphT] = useState<number>(1);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [showEigenvectors, setShowEigenvectors] = useState<boolean>(true);

  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const xMin = -5.5;
  const xMax = 5.5;
  const yMin = -4.2;
  const yMax = 4.2;

  const funcMetrics = useMemo(() => {
    try {
      const y = evaluateMathExpression(expr, x0);
      const dy = numericalDerivative(expr, x0);
      const low = Math.min(intA, intB);
      const high = Math.max(intA, intB);
      const integral = simpsonIntegral(expr, low, high, 180);
      return {
        valid: Number.isFinite(y),
        y,
        dy,
        integral,
        low,
        high,
      };
    } catch {
      return {
        valid: false,
        y: NaN,
        dy: NaN,
        integral: NaN,
        low: Math.min(intA, intB),
        high: Math.max(intA, intB),
      };
    }
  }, [expr, x0, intA, intB]);

  const matrixAnalysis = useMemo(() => analyzeMatrix2x2(matrix), [matrix]);
  const displayMatrix = useMemo(
    () => interpolateMatrix(matrix, morphT),
    [matrix, morphT]
  );

  // Smooth morph animation loop for 2x2 matrix transform
  useEffect(() => {
    if (!isAnimating) return;
    let rafId = 0;
    let startTs: number | null = null;
    const durationMs = 1800;

    const tick = (ts: number) => {
      if (startTs === null) startTs = ts;
      const elapsed = ts - startTs;
      const raw = Math.min(1, elapsed / durationMs);
      // Cubic ease-in-out
      const eased =
        raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      setMorphT(eased);
      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setIsAnimating(false);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isAnimating]);

  // Pointer drag handler for Function Canvas x0 probe
  const updateX0FromPointer = useCallback(
    (clientX: number) => {
      const canvas = funcCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const worldX = xMin + ratio * (xMax - xMin);
      const snapped = Math.round(worldX * 20) / 20;
      setX0(Math.max(-5, Math.min(5, snapped)));
    },
    []
  );

  // Draw Mode A: Function & Derivative Canvas
  useEffect(() => {
    if (labMode !== 'function') return;
    const canvas = funcCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 720;
    const cssH = canvas.clientHeight || 340;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const toPxX = (x: number) => ((x - xMin) / (xMax - xMin)) * cssW;
    const toPxY = (y: number) => cssH - ((y - yMin) / (yMax - yMin)) * cssH;

    // Background
    ctx.fillStyle = '#080B11';
    ctx.fillRect(0, 0, cssW, cssH);

    // Coordinate grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let gx = Math.ceil(xMin); gx <= Math.floor(xMax); gx++) {
      const px = toPxX(gx);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, cssH);
      ctx.stroke();
    }
    for (let gy = Math.ceil(yMin); gy <= Math.floor(yMax); gy++) {
      const py = toPxY(gy);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(cssW, py);
      ctx.stroke();
    }

    // Axes
    const yAxis0 = toPxY(0);
    const xAxis0 = toPxX(0);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, yAxis0);
    ctx.lineTo(cssW, yAxis0);
    ctx.moveTo(xAxis0, 0);
    ctx.lineTo(xAxis0, cssH);
    ctx.stroke();

    // Ticks
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '10px "JetBrains Mono", monospace';
    for (let gx = -5; gx <= 5; gx++) {
      if (gx === 0) continue;
      ctx.fillText(String(gx), toPxX(gx) - 4, yAxis0 + 13);
    }
    for (let gy = -4; gy <= 4; gy++) {
      if (gy === 0) continue;
      ctx.fillText(String(gy), xAxis0 + 6, toPxY(gy) + 3);
    }

    // Shaded definite integral region [low, high]
    if (showIntegral && funcMetrics.high > funcMetrics.low) {
      const steps = 160;
      const dx = (funcMetrics.high - funcMetrics.low) / steps;
      for (let i = 0; i < steps; i++) {
        const sx = funcMetrics.low + i * dx;
        const sxNext = sx + dx;
        try {
          const yMid = evaluateMathExpression(expr, sx + dx * 0.5);
          if (!Number.isFinite(yMid) || Math.abs(yMid) > 30) continue;
          const left = toPxX(sx);
          const right = toPxX(sxNext);
          const top = toPxY(Math.max(0, yMid));
          const bot = toPxY(Math.min(0, yMid));
          ctx.fillStyle =
            yMid >= 0
              ? 'rgba(56, 189, 248, 0.24)'
              : 'rgba(244, 63, 94, 0.24)';
          ctx.fillRect(left, top, Math.max(1, right - left + 0.5), bot - top);
        } catch {
          break;
        }
      }

      // Boundary markers a and b
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      for (const bound of [funcMetrics.low, funcMetrics.high]) {
        const bx = toPxX(bound);
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx, cssH);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Optional numerical derivative curve f'(x)
    if (showDerivCurve) {
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      let started = false;
      const samples = 300;
      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        try {
          const dy = numericalDerivative(expr, x);
          if (!Number.isFinite(dy) || Math.abs(dy) > 35) {
            started = false;
            continue;
          }
          const px = toPxX(x);
          const py = toPxY(dy);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        } catch {
          started = false;
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Primary curve f(x)
    ctx.strokeStyle = '#F27D26';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    let started = false;
    const samples = 420;
    for (let i = 0; i <= samples; i++) {
      const x = xMin + (i / samples) * (xMax - xMin);
      try {
        const y = evaluateMathExpression(expr, x);
        if (!Number.isFinite(y) || Math.abs(y) > 40) {
          started = false;
          continue;
        }
        const px = toPxX(x);
        const py = toPxY(y);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      } catch {
        started = false;
      }
    }
    ctx.stroke();

    // Tangent line & probe handle at x0
    if (funcMetrics.valid && Number.isFinite(funcMetrics.y)) {
      const px0 = toPxX(x0);
      const py0 = toPxY(funcMetrics.y);

      // Vertical probe hairline
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px0, 0);
      ctx.lineTo(px0, cssH);
      ctx.stroke();

      if (Number.isFinite(funcMetrics.dy)) {
        const span = 2.6;
        const x1 = x0 - span;
        const x2 = x0 + span;
        const y1 = funcMetrics.y + funcMetrics.dy * (x1 - x0);
        const y2 = funcMetrics.y + funcMetrics.dy * (x2 - x0);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(toPxX(x1), toPxY(y1));
        ctx.lineTo(toPxX(x2), toPxY(y2));
        ctx.stroke();
      }

      if (py0 >= -12 && py0 <= cssH + 12) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px0, py0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F27D26';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }

    // Legend top-left
    ctx.fillStyle = 'rgba(11, 14, 20, 0.85)';
    ctx.fillRect(10, 10, cssW < 420 ? 156 : 210, 56);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, cssW < 420 ? 156 : 210, 56);

    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#F27D26';
    ctx.fillText('— f(x)', 18, 27);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('— Tangent at x₀', 18, 43);
    ctx.fillStyle = '#22C55E';
    ctx.fillText('--- f\'(x) slope curve', 18, 59);
  }, [labMode, expr, x0, showDerivCurve, showIntegral, funcMetrics]);

  // Draw Mode B: 2x2 Matrix Linear Transform Canvas
  useEffect(() => {
    if (labMode !== 'matrix') return;
    const canvas = matCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 720;
    const cssH = canvas.clientHeight || 340;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = cssW / 2;
    const cy = cssH / 2;
    const scale = Math.min(cssW, cssH) / 8.5;
    const toPt = (x: number, y: number): [number, number] => [
      cx + x * scale,
      cy - y * scale,
    ];
    const applyM = (x: number, y: number): [number, number] => [
      displayMatrix.a * x + displayMatrix.b * y,
      displayMatrix.c * x + displayMatrix.d * y,
    ];

    // Background
    ctx.fillStyle = '#080B11';
    ctx.fillRect(0, 0, cssW, cssH);

    // Faint reference grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let g = -6; g <= 6; g++) {
      const [vx1, vy1] = toPt(g, -6);
      const [vx2, vy2] = toPt(g, 6);
      ctx.beginPath();
      ctx.moveTo(vx1, vy1);
      ctx.lineTo(vx2, vy2);
      ctx.stroke();

      const [hx1, hy1] = toPt(-6, g);
      const [hx2, hy2] = toPt(6, g);
      ctx.beginPath();
      ctx.moveTo(hx1, hy1);
      ctx.lineTo(hx2, hy2);
      ctx.stroke();
    }

    // Ghost original unit square [0,1]x[0,1]
    const [o0x, o0y] = toPt(0, 0);
    const [o1x, o1y] = toPt(1, 0);
    const [o2x, o2y] = toPt(1, 1);
    const [o3x, o3y] = toPt(0, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(o0x, o0y);
    ctx.lineTo(o1x, o1y);
    ctx.lineTo(o2x, o2y);
    ctx.lineTo(o3x, o3y);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    // Transformed coordinate grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.19)';
    ctx.lineWidth = 1;
    for (let g = -5; g <= 5; g++) {
      const [ax1, ay1] = toPt(...applyM(g, -5));
      const [ax2, ay2] = toPt(...applyM(g, 5));
      ctx.beginPath();
      ctx.moveTo(ax1, ay1);
      ctx.lineTo(ax2, ay2);
      ctx.stroke();

      const [bx1, by1] = toPt(...applyM(-5, g));
      const [bx2, by2] = toPt(...applyM(5, g));
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();
    }

    // Main axes
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(cssW, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, cssH);
    ctx.stroke();

    // Real eigenvector span lines
    if (showEigenvectors && matrixAnalysis.realEigenvectors.length > 0) {
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      for (const [evx, evy] of matrixAnalysis.realEigenvectors) {
        const [p1x, p1y] = toPt(-evx * 6, -evy * 6);
        const [p2x, p2y] = toPt(evx * 6, evy * 6);
        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.lineTo(p2x, p2y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Transformed unit square polygon
    const [t0x, t0y] = toPt(0, 0);
    const [t1x, t1y] = toPt(...applyM(1, 0));
    const [t2x, t2y] = toPt(...applyM(1, 1));
    const [t3x, t3y] = toPt(...applyM(0, 1));

    const currentDet =
      displayMatrix.a * displayMatrix.d - displayMatrix.b * displayMatrix.c;
    const fillCol =
      Math.abs(currentDet) < 1e-3
        ? 'rgba(251, 191, 36, 0.28)'
        : currentDet > 0
        ? 'rgba(34, 197, 94, 0.24)'
        : 'rgba(244, 63, 94, 0.26)';
    const strokeCol =
      Math.abs(currentDet) < 1e-3
        ? '#FBBF24'
        : currentDet > 0
        ? '#22C55E'
        : '#F43F5E';

    ctx.fillStyle = fillCol;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t0x, t0y);
    ctx.lineTo(t1x, t1y);
    ctx.lineTo(t2x, t2y);
    ctx.lineTo(t3x, t3y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draw basis vectors i-hat and j-hat
    const drawBasis = (x: number, y: number, color: string, label: string) => {
      const [tx, ty] = toPt(x, y);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      const len = Math.hypot(tx - cx, ty - cy);
      if (len > 8) {
        const ang = Math.atan2(ty - cy, tx - cx);
        const head = 10;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(
          tx - head * Math.cos(ang - 0.38),
          ty - head * Math.sin(ang - 0.38)
        );
        ctx.lineTo(
          tx - head * Math.cos(ang + 0.38),
          ty - head * Math.sin(ang + 0.38)
        );
        ctx.closePath();
        ctx.fill();
      }

      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      const labelX = Math.max(8, Math.min(cssW - 108, tx + 8));
      const labelY = Math.max(18, Math.min(cssH - 10, ty - 6));
      ctx.fillText(label, labelX, labelY);
    };

    drawBasis(
      displayMatrix.a,
      displayMatrix.c,
      '#F27D26',
      `î (${displayMatrix.a.toFixed(1)}, ${displayMatrix.c.toFixed(1)})`
    );
    drawBasis(
      displayMatrix.b,
      displayMatrix.d,
      '#38BDF8',
      `ĵ (${displayMatrix.b.toFixed(1)}, ${displayMatrix.d.toFixed(1)})`
    );

    // Corner morph telemetry badge
    ctx.fillStyle = 'rgba(11, 14, 20, 0.86)';
    ctx.fillRect(10, 10, 175, 42);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, 175, 42);
    ctx.fillStyle = '#E8E6E1';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(`Morph t = ${morphT.toFixed(2)}`, 18, 27);
    ctx.fillStyle = strokeCol;
    ctx.fillText(`Area |det| = ${Math.abs(currentDet).toFixed(2)}`, 18, 43);
  }, [labMode, displayMatrix, morphT, showEigenvectors, matrixAnalysis]);

  const generatedPython = useMemo(() => {
    if (labMode === 'function') {
      const pyExpr = expr.replace(/\^/g, '**');
      return `import math\nf = lambda x: ${pyExpr}\nx0, h = ${x0.toFixed(2)}, 1e-4\nslope = (f(x0 + h) - f(x0 - h)) / (2 * h)\nprint(f"f({x0.toFixed(2)}) = {f(x0):.4f}, f'(x0) = {slope:.4f}")`;
    }
    return `import numpy as np\nA = np.array([[${matrix.a}, ${matrix.b}], [${matrix.c}, ${matrix.d}]], dtype=float)\nprint("det:", np.linalg.det(A), "trace:", np.trace(A))\nprint("eigenvalues:", np.linalg.eigvals(A))`;
  }, [labMode, expr, x0, matrix]);

  const handleCopyPython = async () => {
    try {
      await navigator.clipboard.writeText(generatedPython);
    } catch {
      // ignore clipboard errors
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Studio Header & Mode Toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-[#F27D26]">
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            Interactive Engineering Visualizer · Zero-Eval Engine
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            2D Function Plotter &amp; Matrix Transform Studio
          </h2>
          <p className="text-xs sm:text-sm text-white/65 max-w-[66ch]">
            Inspect calculus tangents and definite integrals interactively, or deform the 2D plane through any 2×2 matrix with live determinant, trace, and eigenvalues.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Visualizer studio mode"
          className="grid grid-cols-2 sm:inline-flex p-1 rounded-xl bg-[#0E1117] border border-white/10 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={labMode === 'function'}
            onClick={() => setLabMode('function')}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-mono font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
              labMode === 'function'
                ? 'bg-[#F27D26] text-[#07090D]'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Activity className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>f(x) &amp; Integral</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={labMode === 'matrix'}
            onClick={() => setLabMode('matrix')}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-mono font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
              labMode === 'matrix'
                ? 'bg-[#38BDF8] text-[#07090D]'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Grid3X3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>2×2 Matrix</span>
          </button>
        </div>
      </div>

      {/* MODE A: FUNCTION & DERIVATIVE PLOTTER */}
      {labMode === 'function' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 space-y-4 min-w-0">
            <div className="rounded-xl border border-white/10 bg-[#0E1117] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#12161F] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono text-white/80 flex items-center gap-1.5">
                  <MoveHorizontal className="w-3.5 h-3.5 text-[#F27D26]" aria-hidden="true" />
                  Drag horizontally on canvas to scrub x₀
                </span>
                <span className="text-[11px] font-mono text-[#38BDF8]">
                  x₀ = {x0.toFixed(2)}
                </span>
              </div>
              <canvas
                ref={funcCanvasRef}
                aria-label="Interactive 2D function, derivative tangent, and definite integral canvas"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setIsDraggingX0(true);
                  updateX0FromPointer(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (isDraggingX0) updateX0FromPointer(e.clientX);
                }}
                onPointerUp={() => setIsDraggingX0(false)}
                onPointerCancel={() => setIsDraggingX0(false)}
                className="w-full h-[270px] sm:h-[350px] block cursor-ew-resize touch-none"
              />
            </div>

            {/* Live Calculus Telemetry Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
              <div className="rounded-xl bg-[#0E1117] border border-white/10 p-3">
                <div className="text-[10px] uppercase text-white/45">Value f(x₀)</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {funcMetrics.valid ? funcMetrics.y.toFixed(4) : 'Invalid'}
                </div>
              </div>
              <div className="rounded-xl bg-[#0E1117] border border-white/10 p-3">
                <div className="text-[10px] uppercase text-white/45">Slope f&apos;(x₀)</div>
                <div className="text-base font-bold text-[#38BDF8] mt-0.5">
                  {funcMetrics.valid && Number.isFinite(funcMetrics.dy)
                    ? funcMetrics.dy.toFixed(4)
                    : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#0E1117] border border-white/10 p-3">
                <div className="text-[10px] uppercase text-white/45">
                  ∫[{funcMetrics.low.toFixed(1)}, {funcMetrics.high.toFixed(1)}] dx
                </div>
                <div className="text-base font-bold text-emerald-400 mt-0.5">
                  {Number.isFinite(funcMetrics.integral)
                    ? funcMetrics.integral.toFixed(4)
                    : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#0E1117] border border-white/10 p-3">
                <div className="text-[10px] uppercase text-white/45">Tangent Eq</div>
                <div className="text-xs font-semibold text-[#F27D26] mt-1 truncate">
                  {funcMetrics.valid && Number.isFinite(funcMetrics.dy)
                    ? `y=${funcMetrics.dy.toFixed(2)}x${
                        funcMetrics.y - funcMetrics.dy * x0 >= 0 ? '+' : ''
                      }${(funcMetrics.y - funcMetrics.dy * x0).toFixed(2)}`
                    : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Right Controls Column */}
          <div className="xl:col-span-4 space-y-4 min-w-0">
            <section className="rounded-xl border border-white/10 bg-[#0E1117] p-4 space-y-3.5">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-mono uppercase tracking-wider text-white/55">
                  Safe Math Expression (No eval)
                </label>
                <div className="flex items-center gap-2 rounded-lg bg-[#07090D] border border-white/15 px-3 py-2">
                  <span className="text-xs font-mono text-[#F27D26] shrink-0">f(x) =</span>
                  <input
                    type="text"
                    value={expr}
                    onChange={(e) => setExpr(e.target.value)}
                    aria-label="Math expression for f(x)"
                    placeholder="sin(x)"
                    className="w-full bg-transparent text-sm font-mono text-white focus:outline-none"
                  />
                </div>
                {!funcMetrics.valid && (
                  <p className="text-[11px] font-mono text-rose-400">
                    Expression error — use x, ^ or **, sin, cos, tan, exp, sqrt, abs, ln, pi.
                  </p>
                )}
              </div>

              {/* 6 Presets */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-white/55">
                  6 Calculus Presets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {FUNCTION_PRESETS.map((p) => {
                    const active = expr.trim() === p.expression;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setExpr(p.expression);
                          setX0(p.defaultX0);
                          setIntA(p.defaultA);
                          setIntB(p.defaultB);
                        }}
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-mono border text-left truncate transition-colors ${
                          active
                            ? 'bg-[#F27D26]/20 border-[#F27D26] text-white font-semibold'
                            : 'bg-[#07090D] border-white/10 text-white/75 hover:border-white/25'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sliders */}
              <div className="space-y-2.5 font-mono text-xs pt-1 border-t border-white/10">
                <label className="block">
                  <div className="flex justify-between text-white/70 mb-1">
                    <span>Tangent Point x₀</span>
                    <span className="text-[#F27D26]">{x0.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.05}
                    value={x0}
                    onChange={(e) => setX0(Number(e.target.value))}
                    className="w-full accent-[#F27D26]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-white/70 mb-1">
                    <span>Integral Start a</span>
                    <span className="text-[#38BDF8]">{intA.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.1}
                    value={intA}
                    onChange={(e) => setIntA(Number(e.target.value))}
                    className="w-full accent-[#38BDF8]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-white/70 mb-1">
                    <span>Integral End b</span>
                    <span className="text-[#38BDF8]">{intB.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={5}
                    step={0.1}
                    value={intB}
                    onChange={(e) => setIntB(Number(e.target.value))}
                    className="w-full accent-[#38BDF8]"
                  />
                </label>
              </div>

              {/* Layer Toggles */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowDerivCurve((v) => !v)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
                    showDerivCurve
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-white/60'
                  }`}
                >
                  f&apos;(x) Curve: {showDerivCurve ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowIntegral((v) => !v)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
                    showIntegral
                      ? 'bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#38BDF8]'
                      : 'bg-white/5 border-white/10 text-white/60'
                  }`}
                >
                  Area ∫: {showIntegral ? 'ON' : 'OFF'}
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* MODE B: 2x2 MATRIX LINEAR TRANSFORM */}
      {labMode === 'matrix' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-4 min-w-0">
            <div className="rounded-xl border border-white/10 bg-[#0E1117] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#12161F] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono text-white/85">
                  Unit Square &amp; Basis Vectors î, ĵ
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAnimating) {
                        setMorphT(0);
                        setIsAnimating(true);
                      } else {
                        setIsAnimating(false);
                      }
                    }}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-[#38BDF8] hover:bg-sky-300 text-[#07090D] font-mono text-xs font-bold inline-flex items-center gap-1"
                  >
                    {isAnimating ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        Animate I → A
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAnimating(false);
                      setMatrix({ a: 1, b: 0, c: 0, d: 1 });
                      setMorphT(1);
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 font-mono text-xs inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    I₂
                  </button>
                </div>
              </div>
              <canvas
                ref={matCanvasRef}
                aria-label="Interactive 2x2 matrix linear transformation canvas showing unit square and basis vectors"
                className="w-full h-[270px] sm:h-[350px] block"
              />
            </div>

            {/* Linear Algebra Telemetry Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
              <div className="rounded-xl bg-[#0E1117] border border-white/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase text-white/50">Determinant &amp; Trace</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap shrink-0 ${
                      matrixAnalysis.invertible
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {matrixAnalysis.invertible
                      ? 'Invertible · R2'
                      : `Singular · R${matrixAnalysis.rank}`}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <div className="text-[10px] text-white/45">det(A) = ad − bc</div>
                    <div
                      className={`text-lg font-bold ${
                        !matrixAnalysis.invertible
                          ? 'text-amber-300'
                          : matrixAnalysis.det > 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {matrixAnalysis.det.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-white/45">tr(A) = a + d</div>
                    <div className="text-lg font-bold text-[#38BDF8]">
                      {matrixAnalysis.trace.toFixed(2)}
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-white/60">
                  Orientation:{' '}
                  <span className="text-white font-semibold capitalize">
                    {matrixAnalysis.orientation}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#0E1117] border border-white/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase text-white/50">Eigenvalues</span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-purple-500/15 text-purple-300 border border-purple-500/30">
                    {matrixAnalysis.eigenType === 'complex'
                      ? 'Complex Pair'
                      : matrixAnalysis.eigenType === 'real-repeated'
                      ? 'Repeated Real'
                      : 'Real Distinct'}
                  </span>
                </div>
                <div className="text-sm font-bold text-white break-words">
                  {matrixAnalysis.eigenDisplay}
                </div>
                <div className="text-[11px] text-white/55">
                  Char poly: <span className="text-white/85">{matrixAnalysis.characteristicPoly}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Matrix Editor Column */}
          <div className="xl:col-span-5 space-y-4 min-w-0">
            <section className="rounded-xl border border-white/10 bg-[#0E1117] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-white/75">
                  Matrix A = [[a, b], [c, d]]
                </span>
                <button
                  type="button"
                  onClick={() => setShowEigenvectors((v) => !v)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono border ${
                    showEigenvectors
                      ? 'bg-purple-500/15 border-purple-500/40 text-purple-300'
                      : 'bg-white/5 border-white/10 text-white/55'
                  }`}
                >
                  Eigen Axes: {showEigenvectors ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* 2x2 Interactive Slider Grid */}
              <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
                {(
                  [
                    ['a', 'îₓ (col 1, row 1)', '#F27D26'],
                    ['b', 'ĵₓ (col 2, row 1)', '#38BDF8'],
                    ['c', 'îᵧ (col 1, row 2)', '#F27D26'],
                    ['d', 'ĵᵧ (col 2, row 2)', '#38BDF8'],
                  ] as const
                ).map(([key, caption, accent]) => (
                  <label
                    key={key}
                    className="rounded-lg bg-[#07090D] border border-white/10 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-white/60">
                        <strong className="text-white">{key}</strong> · {caption.split(' ')[0]}
                      </span>
                      <span style={{ color: accent }} className="font-bold">
                        {matrix[key].toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-3}
                      max={3}
                      step={0.1}
                      value={matrix[key]}
                      aria-label={`Matrix entry ${key}`}
                      onChange={(e) => {
                        setIsAnimating(false);
                        setMorphT(1);
                        setMatrix((prev) => ({
                          ...prev,
                          [key]: Number(e.target.value),
                        }));
                      }}
                      className="w-full accent-[#F27D26]"
                    />
                  </label>
                ))}
              </div>

              {/* Morph Scrub Slider */}
              <label className="block rounded-lg bg-[#07090D] border border-white/10 p-2.5 font-mono text-xs">
                <div className="flex justify-between text-white/70 mb-1">
                  <span>Interpolate (1 − t)I + tA</span>
                  <span className="text-emerald-400">t = {morphT.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={morphT}
                  onChange={(e) => {
                    setIsAnimating(false);
                    setMorphT(Number(e.target.value));
                  }}
                  className="w-full accent-emerald-400"
                />
              </label>

              {/* Matrix Presets */}
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                <div className="text-[11px] font-mono uppercase tracking-wider text-white/55">
                  Linear Transform Presets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MATRIX_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setMatrix(p.matrix);
                        setMorphT(0);
                        setIsAnimating(true);
                      }}
                      className="min-h-[44px] px-2.5 py-2 rounded-lg bg-[#07090D] hover:bg-white/5 border border-white/10 text-left transition-colors"
                    >
                      <div className="text-xs font-mono font-semibold text-white truncate">
                        {p.label}
                      </div>
                      <div className="text-[10px] font-mono text-white/45 truncate">
                        [[{p.matrix.a},{p.matrix.b}],[{p.matrix.c},{p.matrix.d}]]
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Copyable Equivalent Python / NumPy Code Strip */}
      <section className="rounded-xl border border-white/10 bg-[#0E1117] overflow-hidden">
        <div className="px-4 py-2 bg-[#12161F] border-b border-white/10 flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-white/60">
            Equivalent Python 3 / NumPy Verification Snippet
          </span>
          <button
            type="button"
            onClick={handleCopyPython}
            className="min-h-[34px] px-3 py-1 rounded-md bg-white/5 hover:bg-white/10 text-xs font-mono text-[#F27D26] inline-flex items-center gap-1.5"
          >
            {copiedCode ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy Python
              </>
            )}
          </button>
        </div>
        <pre className="p-4 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
          <code>{generatedPython}</code>
        </pre>
      </section>
    </div>
  );
}
