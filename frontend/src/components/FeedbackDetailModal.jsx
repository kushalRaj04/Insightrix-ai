import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Brain, Check, Copy, Sparkles, X } from 'lucide-react';
import { MemoryBadge, PriorityBadge, SentimentBadge } from './StatusBadge';

export default function FeedbackDetailModal({
  record,
  onClose,
  onAnalyze,
  analyzing,
  onCreateDecision,
}) {
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!record) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record, onClose]);

  if (!record) return null;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(record.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyId}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-sm font-bold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
                title="Copy record ID"
              >
                {record.id}
                {copiedId ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 opacity-60" />}
              </button>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                {record.product_name || 'Unassigned'}
              </span>
              {record._memoryOnly && (
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                  Hindsight Bank Reference (Not in current SQLite)
                </span>
              )}
              {!record._memoryOnly && <SentimentBadge sentiment={record.sentiment} />}
              {!record._memoryOnly && <PriorityBadge priority={record.severity || record.priority} />}
              <MemoryBadge status={record.memory_status} />
              {record.is_synthetic && (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  DEMO DATA (Synthetic)
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {record.company_name || 'CloudDesk Corp'} &bull; {record.customer_name}{' '}
              {record.company ? `(${record.company})` : ''} &bull; {record.channel} &bull;{' '}
              {record.created_at?.slice(0, 10)}
              {record.rating ? ` • Rating ${record.rating}/5` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-sm">
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Original Customer Feedback
            </h4>
            <p className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50/90 p-4 leading-relaxed text-slate-800">
              {record.feedback_text}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-medium text-slate-500">Feedback Type &amp; Area</div>
              <div className="mt-0.5 text-xs font-semibold text-slate-900">
                {record.feedback_type || 'General'} &bull; {record.product_area || 'Unclassified'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-medium text-slate-500">Topic &amp; Category</div>
              <div className="mt-0.5 text-xs font-semibold text-slate-900">
                {record.topic || 'Pending'} ({record.category || 'N/A'})
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3 sm:col-span-2">
              <div className="text-[11px] font-medium text-slate-500">Customer Problem / Main Point</div>
              <div className="mt-0.5 text-xs leading-relaxed text-slate-800">
                {record.main_point || 'Not analyzed yet'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-medium text-slate-500">Customer Impact</div>
              <div className="mt-0.5 text-xs text-slate-800">{record.customer_impact || 'Pending'}</div>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-medium text-slate-500">Requested Improvement</div>
              <div className="mt-0.5 text-xs text-slate-800">
                {record.requested_improvement || 'None'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 p-3 sm:col-span-2">
              <div className="text-[11px] font-medium text-slate-500">Possible Root Cause</div>
              <div className="mt-0.5 text-xs leading-relaxed text-slate-800">
                {record.possible_root_cause || 'Not analyzed yet'}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3 sm:col-span-2">
              <div className="text-[11px] font-medium text-emerald-700">AI Suggested Action</div>
              <div className="mt-0.5 text-xs leading-relaxed text-slate-800">
                {record.suggested_action || 'Not analyzed yet'}
              </div>
            </div>
          </div>

          <div>
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
              <Brain className="h-4 w-4" />
              Hindsight Historical Memories Recalled (Same Product)
            </h4>
            {record.recalled_context && record.recalled_context.length > 0 ? (
              <div className="mt-2 space-y-2">
                {record.recalled_context.map((mem, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-medium text-indigo-900">
                      <span className="font-mono">
                        Source: {mem.source_feedback_id || mem.document_id || 'Memory'} (
                        {mem.type || 'fact'})
                      </span>
                      <span className="font-mono text-indigo-600">
                        {(mem.occurred_start || '').slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-700">{mem.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                No prior Hindsight memories linked yet. Click &ldquo;Re-Analyze &amp; Retain in
                Hindsight&rdquo; below.
              </p>
            )}
          </div>

          {record.hindsight_error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              Hindsight Error: {record.hindsight_error}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <span className="font-mono text-[11px] text-slate-500">
            Provider: {record._memoryOnly ? 'Hindsight Memory Bank' : record.analysis_provider || 'pending'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {!record._memoryOnly && onCreateDecision && (
              <button
                type="button"
                onClick={() => onCreateDecision(record)}
                className="saas-btn-secondary"
              >
                Create Decision
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
            {!record._memoryOnly && (
              <button
                type="button"
                onClick={() => onAnalyze(record.id)}
                disabled={analyzing}
                className="saas-btn-primary"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {analyzing ? 'Running Recall + LLM + Retain...' : 'Re-Analyze & Retain in Hindsight'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="saas-btn-secondary"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
