import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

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

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('echomind_demo_banner_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem('echomind_demo_banner_collapsed', next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  };

  const steps = [
    {
      num: '01',
      label: 'Q1 Pre-Update',
      detail: pre > 0 ? `${pre} loaded` : 'Load 130 rows',
      done: pre >= 100,
    },
    {
      num: '02',
      label: 'AI Roadmap',
      detail: 'Synthesize clusters',
      done: pre > 0 && dec,
      onClick: () => onNavigate('recommendations'),
    },
    {
      num: '03',
      label: 'DEC-001 & April',
      detail: post > 0 ? `${post} post-fix` : 'Ship & load 45',
      done: dec && post > 0,
    },
    {
      num: '04',
      label: 'Impact Proof',
      detail: 'Before vs After',
      done: dec && post > 0,
      onClick: () => onNavigate('impact'),
    },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/90 via-white to-sky-50/80 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
            <Sparkles className="h-3 w-3" />
            CloudDesk Demo (Synthetic DEMO DATA)
          </span>
          <span className="tabular-nums text-xs font-medium text-slate-600">
            <strong className="text-slate-900">{pre}</strong> Pre-Update &bull;{' '}
            <strong className="text-slate-900">{post}</strong> Post-Update &bull;{' '}
            <strong className="text-indigo-700">{retained}</strong> Retained in Hindsight
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleCollapsed}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white"
          >
            {collapsed ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Show Walkthrough
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Minimize
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-4 border-t border-indigo-100/80 px-5 pb-4 pt-3.5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Feedback-to-Impact Memory Loop Demonstration
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Step 1 retains 130 Q1 multi-product complaints into Hindsight. Step 2 logs Decision{' '}
                <code className="rounded bg-indigo-100/70 px-1 font-mono text-[11px] text-indigo-800">
                  DEC-001
                </code>{' '}
                and ingests 45 April records to test measurable satisfaction recovery.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={onRunPhase1}
                className="saas-btn-primary"
              >
                <Play className="h-3.5 w-3.5" />
                {busyAction === 'phase1' ? 'Loading Phase 1...' : '1. Load Q1 Pre-Update (130)'}
              </button>

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={onRunPhase2}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition-all hover:bg-emerald-700 disabled:opacity-50"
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
                  className="saas-btn-secondary border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                >
                  3. Run Impact Analysis
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={onReset}
                className="saas-btn-secondary"
                title="Clear local SQLite demo tables"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* 4-Stage Pipeline Indicator */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {steps.map((st) => {
              const Wrapper = st.onClick ? 'button' : 'div';
              return (
                <Wrapper
                  key={st.num}
                  type={st.onClick ? 'button' : undefined}
                  onClick={st.onClick}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs ${
                    st.done
                      ? 'border-emerald-200/90 bg-emerald-50/70 text-emerald-950'
                      : 'border-slate-200/80 bg-white/80 text-slate-600'
                  } ${st.onClick ? 'hover:border-indigo-300 hover:bg-white' : ''}`}
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold">
                      <span className="font-mono text-[10px] text-indigo-600">{st.num}</span>
                      <span>{st.label}</span>
                    </div>
                    <div className="text-[11px] opacity-75">{st.detail}</div>
                  </div>
                  {st.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-40" />
                  )}
                </Wrapper>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
