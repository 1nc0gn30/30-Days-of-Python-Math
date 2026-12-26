import React, { useMemo, useState } from 'react';
import { MATH_CHEAT_SHEET } from '../data/dailyToolkit';
import { BookMarked, Search, Copy, Check, X } from 'lucide-react';

export function PocketCheatSheet() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(MATH_CHEAT_SHEET.map((i) => i.category)))],
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MATH_CHEAT_SHEET.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.formula.toLowerCase().includes(q) ||
        item.pythonCode.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const handleCopy = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // ignore
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/10 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-[#38BDF8]">
            <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
            Offline Formula &amp; Code Reference · 1-Tap Copy
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white tracking-tight mt-1">
            Python Math, NumPy, LinAlg &amp; Calculus Cheat Sheet
          </h2>
        </div>
        <span className="text-xs font-mono text-white/50">
          {filtered.length}/{MATH_CHEAT_SHEET.length} formulas
        </span>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search svd, einsum, derivative, normal cdf, polyfit, rotation..."
          aria-label="Search Python Math cheat sheet"
          className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl bg-[#0E1117] border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#F27D26]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-white/50 hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-mono border transition-colors ${
              category === cat
                ? 'bg-[#F27D26] text-[#07090D] border-[#F27D26] font-semibold'
                : 'bg-[#0E1117] text-white/65 border-white/10 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Formula Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item) => {
          const isCopied = copiedId === item.id;
          return (
            <article
              key={item.id}
              className="rounded-xl border border-white/10 bg-[#0E1117] p-4 flex flex-col justify-between gap-3 min-w-0"
            >
              <div className="space-y-2.5 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#F27D26]">
                      {item.category}
                    </span>
                    <h3 className="text-sm font-semibold text-white leading-snug mt-0.5">
                      {item.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.pythonCode)}
                    aria-label={`Copy ${item.title} Python snippet`}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-mono border inline-flex items-center gap-1 shrink-0 transition-colors ${
                      isCopied
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-white/80'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="px-3 py-1.5 rounded-lg bg-[#141923] border border-[#F27D26]/20 overflow-x-auto">
                  <code className="text-xs font-mono text-amber-200 whitespace-nowrap">
                    {item.formula}
                  </code>
                </div>

                <pre className="p-3 rounded-lg bg-[#07090D] border border-white/10 text-xs font-mono text-[#38BDF8] overflow-x-auto leading-relaxed">
                  <code>{item.pythonCode}</code>
                </pre>

                <p className="text-xs text-white/65 leading-relaxed">{item.description}</p>
              </div>

              <div className="flex flex-wrap gap-1 pt-1">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-mono text-white/45"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-xl border border-white/10 bg-[#0E1117] p-8 text-center">
          <p className="text-sm text-white/65">No formulas match “{query}”.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
            }}
            className="mt-3 min-h-[40px] px-4 py-2 rounded-lg bg-[#F27D26] text-[#07090D] font-mono font-semibold text-xs"
          >
            Reset Filter
          </button>
        </div>
      )}
    </div>
  );
}
