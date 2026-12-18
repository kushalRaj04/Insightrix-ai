import React from 'react';
import {
  Activity,
  Box,
  Brain,
  CheckCircle2,
  ClipboardList,
  Database,
  GitCompareArrows,
  LayoutDashboard,
  Lightbulb,
  Menu,
  MessageSquareText,
  MessagesSquare,
  SearchCheck,
  Settings,
  X,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    heading: 'Intelligence',
    items: [
      { id: 'dashboard', label: 'Company Dashboard', icon: LayoutDashboard },
      { id: 'products', label: 'Product Dashboards', icon: Box },
      { id: 'recommendations', label: 'AI Roadmap', icon: Lightbulb },
    ],
  },
  {
    heading: 'Workflows',
    items: [
      { id: 'feedback', label: 'Feedback Explorer', icon: MessagesSquare, countKey: 'feedback_total' },
      { id: 'issues', label: 'Issue Explorer', icon: SearchCheck },
      { id: 'decisions', label: 'Decision Tracker', icon: ClipboardList, countKey: 'decisions_total' },
      { id: 'impact', label: 'Impact Analysis', icon: GitCompareArrows },
    ],
  },
  {
    heading: 'Hindsight & AI',
    items: [
      { id: 'ask', label: 'Ask EchoMind AI', icon: MessageSquareText },
      { id: 'memory', label: 'Memory Explorer', icon: Brain },
      { id: 'settings', label: 'Settings & Status', icon: Settings },
    ],
  },
];

export default function Sidebar({ activeTab, onSelectTab, status, mobileOpen, setMobileOpen }) {
  const hindsightOk = Boolean(status?.hindsight?.connected);
  const llmOk = Boolean(status?.llm?.connected || status?.llm?.ollama_fallback_ready);
  const dbCounts = status?.database || {};

  const navBody = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-950/50">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">EchoMind AI</div>
            <div className="text-[11px] font-medium text-indigo-300/80">Memory-Driven BI</div>
          </div>
        </div>
        <button
          type="button"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {group.heading}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const badgeCount = item.countKey ? dbCounts[item.countKey] : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-all ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-950/40'
                        : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </span>
                    {badgeCount !== null && badgeCount !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          active ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800/80 p-3.5 text-xs">
        <div className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Live Engine Status
        </div>
        <div className="space-y-2 rounded-xl border border-slate-800/80 bg-slate-900/90 p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Brain className="h-3.5 w-3.5 text-indigo-400" />
              Hindsight
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                hindsightOk
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  hindsightOk ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {hindsightOk ? 'Connected' : 'Offline'}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Activity className="h-3.5 w-3.5 text-sky-400" />
              {status?.llm?.connected ? 'Groq + Local' : 'Ollama Local'}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                llmOk
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  llmOk ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {llmOk ? 'Ready' : 'Check'}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" />
              Retained Sync
            </span>
            <span className="font-mono font-semibold text-slate-200">
              {dbCounts.feedback_retained_in_hindsight ?? 0}/{dbCounts.feedback_total ?? 0}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">{navBody}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-full">{navBody}</aside>
        </div>
      )}
    </>
  );
}

export function MobileTopBar({ onOpenMenu, title }) {
  return (
    <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm lg:hidden">
      <button
        type="button"
        onClick={onOpenMenu}
        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>
      <span className="text-sm font-semibold text-slate-800">{title}</span>
      <CheckCircle2 className="h-4 w-4 text-indigo-600" />
    </div>
  );
}
