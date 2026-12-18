import React from 'react';
import { Brain, Sparkles, X } from 'lucide-react';
import { MemoryBadge, PriorityBadge, SentimentBadge } from './StatusBadge';

export default function FeedbackDetailModal({ record, onClose, onAnalyze, analyzing }) {
  if (!record) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-indigo-600">{record.id}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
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
            <p className="mt-1 text-xs text-slate-500">
              {record.company_name || 'CloudDesk Corp'} • {record.customer_name}{' '}
              {record.company ? `(${record.company})` : ''} • {record.channel} •{' '}
              {record.created_at?.slice(0, 10)}
              {record.rating ? ` • Rating ${record.rating}/5` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-sm">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Original Customer Feedback
            </h4>
            <p className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 leading-relaxed text-slate-800">
              {record.feedback_text}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500">Feedback Type &amp; Area</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {record.feedback_type || 'General'} • {record.product_area || 'Unclassified'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500">Topic &amp; Category</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {record.topic || 'Pending'} ({record.category || 'N/A'})
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 sm:col-span-2">
              <div className="text-xs text-slate-500">Customer Problem / Main Point</div>
              <div className="mt-0.5 text-slate-800">{record.main_point || 'Not analyzed yet'}</div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500">Customer Impact</div>
              <div className="mt-0.5 text-slate-800">{record.customer_impact || 'Pending'}</div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-xs text-slate-500">Requested Improvement</div>
              <div className="mt-0.5 text-slate-800">{record.requested_improvement || 'None'}</div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 sm:col-span-2">
              <div className="text-xs text-slate-500">Possible Root Cause</div>
              <div className="mt-0.5 text-slate-800">
                {record.possible_root_cause || 'Not analyzed yet'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 sm:col-span-2">
              <div className="text-xs text-slate-500">AI Suggested Action</div>
              <div className="mt-0.5 text-slate-800">
                {record.suggested_action || 'Not analyzed yet'}
              </div>
            </div>
          </div>

          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-700">
              <Brain className="h-4 w-4" />
              Hindsight Historical Memories Recalled (Same Product)
            </h4>
            {record.recalled_context && record.recalled_context.length > 0 ? (
              <div className="mt-2 space-y-2">
                {record.recalled_context.map((mem, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-medium text-indigo-900">
                      <span>
                        Source: {mem.source_feedback_id || mem.document_id || 'Memory'} (
                        {mem.type || 'fact'})
                      </span>
                      <span className="text-indigo-600">
                        {(mem.occurred_start || '').slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{mem.text}</p>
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

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3">
          <span className="text-xs text-slate-500">
            Provider: {record._memoryOnly ? 'Hindsight Memory Bank' : record.analysis_provider || 'pending'}
          </span>
          <div className="flex items-center gap-2">
            {!record._memoryOnly && (
              <button
                type="button"
                onClick={() => onAnalyze(record.id)}
                disabled={analyzing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {analyzing ? 'Running Recall + LLM + Retain...' : 'Re-Analyze & Retain in Hindsight'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
