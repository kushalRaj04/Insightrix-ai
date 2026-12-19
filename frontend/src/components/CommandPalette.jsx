import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Box,
  Brain,
  ClipboardList,
  GitCompareArrows,
  LayoutDashboard,
  Lightbulb,
  MessageSquareText,
  MessagesSquare,
  Search,
  SearchCheck,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';

const PAGE_COMMANDS = [
  { id: 'dashboard', label: 'Company-Wide Intelligence Dashboard', hint: 'SQLite KPIs, trends & cross-product issues', icon: LayoutDashboard },
  { id: 'products', label: 'Product Dashboards', hint: 'Product-isolated metrics & Hindsight Reflect', icon: Box },
  { id: 'recommendations', label: 'AI Improvement Roadmap', hint: 'Prioritized fixes & new feature proposals', icon: Lightbulb },
  { id: 'feedback', label: 'Feedback Explorer', hint: 'Search, filter, manual submit & CSV upload', icon: MessagesSquare },
  { id: 'issues', label: 'Root Cause & Issue Explorer', hint: 'Multi-month recurring complaint clusters', icon: SearchCheck },
  { id: 'decisions', label: 'Product Decision Tracker', hint: 'Log shipped decisions & edit outcomes', icon: ClipboardList },
  { id: 'impact', label: 'Before-and-After Impact Analysis', hint: 'Compare pre/post decision feedback shifts', icon: GitCompareArrows },
  { id: 'ask', label: 'Ask Insightrix AI', hint: 'Conversational Q&A backed by SQLite + Hindsight', icon: MessageSquareText },
  { id: 'memory', label: 'Hindsight Memory Explorer', hint: 'Live Retain/Recall/Reflect telemetry & bank', icon: Brain },
  { id: 'settings', label: 'Settings & System Status', hint: 'Diagnostics, API docs & setup commands', icon: Settings },
];

const ID_LOOKUP_REGEX = /^(?:CD|FB|DEMO|LIVE|PERSIST|DEC|T)-\d{1,6}$|^CSV-[A-Z0-9-]+$/i;

export default function CommandPalette({
  open,
  onClose,
  products = [],
  onSelectTab,
  onSelectProduct,
  onInspectId,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    if (q && ID_LOOKUP_REGEX.test(query.trim())) {
      const cleanId = query.trim().toUpperCase();
      list.push({
        key: `inspect-${cleanId}`,
        group: 'Direct Record Lookup',
        label: `Inspect ${cleanId}`,
        hint: cleanId.startsWith('DEC-')
          ? 'Open decision in Before-and-After Impact Analysis'
          : 'Open feedback record & recalled Hindsight memories',
        icon: Sparkles,
        run: () => onInspectId(cleanId),
      });
    }

    for (const pg of PAGE_COMMANDS) {
      if (!q || pg.label.toLowerCase().includes(q) || pg.hint.toLowerCase().includes(q) || pg.id.includes(q)) {
        list.push({
          key: `page-${pg.id}`,
          group: 'Navigation',
          label: pg.label,
          hint: pg.hint,
          icon: pg.icon,
          run: () => onSelectTab(pg.id),
        });
      }
    }

    for (const p of products || []) {
      if (!q || p.name.toLowerCase().includes(q) || 'product'.includes(q)) {
        list.push({
          key: `prod-${p.name}`,
          group: 'Product Dashboards',
          label: p.name,
          hint: `${p.feedback_count ?? 0} feedback records (isolated dashboard)`,
          icon: Box,
          run: () => onSelectProduct(p.name),
        });
      }
    }

    return list;
  }, [query, products, onInspectId, onSelectTab, onSelectProduct]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const execute = (item) => {
    if (!item) return;
    item.run();
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (actions.length ? (prev + 1) % actions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (actions.length ? (prev - 1 + actions.length) % actions.length : 0));
    } else if (e.key === 'Enter' && actions[activeIndex]) {
      e.preventDefault();
      execute(actions[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-indigo-600" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, product dashboard, or enter ID (e.g. CD-0120, DEC-001)..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close quick switcher"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {actions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No matching pages, products, or record IDs. Try typing <code className="font-mono">CD-0120</code> or <code className="font-mono">Impact</code>.
            </div>
          ) : (
            actions.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => execute(item)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors ${
                    active ? 'bg-indigo-50 text-indigo-950' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{item.label}</div>
                      <div className="truncate text-[11px] text-slate-500">{item.hint}</div>
                    </div>
                  </div>
                  <div className="ml-3 flex shrink-0 items-center gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                      {item.group}
                    </span>
                    {active && <ArrowRight className="h-3.5 w-3.5 text-indigo-600" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <span>Tip: Enter any feedback ID (`CD-0120`, `FB-0001`) or decision (`DEC-001`)</span>
          <div className="flex items-center gap-2 font-mono text-[10px]">
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5">↑↓</kbd>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5">Enter</kbd>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5">Esc</kbd>
          </div>
        </div>
      </div>
    </div>
  );
}
