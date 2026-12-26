import React, { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { curriculum, getLessonByDay, type CurriculumPhase } from './data/curriculum';
import type { VerificationResult } from './lib/pythonMathEngine';
import { QuizPanel } from './components/QuizPanel';
import type { MathDrillState, ReviewRating } from './data/dailyToolkit';

const MATH_DRILL_STORAGE_KEY = 'pythonMathCommuteDrill_v1';
const TOTAL_MATH_DRILL_CARDS = 24;
const DEFAULT_MATH_DRILL_STATE: MathDrillState = {
  cards: {},
  totalReviewed: 0,
  totalCorrect: 0,
  drillXp: 0,
  sessionStreak: 0,
  bestSessionStreak: 0,
};

function loadMathDrillState(): MathDrillState {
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

const CodeEditor = lazy(() =>
  import('./components/CodeEditor').then(m => ({ default: m.CodeEditor }))
);
const MathVisualizer = lazy(() =>
  import('./components/MathVisualizer').then(m => ({ default: m.MathVisualizer }))
);
const CommuteDrill = lazy(() =>
  import('./components/CommuteDrill').then(m => ({ default: m.CommuteDrill }))
);
const PocketCheatSheet = lazy(() =>
  import('./components/PocketCheatSheet').then(m => ({ default: m.PocketCheatSheet }))
);
const InteractiveVisualizerLab = lazy(() =>
  import('./components/InteractiveVisualizerLab').then(m => ({ default: m.InteractiveVisualizerLab }))
);
import {
  BookOpen,
  BookMarked,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Coffee,
  Copy,
  Check,
  Download,
  ExternalLink,
  Eye,
  Flame,
  Lightbulb,
  Menu,
  Play,
  RotateCcw,
  Search,
  Sigma,
  SlidersHorizontal,
  Terminal,
  X,
  Zap
} from 'lucide-react';

const COMPLETED_KEY = 'pythonMathCompletedDays_v2';
const QUIZ_KEY = 'pythonMathQuizAnswers_v2';
const STREAK_KEY = 'pythonMathStreak_v2';
const LAST_DAY_KEY = 'pythonMathLastDay_v2';
const CODE_DRAFT_PREFIX = 'pythonMathDraftDay_';
const STRIPE_COFFEE_URL = 'https://buy.stripe.com/3cIfZg27PdKo2D64Ocfw40X';
const SOLANA_TIP_ADDRESS = 'GG2eQbVh8ut1BK6j1A2tz7pSySdLpD38BgyEhGcxdXoK';

const LEARNING_NETWORK = [
  { label: 'C in 30 Days', href: 'https://c-in-30.nealfrazier.tech' },
  { label: 'AI Mastery', href: 'https://ai-mastery.nealfrazier.tech' },
  { label: 'Python 30', href: 'https://python-30.nealfrazier.tech' },
  { label: 'Python Math', href: 'https://python-math.nealfrazier.tech', current: true },
  { label: 'Linux 30', href: 'https://30-days-linux-fundamentals.nealfrazier.tech' },
  { label: 'PowerShell 30', href: 'https://learn-powershell-in-30-days.nealfrazier.tech' },
  { label: 'JS Mastery', href: 'https://js-mastery-zero-to-hero.nealfrazier.tech' },
  { label: 'CISA & GRC', href: 'https://cisa-grc-study-portal.nealfrazier.tech' },
  { label: 'Stripe Mastery', href: 'https://stripe-mastery-hub.nealfrazier.tech' },
] as const;

interface StreakState {
  current: number;
  best: number;
  lastActiveDate: string;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function advanceStreak(prev: StreakState): StreakState {
  const today = todayIso();
  if (prev.lastActiveDate === today) return prev;
  if (!prev.lastActiveDate) {
    return { current: 1, best: Math.max(1, prev.best), lastActiveDate: today };
  }
  const prevMs = new Date(`${prev.lastActiveDate}T00:00:00Z`).getTime();
  const todayMs = new Date(`${today}T00:00:00Z`).getTime();
  const diff = Math.round((todayMs - prevMs) / 86400000);
  const current = diff === 1 ? prev.current + 1 : 1;
  return { current, best: Math.max(prev.best, current), lastActiveDate: today };
}

const PHASES: ('All' | CurriculumPhase)[] = [
  'All',
  'Foundations',
  'Geometry & Trig',
  'Stats & Linear Algebra',
  'Calculus & Capstone'
];

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const saved = safeReadJson<number>(LAST_DAY_KEY, 1);
    return Number.isInteger(saved) && saved >= 1 && saved <= 30 ? saved : 1;
  });
  const [phaseFilter, setPhaseFilter] = useState<'All' | CurriculumPhase>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [completedDays, setCompletedDays] = useState<number[]>(() => {
    const v2 = safeReadJson<number[]>(COMPLETED_KEY, []);
    if (v2.length > 0) return v2;
    return safeReadJson<number[]>('completedMathDays', []);
  });

  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(() =>
    safeReadJson<Record<string, number>>(QUIZ_KEY, {})
  );

  const [streak, setStreak] = useState<StreakState>(() =>
    safeReadJson<StreakState>(STREAK_KEY, { current: 1, best: 1, lastActiveDate: todayIso() })
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [exportedFlash, setExportedFlash] = useState(false);
  const [activeView, setActiveView] = useState<'lesson' | 'drill' | 'visualizer' | 'cheatsheet'>(() => {
    if (typeof window === 'undefined') return 'lesson';
    const v = new URLSearchParams(window.location.search).get('view');
    return v === 'drill' || v === 'cheatsheet' || v === 'visualizer' ? v : 'lesson';
  });
  const [drillState, setDrillState] = useState<MathDrillState>(() => loadMathDrillState());

  const lesson = useMemo(() => getLessonByDay(selectedDay), [selectedDay]);

  const [userCode, setUserCode] = useState<string>(() => {
    const draft = typeof localStorage !== 'undefined' ? localStorage.getItem(`${CODE_DRAFT_PREFIX}1`) : null;
    return draft ?? getLessonByDay(1).codeExample;
  });

  const [runOutput, setRunOutput] = useState<string>('');
  const [runError, setRunError] = useState<boolean>(false);
  const [runMs, setRunMs] = useState<number | null>(null);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedSol, setCopiedSol] = useState(false);

  const touchStreak = () => {
    setStreak(prev => {
      const next = advanceStreak(prev);
      try {
        localStorage.setItem(STREAK_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  // Run starter code cleanly on day change (lazy-loads interpreter off initial paint)
  useEffect(() => {
    let cancelled = false;
    try {
      localStorage.setItem(LAST_DAY_KEY, JSON.stringify(lesson.day));
    } catch {
      // Ignore storage error
    }
    const savedDraft = localStorage.getItem(`${CODE_DRAFT_PREFIX}${lesson.day}`);
    const initialCode = savedDraft ?? lesson.codeExample;
    setUserCode(initialCode);
    setVerification(null);
    setShowHint(false);

    void import('./lib/pythonMathEngine').then(({ runPythonMath }) => {
      if (cancelled) return;
      const preview = runPythonMath(initialCode);
      setRunOutput(preview.output);
      setRunError(!preview.ok);
      setRunMs(preview.durationMs);
    });
    return () => {
      cancelled = true;
    };
  }, [lesson]);

  const handleCodeChange = (nextCode: string) => {
    setUserCode(nextCode);
    try {
      localStorage.setItem(`${CODE_DRAFT_PREFIX}${lesson.day}`, nextCode);
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleSelectDay = (day: number) => {
    setSelectedDay(day);
    setActiveView('lesson');
    setIsSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDrillReview = (cardId: string, rating: ReviewRating) => {
    touchStreak();
    void import('./data/dailyToolkit').then(({ applyMathSm2Review, saveMathDrillState }) => {
      setDrillState(prev => {
        const { next } = applyMathSm2Review(prev, cardId, rating);
        saveMathDrillState(next);
        return next;
      });
    });
  };

  const handleRunPython = () => {
    touchStreak();
    void import('./lib/pythonMathEngine').then(({ runPythonMath }) => {
      const result = runPythonMath(userCode);
      setRunOutput(result.output);
      setRunError(!result.ok);
      setRunMs(result.durationMs);
    });
  };

  const handleCheckChallenge = () => {
    touchStreak();
    void import('./lib/pythonMathEngine').then(({ runPythonMath, verifyChallenge }) => {
      const result = runPythonMath(userCode);
      setRunOutput(result.output);
      setRunError(!result.ok);
      setRunMs(result.durationMs);

      const verdict = verifyChallenge(userCode, result, lesson.checkRule);
      setVerification(verdict);

      if (verdict.passed) {
        setCompletedDays(prev => {
          const next = Array.from(new Set([...prev, lesson.day])).sort((a, b) => a - b);
          localStorage.setItem(COMPLETED_KEY, JSON.stringify(next));
          return next;
        });
      }
    });
  };

  const handleResetStarter = () => {
    handleCodeChange(lesson.codeExample);
    setVerification(null);
    void import('./lib/pythonMathEngine').then(({ runPythonMath }) => {
      const result = runPythonMath(lesson.codeExample);
      setRunOutput(result.output);
      setRunError(!result.ok);
      setRunMs(result.durationMs);
    });
  };

  const handleLoadSolution = () => {
    handleCodeChange(lesson.solutionCode);
    void import('./lib/pythonMathEngine').then(({ runPythonMath }) => {
      const result = runPythonMath(lesson.solutionCode);
      setRunOutput(result.output);
      setRunError(!result.ok);
      setRunMs(result.durationMs);
    });
  };

  const handleSelectQuizAnswer = (key: string, optionIndex: number) => {
    touchStreak();
    setQuizAnswers(prev => {
      const next = { ...prev, [key]: optionIndex };
      localStorage.setItem(QUIZ_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleExportProgress = () => {
    const payload = {
      app: '30-Days-of-Python-Math',
      exportedAt: new Date().toISOString(),
      selectedDay,
      completedDays,
      quizAnswers,
      drillState,
      streak,
      totalXp
    };
    const json = JSON.stringify(payload, null, 2);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `30-days-python-math-progress-${todayIso()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      void navigator.clipboard?.writeText(json).catch(() => {});
    }
    setExportedFlash(true);
    setTimeout(() => setExportedFlash(false), 1800);
  };

  const handleResetAllProgress = () => {
    setCompletedDays([]);
    setQuizAnswers({});
    setDrillState(DEFAULT_MATH_DRILL_STATE);
    setStreak({ current: 1, best: 1, lastActiveDate: todayIso() });
    setConfirmReset(false);
    try {
      localStorage.removeItem(COMPLETED_KEY);
      localStorage.removeItem('completedMathDays');
      localStorage.removeItem(QUIZ_KEY);
      localStorage.removeItem(STREAK_KEY);
      localStorage.removeItem(MATH_DRILL_STORAGE_KEY);
      for (let d = 1; d <= 30; d++) {
        localStorage.removeItem(`${CODE_DRAFT_PREFIX}${d}`);
      }
    } catch {
      // Ignore storage error
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(userCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const handleCopySolana = async () => {
    try {
      await navigator.clipboard.writeText(SOLANA_TIP_ADDRESS);
      setCopiedSol(true);
      setTimeout(() => setCopiedSol(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const filteredCurriculum = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return curriculum.filter(item => {
      if (phaseFilter !== 'All' && item.phase !== phaseFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        `day ${item.day}`.includes(q)
      );
    });
  }, [phaseFilter, searchQuery]);

  const totalQuizCorrect = useMemo(() => {
    let score = 0;
    for (const d of curriculum) {
      d.quiz.forEach((q, idx) => {
        if (quizAnswers[`${d.day}-${idx}`] === q.correctIndex) score++;
      });
    }
    return score;
  }, [quizAnswers]);

  const dueDrillCount = useMemo(() => {
    const now = Date.now();
    const snoozed = Object.values(drillState.cards).filter(
      (c): c is { nextReviewAt: number } => Boolean(c && typeof (c as { nextReviewAt?: number }).nextReviewAt === 'number' && (c as { nextReviewAt: number }).nextReviewAt > now)
    ).length;
    return Math.max(0, TOTAL_MATH_DRILL_CARDS - snoozed);
  }, [drillState]);

  const completionPct = Math.round((completedDays.length / curriculum.length) * 100);
  const totalXp = completedDays.length * 100 + totalQuizCorrect * 15 + drillState.drillXp;

  return (
    <div className="min-h-screen bg-[#07090D] text-[#E8E6E1] font-sans antialiased flex flex-col lg:flex-row">
      {/* Mobile / Tablet Sticky Header */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#0B0E14]/95 backdrop-blur">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#F27D26]/15 border border-[#F27D26]/40 flex items-center justify-center shrink-0">
            <Sigma className="w-4 h-4 text-[#F27D26]" aria-hidden="true" />
          </div>
          <div className="truncate">
            <div className="font-display text-sm font-semibold tracking-tight text-white truncate">
              30 Days of Python Math
            </div>
            <div className="text-[11px] font-mono text-white/55 truncate">
              Day {lesson.day}/30 · {totalXp} XP · {streak.current}d
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsSidebarOpen(o => !o)}
          aria-label={isSidebarOpen ? 'Close curriculum menu' : 'Open curriculum menu'}
          aria-expanded={isSidebarOpen}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-white"
        >
          {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Curriculum Navigator */}
      <aside
        aria-label="30-day curriculum navigation"
        className={`fixed inset-y-0 left-0 z-50 w-[300px] max-w-[85vw] lg:sticky lg:top-0 lg:h-screen lg:w-80 lg:z-10 border-r border-white/10 bg-[#0B0E14] flex flex-col transition-transform duration-200 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-white/10 shrink-0 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#F27D26]/15 border border-[#F27D26]/40 flex items-center justify-center shrink-0">
                <Sigma className="w-5 h-5 text-[#F27D26]" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-display text-base font-semibold tracking-tight text-white leading-tight">
                  30 Days of Python Math
                </h1>
                <p className="text-[11px] font-mono text-white/50 uppercase tracking-wider">
                  Open Curriculum · v2.0
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close sidebar"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-white/10 text-white/70"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Readout */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-[#07090D] border border-white/10 px-2.5 py-2 flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-[#F27D26] shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-[10px] font-mono uppercase text-white/45 leading-none">XP</div>
                  <div className="text-xs font-mono font-bold text-white mt-0.5">{totalXp}</div>
                </div>
              </div>
              <div className="rounded-lg bg-[#07090D] border border-white/10 px-2.5 py-2 flex items-center gap-2">
                <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <div>
                  <div className="text-[10px] font-mono uppercase text-white/45 leading-none">Streak</div>
                  <div className="text-xs font-mono font-bold text-white mt-0.5">
                    {streak.current} {streak.current === 1 ? 'day' : 'days'}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-white/65">
              <span>Challenges: {completedDays.length}/30</span>
              <span className="text-[#F27D26]">{completionPct}%</span>
            </div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#F27D26] transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <div className="text-[11px] font-mono text-white/45 flex items-center justify-between">
              <span>Quiz checks: {totalQuizCorrect}/60</span>
              <span className="text-emerald-400">100% Free & Local</span>
            </div>

            {/* Daily Pocket Tools */}
            <div className="space-y-1.5 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('drill');
                    setIsSidebarOpen(false);
                  }}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border flex items-center justify-center gap-1.5 transition-colors ${
                    activeView === 'drill'
                      ? 'bg-[#F27D26] text-[#07090D] border-[#F27D26]'
                      : 'bg-[#07090D] hover:bg-white/5 text-[#F27D26] border-[#F27D26]/35'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>5m Drill</span>
                  {dueDrillCount > 0 && (
                    <span
                      className={`px-1 rounded text-[10px] ${
                        activeView === 'drill' ? 'bg-black/20 text-[#07090D]' : 'bg-[#F27D26]/20 text-amber-200'
                      }`}
                    >
                      {dueDrillCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('cheatsheet');
                    setIsSidebarOpen(false);
                  }}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border flex items-center justify-center gap-1.5 transition-colors ${
                    activeView === 'cheatsheet'
                      ? 'bg-[#38BDF8] text-[#07090D] border-[#38BDF8]'
                      : 'bg-[#07090D] hover:bg-white/5 text-[#38BDF8] border-[#38BDF8]/35'
                  }`}
                >
                  <BookMarked className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Cheat Sheet</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveView('visualizer');
                  setIsSidebarOpen(false);
                }}
                className={`w-full min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border flex items-center justify-center gap-1.5 transition-colors ${
                  activeView === 'visualizer'
                    ? 'bg-emerald-400 text-[#07090D] border-emerald-400'
                    : 'bg-[#07090D] hover:bg-white/5 text-emerald-300 border-emerald-400/35'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Visualizer Studio</span>
              </button>
            </div>
          </div>

          {/* Search & Phase Filter */}
          <div className="space-y-2">
            <label className="relative block">
              <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search day or math topic..."
                aria-label="Search curriculum lessons"
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#07090D] border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#F27D26]"
              />
            </label>
            <div className="flex flex-wrap gap-1">
              {PHASES.map(phase => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => setPhaseFilter(phase)}
                  className={`px-2 py-1 rounded text-[10px] font-mono transition-colors ${
                    phaseFilter === phase
                      ? 'bg-[#F27D26] text-[#07090D] font-semibold'
                      : 'bg-white/5 text-white/60 hover:text-white'
                  }`}
                >
                  {phase === 'Stats & Linear Algebra' ? 'Stats & LinAlg' : phase === 'Calculus & Capstone' ? 'Calculus' : phase}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 30-Day List */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {filteredCurriculum.map(item => {
            const active = item.day === selectedDay;
            const done = completedDays.includes(item.day);
            return (
              <button
                key={item.day}
                type="button"
                onClick={() => handleSelectDay(item.day)}
                className={`w-full flex items-center gap-3 text-left px-3 py-2.5 min-h-[44px] rounded-lg border transition-colors ${
                  active
                    ? 'bg-[#161B25] border-[#F27D26]/40 text-white'
                    : 'border-transparent hover:bg-white/5 text-white/70 hover:text-white'
                }`}
              >
                <span className="shrink-0">
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-label="Completed" />
                  ) : (
                    <Circle className={`w-4 h-4 ${active ? 'text-[#F27D26]' : 'text-white/25'}`} aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate">
                    <span className="font-mono text-white/45 mr-1.5">{String(item.day).padStart(2, '0')}</span>
                    {item.title}
                  </div>
                  <div className="text-[11px] text-white/45 truncate">{item.topic}</div>
                </div>
              </button>
            );
          })}
          {filteredCurriculum.length === 0 && (
            <p className="text-xs text-white/45 p-3 font-mono">No lessons match “{searchQuery}”.</p>
          )}
        </nav>

        {/* Export & Reset Progress Footer */}
        <div className="p-3 border-t border-white/10 bg-[#080B10] shrink-0 flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportProgress}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-sky-300 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{exportedFlash ? 'Exported!' : 'Export JSON'}</span>
          </button>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              aria-label="Reset saved progress"
              title="Reset saved progress"
              className="inline-flex items-center justify-center px-3 py-2 min-h-[40px] rounded-lg bg-white/5 hover:bg-red-500/15 border border-white/10 text-xs font-mono text-white/60 hover:text-red-300 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetAllProgress}
              onBlur={() => setConfirmReset(false)}
              className="inline-flex items-center justify-center px-3 py-2 min-h-[40px] rounded-lg bg-red-600 hover:bg-red-500 text-xs font-mono font-semibold text-white transition-colors"
            >
              Confirm
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 min-w-0 flex flex-col coord-grid">
        <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-5 lg:py-8 space-y-6">
          {/* Quick Daily Utility Switcher Bar */}
          <nav
            aria-label="Workspace mode"
            className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#0E1117] border border-white/10"
          >
            <button
              type="button"
              onClick={() => setActiveView('lesson')}
              className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                activeView === 'lesson'
                  ? 'bg-white/15 text-white'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Day {String(lesson.day).padStart(2, '0')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('drill')}
              className={`min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                activeView === 'drill'
                  ? 'bg-[#F27D26] text-[#07090D]'
                  : 'text-[#F27D26] hover:bg-white/5'
              }`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">5m Drill</span>
              <span className="sm:hidden">Drill</span>
              {dueDrillCount > 0 && (
                <span
                  className={`hidden sm:inline px-1 rounded text-[10px] ${
                    activeView === 'drill' ? 'bg-black/20 text-[#07090D]' : 'bg-[#F27D26]/20 text-amber-200'
                  }`}
                >
                  {dueDrillCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('visualizer')}
              className={`min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                activeView === 'visualizer'
                  ? 'bg-emerald-400 text-[#07090D]'
                  : 'text-emerald-300 hover:bg-white/5'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Visualizer</span>
              <span className="sm:hidden">Graph</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('cheatsheet')}
              className={`min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-mono font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                activeView === 'cheatsheet'
                  ? 'bg-[#38BDF8] text-[#07090D]'
                  : 'text-[#38BDF8] hover:bg-white/5'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Sheet</span>
            </button>
          </nav>

          {activeView === 'drill' && (
            <Suspense fallback={<div className="p-6 text-xs font-mono text-white/70">Loading 5-Minute Drill...</div>}>
              <CommuteDrill state={drillState} onReview={handleDrillReview} />
            </Suspense>
          )}

          {activeView === 'visualizer' && (
            <Suspense fallback={<div className="p-6 text-xs font-mono text-white/70">Loading Visualizer Studio...</div>}>
              <InteractiveVisualizerLab />
            </Suspense>
          )}

          {activeView === 'cheatsheet' && (
            <Suspense fallback={<div className="p-6 text-xs font-mono text-white/70">Loading Cheat Sheet...</div>}>
              <PocketCheatSheet />
            </Suspense>
          )}

          {activeView === 'lesson' && (
            <>
          {/* Top Lesson Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em]">
                <span className="text-[#F27D26]">
                  Day {String(lesson.day).padStart(2, '0')} / 30
                </span>
                <span className="text-white/25">·</span>
                <span className="text-white/55">{lesson.phase}</span>
                {completedDays.includes(lesson.day) && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 tracking-normal">
                    Solved
                  </span>
                )}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                {lesson.title}
              </h2>
              <p className="text-sm text-white/65 max-w-[65ch]">{lesson.topic}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={selectedDay <= 1}
                onClick={() => handleSelectDay(selectedDay - 1)}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-lg border border-white/10 bg-[#0E1117] text-xs font-mono text-white/80 hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={selectedDay >= 30}
                onClick={() => handleSelectDay(selectedDay + 1)}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-lg border border-white/10 bg-[#0E1117] text-xs font-mono text-white/80 hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Core Formula Strip */}
          <div className="rounded-xl border border-[#F27D26]/25 bg-[#0E1117] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#F27D26] shrink-0">
              Key Formula
            </span>
            <code className="text-xs sm:text-sm font-mono text-white overflow-x-auto max-w-full block">
              {lesson.formula}
            </code>
          </div>

          {/* 2-Column Main Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left Column: Concept + Visualizer + Quiz + Resources */}
            <div className="xl:col-span-6 space-y-6 min-w-0">
              <section className="rounded-xl border border-white/10 bg-[#0E1117] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#F27D26]" aria-hidden="true" />
                  <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-white/80">
                    Mathematical Concept
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-white/80 max-w-[68ch]">
                  {lesson.explanation}
                </p>
                <ul className="space-y-1.5 pt-2 border-t border-white/10">
                  {lesson.keyTakeaways.map((point, idx) => (
                    <li key={idx} className="text-xs text-white/70 flex items-start gap-2">
                      <span className="text-[#F27D26] font-mono mt-0.5">›</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <Suspense fallback={<div className="rounded-xl border border-white/10 bg-[#0E1117] h-[340px]" />}>
                <MathVisualizer preset={lesson.visualizer} day={lesson.day} />
              </Suspense>

              <QuizPanel
                day={lesson.day}
                questions={lesson.quiz}
                answers={quizAnswers}
                onSelectAnswer={handleSelectQuizAnswer}
              />

              <section className="rounded-xl border border-white/10 bg-[#0E1117] p-5 space-y-3">
                <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-white/60">
                  Reference Documentation
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {lesson.resources.map((res, idx) => (
                    <a
                      key={idx}
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#141923] hover:bg-[#1A2130] border border-white/10 transition-colors group"
                    >
                      <span className="text-xs font-medium text-white/85 group-hover:text-white truncate">
                        {res.title}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-white/40 group-hover:text-[#F27D26] shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </section>
            </div>

            {/* Right Column: Challenge + Interactive Python Sandbox + Verifier */}
            <div className="xl:col-span-6 space-y-5 min-w-0">
              <section className="rounded-xl border border-[#F27D26]/35 bg-[#F27D26]/[0.07] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#F27D26]">
                    Day {lesson.day} Coding Challenge
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowHint(h => !h)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-[11px] font-mono text-white/80"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-[#F27D26]" aria-hidden="true" />
                      <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSolution}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-[11px] font-mono text-white/80"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>Load Solution</span>
                    </button>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-white font-medium">
                  {lesson.challengeTask}
                </p>
                {showHint && (
                  <p className="text-xs font-mono text-amber-200/90 bg-black/30 border border-[#F27D26]/25 rounded-lg p-3">
                    Hint: {lesson.hint}
                  </p>
                )}
              </section>

              {/* Python Sandbox */}
              <section className="rounded-xl border border-white/10 bg-[#0E1117] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-[#F27D26]" aria-hidden="true" />
                    <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-white/80">
                      Python Math Sandbox
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded-lg bg-white/5 hover:bg-white/10 text-xs font-mono text-white/75"
                      title="Copy code"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetStarter}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded-lg bg-white/5 hover:bg-white/10 text-xs font-mono text-white/75"
                      title="Reset to example code"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRunPython}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-lg bg-[#1C2433] hover:bg-[#253045] border border-white/15 text-xs font-mono text-white font-medium"
                    >
                      <Play className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>Run</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCheckChallenge}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-lg bg-[#F27D26] hover:bg-[#ff8f3a] text-xs font-mono text-[#07090D] font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Verify Solution</span>
                    </button>
                  </div>
                </div>

                <Suspense fallback={<div className="rounded-lg border border-white/15 bg-[#090C12] min-h-[268px]" />}>
                  <CodeEditor code={userCode} onChange={handleCodeChange} />
                </Suspense>

                {/* Instant Console Output */}
                <div className="rounded-lg border border-white/10 bg-[#07090D] overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-[#0B0E14] text-[11px] font-mono">
                    <span className="text-white/60 uppercase tracking-wider">Output Console</span>
                    <span className={runError ? 'text-red-400' : 'text-emerald-400'}>
                      {runError ? 'Error' : `Executed in ${runMs ?? 0.2} ms (local)`}
                    </span>
                  </div>
                  <pre
                    className={`p-3.5 text-xs font-mono whitespace-pre-wrap break-words min-h-[110px] max-h-[260px] overflow-auto ${
                      runError ? 'text-red-300' : 'text-[#C8D3E1]'
                    }`}
                  >
                    {runOutput || 'Click "Run" to execute Python math code locally.'}
                  </pre>
                </div>

                {/* Deterministic Verification Breakdown */}
                {verification && (
                  <div
                    role="status"
                    className={`rounded-xl border p-4 space-y-2.5 ${
                      verification.passed
                        ? 'bg-emerald-500/10 border-emerald-500/35'
                        : 'bg-amber-500/10 border-amber-500/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4
                        className={`text-xs font-mono uppercase tracking-wider font-semibold ${
                          verification.passed ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {verification.passed ? 'Challenge Passed' : 'Verification Checklist'}
                      </h4>
                      <span className="text-[11px] font-mono text-white/60">
                        {verification.checks.filter(c => c.passed).length}/{verification.checks.length} checks
                      </span>
                    </div>
                    <p className="text-xs text-white/85">{verification.feedback}</p>
                    <ul className="space-y-1 pt-1">
                      {verification.checks.map((chk, idx) => (
                        <li key={idx} className="text-xs font-mono flex items-center gap-2">
                          <span className={chk.passed ? 'text-emerald-400' : 'text-amber-400'}>
                            {chk.passed ? '✓' : '×'}
                          </span>
                          <span className={chk.passed ? 'text-white/80' : 'text-white/65'}>{chk.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          </div>
            </>
          )}
        </div>

        {/* Clean Attribution & Open Support Footer */}
        <footer className="mt-8 border-t border-white/10 bg-[#0B0E14]/90 px-4 sm:px-6 lg:px-10 py-6">
          <div className="max-w-6xl mx-auto space-y-5 text-xs text-white/70">
            <nav aria-label="Free 30-Day Learning Network" className="space-y-2 pb-4 border-b border-white/10">
              <p className="text-[11px] font-mono uppercase tracking-wider text-white/70">
                Free 30-Day Learning Network
              </p>
              <div className="flex flex-wrap gap-1.5">
                {LEARNING_NETWORK.map(course => (
                  <a
                    key={course.href}
                    href={course.href}
                    aria-current={'current' in course ? 'page' : undefined}
                    className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors ${
                      'current' in course
                        ? 'bg-[#F27D26]/20 text-[#FFB37B] border-[#F27D26]/50 font-semibold'
                        : 'bg-white/[0.04] text-white/80 border-white/15 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {course.label}
                  </a>
                ))}
              </div>
            </nav>

            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-white/90 font-medium">
                  Engineered by Neal Frazier Tech (
                  <a
                    href="https://github.com/1nc0gn30/30-Days-of-Python-Math"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#FFA25B] hover:underline"
                  >
                    @1nc0gn30
                  </a>
                  ) •{' '}
                  <a
                    href="https://nullai.tech"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white/85 hover:text-white underline decoration-white/30"
                  >
                    NullAI Platform
                  </a>
                </p>
                <p className="text-[11px] font-mono text-white/65">
                  100% free, open-access educational curriculum. All code execution and progress run locally in your browser.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={STRIPE_COFFEE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#F27D26]/15 hover:bg-[#F27D26]/25 border border-[#F27D26]/40 text-xs font-mono text-[#FFB37B] transition-colors"
                >
                  <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buy Us a Coffee</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopySolana}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-mono text-white/85 transition-colors"
                  title={`Copy Solana tip address: ${SOLANA_TIP_ADDRESS}`}
                >
                  {copiedSol ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-white/70" />}
                  <span>{copiedSol ? 'Solana Copied' : `SOL: ${SOLANA_TIP_ADDRESS.slice(0, 6)}...${SOLANA_TIP_ADDRESS.slice(-4)}`}</span>
                </button>
              </div>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
