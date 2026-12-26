import React, { useEffect, useMemo, useState } from 'react';
import {
  MATH_DRILL_CARDS,
  type MathDrillState,
  type ReviewRating,
  getDueMathCards,
} from '../data/dailyToolkit';
import {
  Zap,
  RotateCw,
  CheckCircle2,
  XCircle,
  Clock,
  Flame,
  Sparkles,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';

interface CommuteDrillProps {
  state: MathDrillState;
  onReview: (cardId: string, rating: ReviewRating) => void;
}

type DrillMode = 'flashcards' | 'quiz';

export function CommuteDrill({ state, onReview }: CommuteDrillProps) {
  const [mode, setMode] = useState<DrillMode>('flashcards');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [practiceAll, setPracticeAll] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [cardOffset, setCardOffset] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastXpFlash, setLastXpFlash] = useState<string | null>(null);

  const [secondsLeft, setSecondsLeft] = useState(300);
  const [timerActive, setTimerActive] = useState(false);

  useEffect(() => {
    if (!timerActive || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, secondsLeft]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(MATH_DRILL_CARDS.map((c) => c.category)))],
    []
  );

  const filteredDeck = useMemo(
    () =>
      selectedCategory === 'All'
        ? MATH_DRILL_CARDS
        : MATH_DRILL_CARDS.filter((c) => c.category === selectedCategory),
    [selectedCategory]
  );

  const dueCards = useMemo(() => getDueMathCards(filteredDeck, state), [filteredDeck, state]);
  const activeQueue = practiceAll || dueCards.length === 0 ? filteredDeck : dueCards;
  const activeCard = activeQueue.length > 0 ? activeQueue[cardOffset % activeQueue.length] : null;
  const activeBox = activeCard ? state.cards[activeCard.id]?.box ?? 1 : 1;

  const accuracyPct =
    state.totalReviewed > 0 ? Math.round((state.totalCorrect / state.totalReviewed) * 100) : 100;

  const masteredCount = useMemo(
    () => MATH_DRILL_CARDS.filter((c) => (state.cards[c.id]?.box ?? 1) >= 4).length,
    [state.cards]
  );

  const triggerReview = (rating: ReviewRating) => {
    if (!activeCard) return;
    if (!timerActive && secondsLeft > 0) setTimerActive(true);
    onReview(activeCard.id, rating);
    const xpMap: Record<ReviewRating, number> = { again: 5, good: 15, easy: 25 };
    setLastXpFlash(`+${xpMap[rating]} XP`);
    window.setTimeout(() => setLastXpFlash(null), 1100);
    setFlipped(false);
    setSelectedChoice(null);
    setCardOffset((n) => n + 1);
  };

  const handleSelectQuizChoice = (idx: number) => {
    if (!activeCard || selectedChoice !== null) return;
    if (!timerActive && secondsLeft > 0) setTimerActive(true);
    setSelectedChoice(idx);
    const ok = idx === activeCard.correctIndex;
    onReview(activeCard.id, ok ? 'good' : 'again');
    setLastXpFlash(ok ? '+15 XP' : '+5 XP');
    window.setTimeout(() => setLastXpFlash(null), 1100);
  };

  const handleCopySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1400);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-5">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-[#F27D26]">
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            5-Minute Commute Drill · SM-2 Spaced Repetition
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white tracking-tight mt-1">
            Python Math &amp; NumPy Rapid Recall
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (secondsLeft === 0) {
                setSecondsLeft(300);
                setTimerActive(true);
              } else {
                setTimerActive((t) => !t);
              }
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0E1117] border border-white/15 text-xs font-mono text-white/85 hover:bg-white/10 inline-flex items-center gap-1.5"
            title="Toggle 5-minute commute timer"
          >
            <Clock className="w-3.5 h-3.5 text-[#F27D26]" aria-hidden="true" />
            <span>{mins}:{secs}</span>
          </button>

          <div
            role="tablist"
            aria-label="Drill mode"
            className="inline-flex p-1 rounded-lg bg-[#0E1117] border border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'flashcards'}
              onClick={() => {
                setMode('flashcards');
                setFlipped(false);
                setSelectedChoice(null);
              }}
              className={`min-h-[36px] px-3 rounded-md text-xs font-mono font-semibold transition-colors ${
                mode === 'flashcards'
                  ? 'bg-[#F27D26] text-[#07090D]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              Flashcards
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'quiz'}
              onClick={() => {
                setMode('quiz');
                setFlipped(false);
                setSelectedChoice(null);
              }}
              className={`min-h-[36px] px-3 rounded-md text-xs font-mono font-semibold transition-colors ${
                mode === 'quiz'
                  ? 'bg-[#F27D26] text-[#07090D]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              Rapid Quiz
            </button>
          </div>
        </div>
      </div>

      {/* Live Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-[#0E1117] border border-white/10 px-3.5 py-2.5">
          <div className="text-[10px] font-mono uppercase text-white/45">Due Now</div>
          <div className="text-lg font-mono font-bold text-[#F27D26] mt-0.5">
            {dueCards.length}
            <span className="text-xs font-normal text-white/40">/{filteredDeck.length}</span>
          </div>
        </div>
        <div className="rounded-xl bg-[#0E1117] border border-white/10 px-3.5 py-2.5">
          <div className="text-[10px] font-mono uppercase text-white/45">Accuracy</div>
          <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">{accuracyPct}%</div>
        </div>
        <div className="rounded-xl bg-[#0E1117] border border-white/10 px-3.5 py-2.5">
          <div className="text-[10px] font-mono uppercase text-white/45 flex items-center gap-1">
            <Flame className="w-3 h-3 text-amber-400" aria-hidden="true" />
            Drill Streak
          </div>
          <div className="text-lg font-mono font-bold text-white mt-0.5">
            {state.sessionStreak}
            <span className="text-xs font-normal text-white/40"> (best {state.bestSessionStreak})</span>
          </div>
        </div>
        <div className="rounded-xl bg-[#0E1117] border border-white/10 px-3.5 py-2.5">
          <div className="text-[10px] font-mono uppercase text-white/45">Drill XP</div>
          <div className="text-lg font-mono font-bold text-[#38BDF8] mt-0.5 flex items-center gap-1.5">
            <span>+{state.drillXp}</span>
            {lastXpFlash && (
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                {lastXpFlash}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Category Chips */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setSelectedCategory(cat);
              setCardOffset(0);
              setFlipped(false);
              setSelectedChoice(null);
            }}
            className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-mono border transition-colors ${
              selectedCategory === cat
                ? 'bg-[#F27D26] text-[#07090D] border-[#F27D26] font-semibold'
                : 'bg-[#0E1117] text-white/65 border-white/10 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {dueCards.length === 0 && !practiceAll && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-emerald-300">
                All {filteredDeck.length} math cards caught up!
              </p>
              <p className="text-xs text-white/65">
                Box 4–5 mastered: {masteredCount}/{MATH_DRILL_CARDS.length}. You can still drill the full deck anytime.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPracticeAll(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#07090D] font-mono font-semibold text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Practice Full Deck
          </button>
        </div>
      )}

      {/* Active Card */}
      {activeCard && (
        <section className="rounded-xl border border-white/10 bg-[#0E1117] overflow-hidden">
          <div className="px-4 sm:px-5 py-3 bg-[#141923] border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-[#F27D26]/15 border border-[#F27D26]/35 text-[#F27D26] text-[11px] font-mono font-semibold">
                {activeCard.category}
              </span>
              <span className="text-xs font-mono text-white/45 truncate">
                Card {(cardOffset % activeQueue.length) + 1}/{activeQueue.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0" title="Leitner Box (1–5)">
              <span className="text-[10px] font-mono uppercase text-white/45">
                Box {activeBox}/5
              </span>
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map((b) => (
                  <span
                    key={b}
                    className={`w-2 h-2 rounded-full ${
                      b <= activeBox ? 'bg-[#F27D26]' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <h3 className="text-base sm:text-lg font-semibold text-white leading-snug">
              {activeCard.prompt}
            </h3>

            {activeCard.formula && (
              <div className="rounded-lg bg-[#07090D] border border-[#F27D26]/25 px-3.5 py-2.5 overflow-x-auto">
                <code className="text-xs sm:text-sm font-mono text-[#F27D26] whitespace-nowrap">
                  {activeCard.formula}
                </code>
              </div>
            )}

            {mode === 'flashcards' && (
              <>
                {!flipped ? (
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    className="w-full min-h-[50px] rounded-xl bg-[#F27D26] hover:bg-[#ff8f3a] text-[#07090D] font-mono font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <RotateCw className="w-4 h-4" aria-hidden="true" />
                    Tap to Reveal Derivation &amp; Code
                  </button>
                ) : (
                  <div className="space-y-4 pt-2 border-t border-white/10">
                    <div className="rounded-xl bg-[#141923] border border-white/10 p-4 space-y-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#38BDF8]">
                        Answer
                      </span>
                      <p className="text-sm text-white/90 leading-relaxed">{activeCard.answer}</p>
                      <p className="text-xs text-amber-200/85 pt-2 border-t border-white/10">
                        <strong className="text-[#F27D26]">Gotcha:</strong> {activeCard.gotcha}
                      </p>
                    </div>

                    {activeCard.snippet && (
                      <div className="rounded-xl bg-[#07090D] border border-white/10 overflow-hidden">
                        <div className="px-3 py-1.5 bg-[#121722] border-b border-white/10 flex items-center justify-between">
                          <span className="text-[10px] font-mono uppercase text-white/45">
                            Python / NumPy Pattern
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopySnippet(activeCard.id, activeCard.snippet!)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono text-[#38BDF8] hover:bg-white/10"
                          >
                            {copiedId === activeCard.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="p-3.5 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                          <code>{activeCard.snippet}</code>
                        </pre>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => triggerReview('again')}
                        className="min-h-[48px] px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-200 font-mono text-xs flex flex-col items-center justify-center"
                      >
                        <span className="font-bold">Again</span>
                        <span className="text-[10px] text-red-300/80">1m · +5 XP</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerReview('good')}
                        className="min-h-[48px] px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 font-mono text-xs flex flex-col items-center justify-center"
                      >
                        <span className="font-bold">Good</span>
                        <span className="text-[10px] text-sky-300/80">1–3d · +15 XP</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerReview('easy')}
                        className="min-h-[48px] px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 font-mono text-xs flex flex-col items-center justify-center"
                      >
                        <span className="font-bold">Easy</span>
                        <span className="text-[10px] text-emerald-300/80">4d+ · +25 XP</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {mode === 'quiz' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2">
                  {activeCard.choices.map((choice, idx) => {
                    const picked = selectedChoice === idx;
                    const isCorrect = idx === activeCard.correctIndex;
                    const showResult = selectedChoice !== null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={showResult}
                        onClick={() => handleSelectQuizChoice(idx)}
                        className={`w-full min-h-[48px] text-left px-4 py-3 rounded-xl border text-xs sm:text-sm transition-colors flex items-center justify-between gap-2 ${
                          !showResult
                            ? 'bg-[#141923] hover:bg-[#1C2332] border-white/10 text-white/90'
                            : isCorrect
                            ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200 font-semibold'
                            : picked
                            ? 'bg-red-500/15 border-red-400/60 text-red-200'
                            : 'bg-[#0B0E14] border-white/5 text-white/35'
                        }`}
                      >
                        <span className="min-w-0 break-words">{choice}</span>
                        {showResult && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                        )}
                        {showResult && picked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedChoice !== null && (
                  <div className="rounded-xl bg-[#141923] border border-[#F27D26]/30 p-4 space-y-2.5">
                    <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                      {activeCard.answer}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-mono text-amber-300/90">
                        {activeCard.gotcha}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedChoice(null);
                          setCardOffset((n) => n + 1);
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F27D26] hover:bg-[#ff8f3a] text-[#07090D] font-mono font-bold text-xs shrink-0"
                      >
                        Next Card →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
