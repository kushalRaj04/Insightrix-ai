import React from 'react';

export function SentimentBadge({ sentiment }) {
  const styles = {
    positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    negative: 'bg-rose-50 text-rose-700 border-rose-200',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  const label = sentiment ? sentiment.charAt(0).toUpperCase() + sentiment.slice(1) : 'Pending';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        styles[sentiment] || 'bg-amber-50 text-amber-700 border-amber-200'
      }`}
    >
      {label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const styles = {
    critical: 'bg-rose-600 text-white',
    high: 'bg-amber-100 text-amber-800 border border-amber-200',
    medium: 'bg-sky-50 text-sky-700 border border-sky-200',
    low: 'bg-slate-100 text-slate-600 border border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold capitalize ${
        styles[priority] || styles.low
      }`}
    >
      {priority || 'medium'}
    </span>
  );
}

export function MemoryBadge({ status }) {
  const map = {
    retained: {
      cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      label: 'Hindsight Retained',
    },
    failed: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      label: 'Hindsight Offline',
    },
    pending: {
      cls: 'bg-amber-50 text-amber-700 border-amber-200',
      label: 'Memory Pending',
    },
  };
  const info = map[status] || map.pending;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${info.cls}`}
    >
      {info.label}
    </span>
  );
}
