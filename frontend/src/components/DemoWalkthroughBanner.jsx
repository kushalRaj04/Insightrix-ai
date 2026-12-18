import React from 'react';
import { ArrowRight, Play, RotateCcw, Sparkles } from 'lucide-react';

export default function DemoWalkthroughBanner({
  demoStatus,
  busyAction,
  onRunPhase1,
  onRunPhase2,
  onReset,
  onNavigate,
}) {
  const pre = demoStatus?.pre_update_count || 0;
  const post = demoStatus?.post_update_count || 0;
  const dec = Boolean(demoStatus?.decision_logged);
  const retained = demoStatus?.retained_in_hindsight || 0;

  return (
    <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-5 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              <Sparkles className="h-3 w-3" />
              Signature CloudDesk Demo (Synthetic Data)
            </span>
            <span className="text-xs text-slate-600">
              {pre} Pre-Update • {post} Post-Update • {retained} Retained in Hindsight
            </span>
          </div>
          <h2 className="mt-2 text-base font-bold text-slate-900">
            Feedback-to-Impact Memory Loop Demonstration
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Step 1 loads 130 Q1 2026 pre-update CloudDesk records and retains them in Hindsight.
            Step 2 logs Decision DEC-001 (Apr 1 performance fix) and ingests 45 April post-update records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={onRunPhase1}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {busyAction === 'phase1' ? 'Loading Phase 1...' : '1. Load Q1 Pre-Update (130)'}
          </button>

          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={onRunPhase2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {busyAction === 'phase2'
              ? 'Loading Phase 2...'
              : '2. Ship Fix & Load April (45)'}
          </button>

          {dec && (
            <button
              type="button"
              onClick={() => onNavigate('impact')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              3. Run Impact Analysis
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            title="Clear local SQLite demo tables"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
