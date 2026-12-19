import React, { useEffect, useState } from 'react';
import { Brain, CheckCircle2, Database, Loader2, Sparkles } from 'lucide-react';

const DEFAULT_STAGES = [
  { label: 'Querying SQLite records & counts', detail: 'Filtering exact product evidence' },
  { label: 'Hindsight Recall (TEMPR search)', detail: 'Retrieving product-isolated historical memories' },
  { label: 'Hindsight Reflect / AI synthesis', detail: 'Connecting recurring patterns & citations' },
  { label: 'Formatting verified output', detail: 'Linking clickable feedback IDs' },
];

export default function AIProgressPanel({
  title = 'Insightrix AI is analyzing...',
  subtitle = 'Running Hindsight long-term memory + AI synthesis',
  stages = DEFAULT_STAGES,
  compact = false,
  showSkeleton = true,
}) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const diff = Date.now() - start;
      setElapsedMs(diff);
      // Advance smoothly every ~3.5s up to the final stage
      const step = Math.min(stages.length - 1, Math.floor(diff / 3500));
      setActiveStage(step);
    }, 200);
    return () => clearInterval(timer);
  }, [stages.length]);

  const secs = (elapsedMs / 1000).toFixed(1);

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 shadow-sm ${
          compact ? 'p-4' : 'p-5'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Brain className="h-5 w-5 animate-pulse" />
              <span className="absolute -right-1 -top-1 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-sky-500" />
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                <span>{title}</span>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
              </div>
              <p className="text-xs text-slate-600">{subtitle}</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 font-mono text-xs font-semibold text-indigo-700 shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Elapsed {secs}s
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((st, idx) => {
            const done = idx < activeStage;
            const current = idx === activeStage;
            return (
              <div
                key={idx}
                className={`rounded-xl border px-3 py-2.5 text-xs transition-all ${
                  done
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                    : current
                    ? 'border-indigo-300 bg-white text-indigo-950 shadow-xs ring-1 ring-indigo-200'
                    : 'border-slate-200/70 bg-white/60 text-slate-400'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : current ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-600" />
                  ) : (
                    <Database className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                  )}
                  <span className="truncate">{st.label}</span>
                </div>
                <div className="mt-0.5 truncate pl-5 text-[11px] opacity-80">{st.detail}</div>
              </div>
            );
          })}
        </div>
      </div>

      {showSkeleton && (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="skeleton-shimmer h-4 w-56 rounded-lg" />
            <div className="skeleton-shimmer h-5 w-20 rounded-full" />
          </div>
          <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-3">
            <div className="skeleton-shimmer h-24 rounded-xl" />
            <div className="skeleton-shimmer h-24 rounded-xl" />
            <div className="skeleton-shimmer h-24 rounded-xl" />
          </div>
          <div className="skeleton-shimmer h-3 w-3/4 rounded" />
          <div className="skeleton-shimmer h-3 w-1/2 rounded" />
        </div>
      )}
    </div>
  );
}
